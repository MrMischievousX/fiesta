import { createGroq } from '@ai-sdk/groq';
import { streamText } from 'ai';
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

const PORT = Number(process.env.LLM_PORT || 5050);
const MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const TOKEN_DELAY_MS = Number(process.env.TOKEN_DELAY_MS || 0);
const SESSION_TTL_MS = 10 * 60 * 1000;
const CONVERSATION_TTL_MS = 24 * 60 * 60 * 1000;

const delay = ms => ms > 0 ? new Promise(r => setTimeout(r, ms)) : Promise.resolve();

const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

// ── Logging ───────────────────────────────────────────────────────────────────

const ts = () => new Date().toISOString().slice(11, 23);
const log = (tag, ...args) => console.log(`[${ts()}] [${tag}]`, ...args);
const err = (tag, ...args) => console.error(`[${ts()}] [${tag}]`, ...args);

// ── Session store ─────────────────────────────────────────────────────────────

const sessions = new Map();

const createSession = () => {
  const id = randomUUID();
  sessions.set(id, { text: '', done: false, error: null, createdAt: Date.now() });
  return id;
};

setInterval(() => {
  const cutoff = Date.now() - SESSION_TTL_MS;
  let pruned = 0;
  for (const [id, s] of sessions) {
    if (s.createdAt < cutoff) { sessions.delete(id); pruned++; }
  }
  if (pruned) log('sessions', `pruned ${pruned} expired session(s), ${sessions.size} remaining`);
}, 60_000).unref();

// ── Conversation store ────────────────────────────────────────────────────────

const conversations = new Map();

const getOrCreateConversation = (conversationId) => {
  if (conversationId && conversations.has(conversationId)) {
    return { id: conversationId, conversation: conversations.get(conversationId) };
  }
  const id = conversationId || randomUUID();
  conversations.set(id, { messages: [], createdAt: Date.now() });
  return { id, conversation: conversations.get(id) };
};

setInterval(() => {
  const cutoff = Date.now() - CONVERSATION_TTL_MS;
  let pruned = 0;
  for (const [id, c] of conversations) {
    if (c.createdAt < cutoff) { conversations.delete(id); pruned++; }
  }
  if (pruned) log('conversations', `pruned ${pruned} expired conversation(s), ${conversations.size} remaining`);
}, 60_000).unref();

// ── Helpers ───────────────────────────────────────────────────────────────────

const readJsonBody = async req => {
  let raw = '';
  for await (const chunk of req) raw += chunk.toString('utf8');
  return raw ? JSON.parse(raw) : {};
};

