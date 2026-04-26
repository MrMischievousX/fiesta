# AI Fiesta

A production-quality AI chat application for React Native — featuring real-time SSE streaming, polling fallback, automatic session recovery, and network-aware reconnection.

---

## Screenshots

| | | |
|---|---|---|
| <img src="screenshots/image1.png" width="220" alt="Quick Prompts" /> | <img src="screenshots/image2.png" width="220" alt="Chat Interface" /> | <img src="screenshots/image3.png" width="220" alt="Network Disconnect" /> |
| Quick Prompts | Chat Interface | Network Disconnect |

## Demo

<video src="https://github.com/user-attachments/assets/1468292a-115e-454a-a1e2-db902c4d90a2" controls width="220"></video> 

---

## What It Does

- **Real-time streaming** — SSE responses rendered at 30fps via token batching; no re-render storms
- **Polling fallback** — automatically switches to polling when SSE fails; resumes from exact offset
- **Session recovery** — persists `chatId` to MMKV; incomplete responses resume after app kill or crash
- **Network-aware reconnection** — detects connectivity loss mid-stream, pauses, and resumes when online
- **Stop control** — abort in-flight generation with no ghost tokens; `GenerationGuard` prevents stale callbacks
- **Scroll intelligence** — auto-scrolls to bottom when at bottom; respects user scroll position when scrolled up

---

## Project Structure

```
fiesta/
├── client/          # React Native app (TypeScript, Zustand, React Navigation)
│   └── README.md    # Client-side documentation
└── server/          # Node.js LLM proxy (Groq API, SSE + polling endpoints)
    └── README.md    # Server-side documentation
```

---

## Quick Start

### 1. Start the server

```bash
cd server
npm install
cp .env.example .env   # add your GROQ_API_KEY
node server.js
# → listening on http://localhost:5050
```

Full server setup: [`server/README.md`](server/README.md)

### 2. Run the client

```bash
cd client
yarn install

# iOS only
cd ios && pod install && cd ..

# Run
yarn android   # or yarn ios
```

To test on a physical device, expose the server via ngrok and paste the URL into `src/chat/services/MockLLMService.ts`:

```bash
ngrok http 5050
```

Full client setup: [`client/README.md`](client/README.md)

---

## Documentation

| | |
|---|---|
| [**Client README**](client/README.md) | Architecture, core concepts, component reference, state management |
| [**Server README**](server/README.md) | API endpoints, environment variables, session management |
