# AI Fiesta — LLM Server

A lightweight Node.js HTTP server that proxies the Groq API with SSE streaming, async poll sessions, and a configurable per-token delay for development pacing.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js ≥ 22.11.0 (ES modules) |
| LLM | @ai-sdk/groq v1.2.9 (Vercel AI SDK) |
| HTTP | Node.js native `node:http` |
| Config | dotenv v16 |

---

## Setup

```bash
cd server
npm install
cp .env.example .env
# Edit .env and set GROQ_API_KEY
node server.js
# → Server listening on http://localhost:5050
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `GROQ_API_KEY` | — | **Required.** Get one at [console.groq.com](https://console.groq.com) |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Groq model ID |
| `LLM_PORT` | `5050` | HTTP port |
| `TOKEN_DELAY_MS` | `0` | Artificial delay per token in ms. Set >0 to slow streaming for dev/demo |

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/v1/chat/completions` | SSE stream. Response headers include `X-Chat-Id` (session ID) and `X-Conversation-Id`. Body: `{ stream: true, model, messages }` |
| `POST` | `/v1/chat/start` | Starts background generation. Returns `202` with `{ chatId }`. Body: `{ model, messages }` |
| `GET` | `/v1/chat/:id/poll` | Returns `{ chatId, text, done, error }`. `text` is always the full accumulated string — the client tracks its own offset to compute deltas |
| `GET` | `/health` | Health check — returns `200 OK` |

---

## Session Management

Sessions are stored in an in-memory `Map` with a 10-minute TTL. There is no persistence across server restarts — the client is responsible for detecting incomplete sessions (via persisted `chatId`) and resuming via `/poll`.

---

## Exposing to a Physical Device

Use ngrok to create a public tunnel:

```bash
ngrok http 5050
```

Copy the HTTPS URL into `src/chat/services/MockLLMService.ts` in the client:

```typescript
const MOCK_SERVER_URL = 'https://xxxx-xxxx.ngrok-free.app';
```