const sseChunk = content =>
  `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;

const replyJson = (res, status, data) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
};

const runGenerationInBackground = async (chatId, conversationId, messages) => {
  const session = sessions.get(chatId);
  if (!session) return;

  log('poll-gen', `[${chatId.slice(0, 8)}] starting background generation — ${messages.length} message(s)`);
  let tokenCount = 0;

  try {
    const result = streamText({ model: groq(MODEL), messages });
    for await (const part of result.fullStream) {
      if (!sessions.has(chatId)) {
        log('poll-gen', `[${chatId.slice(0, 8)}] session removed, stopping`);
        break;
      }
      if (part.type === 'text-delta') {
        session.text += part.textDelta;
        tokenCount++;
        await delay(TOKEN_DELAY_MS);
      } else if (part.type === 'error') {
        err('poll-gen', `[${chatId.slice(0, 8)}] xAI error:`, part.error);
        throw part.error;
      } else if (part.type === 'finish') {
        log('poll-gen', `[${chatId.slice(0, 8)}] finishReason=${part.finishReason}`);
      }
    }
    session.done = true;
    log('poll-gen', `[${chatId.slice(0, 8)}] done — ${tokenCount} tokens, ${session.text.length} chars`);

    if (conversations.has(conversationId)) {
      conversations.get(conversationId).messages.push({ role: 'assistant', content: session.text });
      log('poll-gen', `[${chatId.slice(0, 8)}] appended assistant response to conversation ${conversationId.slice(0, 8)}`);
    }
  } catch (e) {
    session.error = e.message;
    session.done = true;
    err('poll-gen', `[${chatId.slice(0, 8)}] error:`, e.message);
  }
};

// ── Server ────────────────────────────────────────────────────────────────────

const server = createServer(async (req, res) => {
  const { method, url } = req;
  log('req', `${method} ${url}`);

  // ── GET /health ─────────────────────────────────────────────────────────────
  if (method === 'GET' && url === '/health') {
    log('health', `ok — model: ${MODEL}, sessions: ${sessions.size}, conversations: ${conversations.size}`);
    return replyJson(res, 200, { ok: true, model: MODEL });
  }

  // ── POST /v1/chat/completions — primary SSE stream ──────────────────────────
  if (method === 'POST' && url === '/v1/chat/completions') {
    let chatId;
    let conversationId;
    try {
      const body = await readJsonBody(req);
      const prompt = body.prompt ?? '';
      const { id: convId, conversation } = getOrCreateConversation(body.conversationId);
      conversationId = convId;

      conversation.messages.push({ role: 'user', content: prompt });
      const messages = conversation.messages;

      chatId = createSession();
      const session = sessions.get(chatId);

      log('sse', `[${chatId.slice(0, 8)}] conv=${conversationId.slice(0, 8)} ${messages.length} message(s) — prompt: "${prompt.slice(0, 80)}"`);

      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'X-Chat-Id': chatId,
        'X-Conversation-Id': conversationId,
      });
      log('sse', `[${chatId.slice(0, 8)}] headers sent, calling xAI...`);

      const result = streamText({ model: groq(MODEL), messages });

      let tokenCount = 0;

      for await (const part of result.fullStream) {
        if (res.destroyed) {
          log('sse', `[${chatId.slice(0, 8)}] client disconnected after ${tokenCount} tokens`);
          break;
        }
        if (part.type === 'text-delta') {
          if (tokenCount === 0) log('sse', `[${chatId.slice(0, 8)}] first token from xAI`);
          session.text += part.textDelta;
          tokenCount++;
          res.write(sseChunk(part.textDelta));
          await delay(TOKEN_DELAY_MS);
        } else if (part.type === 'error') {
          err('sse', `[${chatId.slice(0, 8)}] xAI stream error:`, part.error);
          throw part.error;
        } else if (part.type === 'finish') {
          log('sse', `[${chatId.slice(0, 8)}] finishReason=${part.finishReason} usage=${JSON.stringify(part.usage ?? {})}`);
        }
      }

      session.done = true;
      log('sse', `[${chatId.slice(0, 8)}] stream complete — ${tokenCount} tokens, ${session.text.length} chars`);

      if (conversations.has(conversationId)) {
        conversations.get(conversationId).messages.push({ role: 'assistant', content: session.text });
        log('sse', `[${chatId.slice(0, 8)}] appended assistant response to conversation ${conversationId.slice(0, 8)}`);
      }

      if (!res.destroyed) {
        res.write('data: [DONE]\n\n');
        res.end();
        log('sse', `[${chatId.slice(0, 8)}] [DONE] sent`);
      }
    } catch (e) {
      err('sse', `[${chatId?.slice(0, 8) ?? '?'}] error: ${e.message}`);
      if (!res.headersSent) replyJson(res, 500, { error: e.message });
      else res.end();
    }
    return;
  }

  // ── POST /v1/chat/start — polling fallback ──────────────────────────────────
  if (method === 'POST' && url === '/v1/chat/start') {
    try {
      const body = await readJsonBody(req);
      const prompt = body.prompt ?? '';
      const { id: conversationId, conversation } = getOrCreateConversation(body.conversationId);

      conversation.messages.push({ role: 'user', content: prompt });
      const messages = conversation.messages;

      const chatId = createSession();
      log('poll-start', `[${chatId.slice(0, 8)}] conv=${conversationId.slice(0, 8)} ${messages.length} message(s) — prompt: "${prompt.slice(0, 80)}"`);
      runGenerationInBackground(chatId, conversationId, messages);
      return replyJson(res, 202, { chatId, conversationId });
    } catch (e) {
      err('poll-start', 'error:', e.message);
      return replyJson(res, 500, { error: e.message });
    }
  }

  // ── GET /v1/chat/:id/poll ───────────────────────────────────────────────────
  const pollMatch = url.match(/^\/v1\/chat\/([^/]+)\/poll$/);
  if (method === 'GET' && pollMatch) {
    const chatId = pollMatch[1];
    const session = sessions.get(chatId);
    if (!session) {
      err('poll', `[${chatId.slice(0, 8)}] session not found`);
      return replyJson(res, 404, { error: 'Session not found' });
    }
    log('poll', `[${chatId.slice(0, 8)}] done=${session.done} chars=${session.text.length}`);
    return replyJson(res, 200, {
      chatId,
      text: session.text,
      done: session.done,
      error: session.error,
    });
  }

  err('req', `no route for ${method} ${url}`);
  replyJson(res, 404, { error: 'Route not found' });
});

server.listen(PORT, () => {
  console.log(`\nLLM server → http://localhost:${PORT}  (model: ${MODEL})\n`);
  console.log('  POST /v1/chat/completions       SSE stream  (X-Chat-Id, X-Conversation-Id headers)');
  console.log('  POST /v1/chat/start             Async start → { chatId, conversationId }');
  console.log('  GET  /v1/chat/:id/poll          Snapshot    → { text, done }\n');
  log('startup', `API key present: ${Boolean(process.env.GROQ_API_KEY)}, model: ${MODEL}, token delay: ${TOKEN_DELAY_MS}ms`);
});
