import NetInfo from '@react-native-community/netinfo';
import { SseLineDecoder } from '../classes/SseLineDecoder';
import type { StreamCallbacks } from '../types';

interface StreamCompletionParams extends StreamCallbacks {
  signal: AbortSignal;
  conversationId: string;
  prompt: string;
}

interface OpenAiDeltaShape {
  choices?: Array<{ delta?: { content?: string } }>;
}

interface PollResponse {
  chatId: string;
  text: string;
  done: boolean;
  error: string | null;
}

interface PollLoopParams {
  chatId: string;
  startLength: number;
  signal: AbortSignal;
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (error: Error) => void;
}

const POLL_INTERVAL_MS = 800;

const log = (tag: string, ...args: unknown[]) =>
  console.log(`[LLMService][${tag}]`, ...args);

export class MockLLMService {
  constructor(private readonly baseUrl: string) {}

  // ── Primary path: SSE ─────────────────────────────────────────────────────
  streamCompletion({
    signal,
    conversationId,
    prompt,
    onToken,
    onDone,
    onError,
    onChatId,
  }: StreamCompletionParams): Promise<void> {
    return new Promise(resolve => {
      const xhr = new XMLHttpRequest();
      const parser = new SseLineDecoder();
      let processed = 0;
      let emittedText = '';
      let chatId: string | null = null;
      let receivedDone = false;
      let settled = false;
      let tokenCount = 0;
      let networkDisconnected = false;
      let unsubNetInfo: (() => void) | null = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        unsubNetInfo?.();
        resolve();
      };

      const emit = (token: string) => {
        emittedText += token;
        tokenCount++;
        onToken(token);
      };

      // { once: true } auto-removes the listener, preventing a memory leak
      signal.addEventListener('abort', () => {
        log('sse', `aborting after ${tokenCount} tokens`);
        xhr.abort();
        finish();
      }, { once: true });

      log('sse', `opening POST ${this.baseUrl}/v1/chat/completions conv=${conversationId.slice(0, 8)}`);

      xhr.open('POST', `${this.baseUrl}/v1/chat/completions`);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('Accept', 'text/event-stream');

      xhr.onreadystatechange = () => {
        log('sse', `readyState=${xhr.readyState} status=${xhr.status}`);
      };

      xhr.onprogress = () => {
        if (settled || networkDisconnected) return;

        if (!chatId) {
          chatId = xhr.getResponseHeader('X-Chat-Id');
          if (chatId) {
            log('sse', `got chatId: ${chatId.slice(0, 8)}...`);
            onChatId?.(chatId);
          } else {
            log('sse', 'X-Chat-Id header not present yet');
          }
        }

        const chunk = xhr.responseText.slice(processed);
        processed = xhr.responseText.length;

        log('sse', `onprogress — new chunk: ${chunk.length} bytes, total: ${processed} bytes`);

        for (const payload of parser.push(chunk)) {
          if (payload === '[DONE]') {
            log('sse', `[DONE] received — ${tokenCount} tokens, ${emittedText.length} chars`);
            receivedDone = true;
            onDone();
            finish();
            return;
          }
          const token = this.extractToken(payload);
          if (token) {
            if (tokenCount === 0) log('sse', 'first token arrived');
            emit(token);
          } else {
            log('sse', `unparseable payload: ${payload.slice(0, 60)}`);
          }
        }
      };

      // Kept synchronous; async recovery is isolated in `recover()` with explicit error handling
      xhr.onload = () => {
        if (settled || networkDisconnected) return;
        log('sse', `onload — status=${xhr.status}, total=${processed} bytes, receivedDone=${receivedDone}`);

        if (!chatId) {
          chatId = xhr.getResponseHeader('X-Chat-Id');
          log('sse', `chatId from onload header: ${chatId ?? 'null'}`);
          if (chatId) onChatId?.(chatId);
        }

        for (const payload of parser.flush()) {
          if (payload === '[DONE]') {
            log('sse', '[DONE] found in flush');
            receivedDone = true;
            break;
          }
          const token = this.extractToken(payload);
          if (token) emit(token);
        }

        const recover = async (): Promise<void> => {
          if (!receivedDone && chatId && !signal.aborted) {
            log('sse', `stream ended WITHOUT [DONE] — ${tokenCount} tokens received`);
            log('sse', `polling for missing tokens — chatId ${chatId.slice(0, 8)}...`);
            try {
              const pollRes = await fetch(`${this.baseUrl}/v1/chat/${chatId}/poll`, { signal });
              if (pollRes.ok) {
                const data = (await pollRes.json()) as PollResponse;
                const missing = (data.text ?? '').slice(emittedText.length);
                log('sse', `recovery: full=${data.text?.length} chars, emitted=${emittedText.length}, missing=${missing.length}`);
                if (missing) onToken(missing);
              }
            } catch (e) {
              log('sse', `recovery poll failed: ${(e as Error).message}`);
            }
          } else if (!receivedDone) {
            log('sse', `skipping recovery — chatId=${chatId}, aborted=${signal.aborted}`);
          }
        };

        recover()
          .then(() => { onDone(); finish(); })
          .catch(e => { onError(e as Error); finish(); });
      };

      xhr.onerror = () => {
        if (settled || networkDisconnected) return;
        log('sse', `onerror fired — status=${xhr.status}. Falling back to polling.`);

        const fallback = chatId
          ? this.pollFromChatId({ chatId, startLength: emittedText.length, signal, onToken, onDone, onError })
          : this.pollCompletion({ signal, conversationId, prompt, onToken, onDone, onError, onChatId });

        fallback
          .then(finish)
          .catch(e => {
            const isNetworkError = (e as Error).message === 'Network request failed';
            if (networkDisconnected || isNetworkError) {
              log('sse', 'polling failed due to disconnect — waiting for reconnect');
              networkDisconnected = true;
              return; // don't finish — NetInfo handler will resume
            }
            log('sse', `polling fallback also failed: ${(e as Error).message}`);
            onError(e as Error);
            finish();
          });
      };

      xhr.ontimeout = () => {
        log('sse', 'request timed out');
      };

      xhr.send(
        JSON.stringify({ stream: true, model: 'grok-3-mini', conversationId, prompt }),
      );
      log('sse', 'request sent');

      unsubNetInfo = NetInfo.addEventListener(netState => {
        if (!netState.isConnected && !settled && !networkDisconnected) {
          log('sse', `network disconnected after ${tokenCount} tokens — aborting XHR`);
          networkDisconnected = true;
          xhr.abort();
        } else if (netState.isConnected && networkDisconnected && !settled) {
          log('sse', 'network reconnected — resuming via polling');
          networkDisconnected = false;
          if (signal.aborted) {
            finish();
            return;
          }
          if (chatId) {
            this.pollFromChatId({ chatId, startLength: emittedText.length, signal, onToken, onDone, onError })
              .then(finish)
              .catch(e => { onError(e as Error); finish(); });
          } else {
            log('sse', 'reconnected but no chatId — cannot resume session');
            onError(new Error('Network reconnected but no active session to resume.'));
            finish();
          }
        }
      });
    });
  }

  // ── Reconnect resume: poll an existing session from a known offset ────────
  private pollFromChatId(params: PollLoopParams): Promise<void> {
    log('poll', `resuming chatId ${params.chatId.slice(0, 8)}... from offset ${params.startLength}`);
    return this.runPollLoop(params);
  }

  // ── Fallback path: start a new session then poll ──────────────────────────
  async pollCompletion({
    signal,
    conversationId,
    prompt,
    onToken,
    onDone,
    onError,
    onChatId,
  }: StreamCompletionParams): Promise<void> {
    log('poll', `starting — POST ${this.baseUrl}/v1/chat/start conv=${conversationId.slice(0, 8)}`);

    const startRes = await fetch(`${this.baseUrl}/v1/chat/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId, prompt }),
      signal,
    });

    log('poll', `start response status: ${startRes.status}`);

    if (!startRes.ok) {
      onError(new Error(`Failed to start generation: ${startRes.status}`));
      return;
    }

    const { chatId } = (await startRes.json()) as { chatId: string };
    onChatId?.(chatId);
    log('poll', `chatId: ${chatId.slice(0, 8)}... — polling every ${POLL_INTERVAL_MS}ms`);

    await this.runPollLoop({ chatId, startLength: 0, signal, onToken, onDone, onError });
  }

  // ── Session recovery: used on app restart to fetch completed text ─────────
  async recoverSession({
    chatId,
    startLength,
    onToken,
    onDone,
    onError,
  }: {
    chatId: string;
    startLength: number;
    onToken: (delta: string) => void;
    onDone: () => void;
    onError: (error: Error) => void;
  }): Promise<void> {
    log('recover', `resuming chatId ${chatId.slice(0, 8)}... from offset ${startLength}`);
    // Signal is never externally aborted; loop exits via return on done/error
    try {
      await this.runPollLoop({
        chatId,
        startLength,
        signal: new AbortController().signal,
        onToken,
        onDone,
        onError,
      });
    } catch (e) {
      onError(e as Error);
    }
  }

  // ── Shared poll loop used by all polling paths ────────────────────────────
  private async runPollLoop({
    chatId,
    startLength,
    signal,
    onToken,
    onDone,
    onError,
  }: PollLoopParams): Promise<void> {
    let lastLength = startLength;
    let pollCount = 0;

    while (!signal.aborted) {
      await new Promise<void>(r => setTimeout(r, POLL_INTERVAL_MS));
      if (signal.aborted) break;

      pollCount++;
      const pollRes = await fetch(`${this.baseUrl}/v1/chat/${chatId}/poll`, { signal });

      log('poll', `#${pollCount} status=${pollRes.status}`);

      if (!pollRes.ok) {
        onError(new Error(`Poll failed: ${pollRes.status}`));
        return;
      }

      const state = (await pollRes.json()) as PollResponse;
      log('poll', `#${pollCount} done=${state.done} chars=${state.text.length} error=${state.error ?? 'none'}`);

      if (state.error) {
        onError(new Error(state.error));
        return;
      }

      const newText = state.text.slice(lastLength);
      if (newText) {
        log('poll', `#${pollCount} emitting ${newText.length} new chars`);
        onToken(newText);
        lastLength = state.text.length;
      }

      if (state.done) {
        log('poll', `done after ${pollCount} polls, ${state.text.length} total chars`);
        onDone();
        return;
      }
    }
  }

  private extractToken(payload: string): string {
    try {
      const parsed = JSON.parse(payload) as OpenAiDeltaShape;
      return parsed.choices?.[0]?.delta?.content ?? '';
    } catch {
      return '';
    }
  }
}
