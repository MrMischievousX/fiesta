# AI Fiesta

A production-quality AI chat application built with React Native, featuring real-time streaming responses, robust network handling, and seamless session recovery.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React Native 0.85.2 / React 19 |
| Language | TypeScript (strict) |
| State | Zustand v5 |
| Persistence | react-native-mmkv |
| Keyboard | react-native-keyboard-controller |
| Animation | react-native-reanimated + RN Animated |
| Icons / SVG | react-native-svg |
| Navigation | React Navigation v7 (Native Stack) |
| Safe Area | react-native-safe-area-context |
| Network Detection | @react-native-community/netinfo |
| Toast | react-native-toast-message |
| Dev Server | Node.js + Groq API via ngrok |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                        App.tsx                          │
│  SafeAreaProvider → KeyboardProvider → AppNavigator     │
└─────────────────────────┬───────────────────────────────┘
                          │
┌─────────────────────────▼───────────────────────────────┐
│                     ChatScreen                          │
│  FlatList · InputBar · NovaHeader · KeyboardAvoidingView│
└─────────────────────────┬───────────────────────────────┘
                          │ useNovaChat()
┌─────────────────────────▼───────────────────────────────┐
│                    useNovaChat hook                     │
│  sendPrompt · handleSend · handleStop · recoverSession  │
└───────────┬──────────────────────────┬──────────────────┘
            │                          │
┌───────────▼──────────┐  ┌────────────▼──────────────────┐
│  ChatFlowController  │  │       Zustand Store           │
│  · AbortController   │  │  messages (MMKV-persisted)    │
│  · GenerationGuard   │  │  inputText (ephemeral)        │
│  · TokenBatcher      │  │  activeAssistantMessageId     │
└───────────┬──────────┘  │  bannerMessage                │
            │              └───────────────────────────────┘
┌───────────▼──────────────────────────────────────────────┐
│                    MockLLMService                        │
│                                                          │
│  ┌─────────────────┐    ┌──────────────────────────────┐ │
│  │  SSE (Primary)  │    │     Polling (Fallback)       │ │
│  │  XHR onprogress │    │  POST /v1/chat/start         │ │
│  │  SseLineDecoder │    │  GET  /v1/chat/:id/poll      │ │
│  │  X-Chat-Id hdr  │    │  800ms interval, delta emit  │ │
│  └────────┬────────┘    └──────────────┬───────────────┘ │
│           │ network drop               │ reconnect        │
│           └────────────────────────────┘                  │
│                  pollFromChatId (resume)                  │
└──────────────────────────┬───────────────────────────────┘
                           │ ngrok tunnel
┌──────────────────────────▼───────────────────────────────┐
│                   ../server/server.js                    │
│  POST /v1/chat/completions  (SSE, X-Chat-Id header)     │
│  POST /v1/chat/start        (poll session creation)      │
│  GET  /v1/chat/:id/poll     (incremental text + done)    │
│  Sessions: in-memory Map, 10-min TTL                     │
│  Backend: Groq API (llama-3.3-70b-versatile)            │
└──────────────────────────────────────────────────────────┘
```

---

## Project Structure

```
client/
├── App.tsx                          # Root: providers + status bar
├── index.js                         # RN entry point
├── babel.config.js                  # console removal in production
└── src/
    └── chat/
        ├── classes/
        │   ├── GenerationGuard.ts   # Monotonic counter, stale callback prevention
        │   ├── TokenBatcher.ts      # 33ms token flush interval
        │   └── SseLineDecoder.ts    # Incremental SSE line parser
        ├── components/
        │   ├── BlinkingCursor.tsx   # Animated typing cursor
        │   ├── Icons.tsx            # SVG icon set
        │   ├── InputBar.tsx         # Text input + send/stop button
        │   ├── MessageRow.tsx       # User + assistant bubble renderer
        │   ├── NovaHeader.tsx       # App header with logo
        │   ├── NovaToast.tsx        # Custom toast config
        │   └── QuickPrompts.tsx     # Starter prompt chips
        ├── hooks/
        │   └── useNovaChat.ts       # Core state + stream orchestration
        ├── navigation/
        │   └── AppNavigator.tsx     # React Navigation stack
        ├── screens/
        │   └── ChatScreen.tsx       # Main chat UI
        ├── services/
        │   ├── ChatFlowController.ts # Stream lifecycle + abort
        │   └── MockLLMService.ts    # Network: SSE + polling + recovery
        ├── storage/
        │   └── mmkv.ts              # MMKV storage adapter for Zustand
        ├── store/
        │   └── chatStore.ts         # Zustand store definition
        ├── theme.ts                 # Colors, normalize(), quick prompts
        └── types.ts                 # Shared TypeScript interfaces
```

The LLM server lives in the sibling `../server/` directory. See [`../server/README.md`](../server/README.md) for its documentation.

---

## Core Concepts

### 1. SSE Streaming + Polling Fallback

The primary path opens an SSE connection via `XMLHttpRequest`. XHR is used rather than `fetch` because React Native's Android networking layer (OkHttp) buffers `fetch` response bodies, preventing the incremental chunk delivery that SSE requires. XHR's `onprogress` event is specifically patched in React Native to fire as bytes arrive.

```
XHR POST /v1/chat/completions
  → onprogress fires per chunk
  → SseLineDecoder extracts data: lines
  → tokens emitted → TokenBatcher → UI update

If XHR onerror fires:
  → chatId known? → pollFromChatId (resume existing session from offset)
  → no chatId yet? → pollCompletion (start brand-new session)
```

Polling calls `GET /v1/chat/:id/poll` every 800ms. The server always returns the full accumulated text; the client slices `state.text.slice(lastLength)` to emit only the new delta — no duplicates.

### 2. GenerationGuard — Stale Callback Prevention

Every stream gets a monotonically increasing generation ID. When a stream is stopped or a new one starts, the guard counter increments. Any in-flight callback checks `guard.isActive(generationId)` before touching state — stale callbacks from cancelled streams become silent no-ops.

```
stream A starts → generationId = 1
user stops      → guard.invalidate() → counter = 2
stream B starts → generationId = 3
callback from A → isActive(1) → false → no-op ✓
```

### 3. TokenBatcher — 33ms Flush Interval

Raw SSE tokens arrive at high frequency. Without batching, each token triggers a `setState`, causing excessive re-renders. `TokenBatcher` accumulates tokens in a string buffer and flushes every 33ms (~30fps), capping React renders at a manageable rate regardless of how fast tokens arrive.

On `stop()`, `TokenBatcher` performs a final flush before clearing its interval, ensuring no pending tokens are silently dropped.

### 4. Network Disconnect → Reconnect Resume

`@react-native-community/netinfo` monitors connectivity throughout the SSE lifecycle. When the network drops:

```
NetInfo: isConnected=false
  → networkDisconnected = true
  → xhr.abort() (XHR only — AbortSignal untouched, promise stays pending)

NetInfo: isConnected=true
  → pollFromChatId(chatId, emittedText.length)
  → polling resumes from exact offset — no duplicates, no gaps
```

If the polling fallback itself throws "Network request failed" (NetInfo fires late, network was already down), the error is treated as a disconnect signal: `networkDisconnected = true`, the promise stays pending, and the NetInfo reconnect handler takes over when connectivity returns.

### 5. Session Recovery on App Kill

When a stream is active, the server's `X-Chat-Id` header value is stored in the message object and persisted to MMKV. On the next app launch:

```
useEffect → useChatStore.persist.hasHydrated()
  → last message has assistantStatus: 'streaming'?
     → has chatId?  → recoverSession(chatId, last.text.length)
                         → polls /poll until done=true
                         → emits deltas via appendAssistantDelta
                         → blinking cursor active during recovery
                         → marks message Complete on finish
     → no chatId?   → marks message Stopped
                         (killed before first server response)
```

Recovery streams the remaining text progressively rather than dumping the full response at once, preserving the streaming UX even after a crash.

### 6. Auto-Scroll with User-Scroll Respect

`isAtBottomRef` tracks whether the user is within 32px of the bottom via `onScroll`. `onContentSizeChange` scrolls to bottom only when `isAtBottomRef` is `true`. The check and the `scrollToEnd` call are synchronous in the same tick — no deferred callbacks that could fire with a stale ref value after the user has scrolled away.

When the user sends a message, focuses the input, or picks a quick prompt, `isAtBottomRef` is explicitly set to `true` so the new content always scrolls into view.

---

## Getting Started

### Prerequisites

- Node.js 22.11.0+
- React Native development environment ([Android](https://reactnative.dev/docs/set-up-your-environment) / [iOS](https://reactnative.dev/docs/set-up-your-environment))
- Yarn 4+
- A [Groq API key](https://console.groq.com)

### Install

```bash
git clone <repo-url>
cd fiesta/client
yarn install

# iOS only
cd ios && pod install && cd ..
```

### Start the LLM Server

See [`../server/README.md`](../server/README.md) for full setup. In short:

```bash
cd ../server
npm install
cp .env.example .env   # add your GROQ_API_KEY
node server.js
```

To test on a physical device, expose the server via ngrok:

```bash
ngrok http 5050
```

Copy the HTTPS ngrok URL into `src/chat/services/MockLLMService.ts`:

```typescript
const MOCK_SERVER_URL = 'https://xxxx-xxxx.ngrok-free.app';
```

### Run the App

```bash
# Android
yarn android

# iOS
yarn ios
```

---

## Server Endpoints

> See [`../server/README.md`](../server/README.md) for full server documentation.

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/v1/chat/completions` | SSE stream. Returns `X-Chat-Id` response header. Body: `{ stream: true, model, messages }` |
| `POST` | `/v1/chat/start` | Starts background generation. Returns `{ chatId }` immediately (202) |
| `GET` | `/v1/chat/:id/poll` | Returns current session state: `{ chatId, text, done, error }`. `text` is always the full accumulated string — client tracks offset |

Sessions live in an in-memory `Map` with a 10-minute TTL.

---

## State Management

### Zustand Store (`chatStore.ts`)

| Field | Persisted to MMKV | Resets on restart |
|-------|-------------------|-------------------|
| `messages` | Yes | No |
| `inputText` | No | Yes → `''` |
| `activeAssistantMessageId` | No | Yes → `null` |
| `bannerMessage` | No | Yes → `null` |

Only `messages` is written to MMKV via Zustand's `partialize`. The recovery `useEffect` in `useNovaChat` detects any message with `assistantStatus: 'streaming'` on launch and either recovers it via polling or marks it stopped.

### Message Shape

```typescript
interface NovaMessage {
  id: string;
  text: string;
  createdAt: number;
  role: 'user' | 'assistant';
  assistantStatus?: 'streaming' | 'complete' | 'stopped' | 'error';
  chatId?: string;  // server session ID — enables recovery after app kill
}
```

The `chatId` field is the key to session recovery. It is populated when the server's `X-Chat-Id` response header arrives during SSE, and is stored in the persisted message so it survives process termination.

---

## Component Reference

### UI Components

| Component | File | Role |
|-----------|------|------|
| `ChatScreen` | `screens/ChatScreen.tsx` | Root screen: FlatList, scroll logic, keyboard avoidance |
| `NovaHeader` | `components/NovaHeader.tsx` | Top bar with SVG sparkle logo and action buttons |
| `InputBar` | `components/InputBar.tsx` | Multiline text input with send/stop toggle |
| `MessageRow` | `components/MessageRow.tsx` | User bubble or multi-paragraph assistant bubble with cursor |
| `BlinkingCursor` | `components/BlinkingCursor.tsx` | Native-driver opacity blink, `Animated.View` bar |
| `QuickPrompts` | `components/QuickPrompts.tsx` | Starter prompt chips, visible on empty conversation |
| `NovaToast` | `components/NovaToast.tsx` | Dark pill toast config for offline feedback |
| `Icons` | `components/Icons.tsx` | SVG icon set: Send, Stop, Plus, Dots, Logo, NoConnection |

### Services & Hooks

| Module | File | Role |
|--------|------|------|
| `useNovaChat` | `hooks/useNovaChat.ts` | Orchestrates send, stop, recovery; owns all stream callbacks |
| `ChatFlowController` | `services/ChatFlowController.ts` | AbortController + GenerationGuard + TokenBatcher lifecycle |
| `MockLLMService` | `services/MockLLMService.ts` | XHR SSE, polling fallback, reconnect resume, session recovery |
| `GenerationGuard` | `classes/GenerationGuard.ts` | Monotonic counter preventing stale-callback side-effects |
| `TokenBatcher` | `classes/TokenBatcher.ts` | Accumulates tokens, flushes at 33ms intervals |
| `SseLineDecoder` | `classes/SseLineDecoder.ts` | Stateful SSE parser, handles partial chunk boundaries |

---

## Known Limitations / In Progress

| Item | Status | Notes |
|------|--------|-------|
| SSE on Android | Polling used as primary | SSE code preserved in `_streamCompletionSse` for future re-enable when Android XHR quirks are resolved |
| Conversation history truncation | Not implemented | `buildHistory` sends full history; very long conversations will hit the model context window |
| Markdown rendering | Not implemented | Messages render as plain text paragraphs |
| Multi-conversation | Not implemented | Single conversation only; clear-chat wired but history management not built |
| NetInfo detection lag | Mitigated | "Network request failed" errors treated as disconnect signals to compensate for NetInfo firing late |
