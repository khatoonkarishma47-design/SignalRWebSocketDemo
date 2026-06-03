# SignalR & WebSocket Demo

A side-by-side comparison of **SignalR** and **Raw WebSocket** for real-time communication in ASP.NET Core + React.

## Project Structure

```
signalr-websocket-demo/
├── backend/                    # ASP.NET Core 8 server
│   ├── Program.cs              # Server setup (SignalR + WebSocket middleware)
│   ├── Hubs/
│   │   └── ChatHub.cs         # SignalR Hub with groups, typing, broadcast
│   └── Middleware/
│       └── WebSocketMiddleware.cs  # Raw WebSocket echo endpoint
└── frontend/                   # React + TypeScript + Vite
    ├── src/
    │   ├── App.tsx             # Tab navigation between demos
    │   └── components/
    │       ├── SignalRChat.tsx  # SignalR chat demo
    │       └── WebSocketEcho.tsx # Raw WebSocket echo demo
    └── package.json
```

## How It Works

### SignalR (Tab 1)
- Connects to `/hubs/chat` using `@microsoft/signalr` client
- Auto-negotiates transport (WebSocket → SSE → Long Polling)
- Built-in reconnection with exponential backoff
- RPC-style method invocation: `connection.invoke('SendMessage', user, msg)`
- Server-managed groups: `connection.invoke('JoinGroup', 'room1')`
- Typing indicators via `SendTypingIndicator`

### Raw WebSocket (Tab 2)
- Connects to `/ws` using native `new WebSocket(url)`
- Manual lifecycle handling (onopen, onmessage, onclose, onerror)
- No auto-reconnect — you implement it yourself
- Raw text frames — no method routing or serialization
- Server echoes messages back with metadata

## Running the Demo

### Prerequisites
- .NET 8 SDK
- Node.js 18+

### 1. Start the backend
```bash
cd backend
dotnet run
```
Server starts on `http://localhost:5000`

### 2. Start the frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend starts on `http://localhost:5173`

### 3. Open browser
Navigate to `http://localhost:5173` and switch between the SignalR and WebSocket tabs.

## Key Differences

| Feature | SignalR | Raw WebSocket |
|---------|---------|---------------|
| Transport | Auto-negotiates (WS/SSE/LP) | WebSocket only |
| Reconnection | Built-in with backoff | Manual |
| Method Invocation | RPC-style (hub.invoke) | Raw message frames |
| Groups | Server-managed | Self-managed |
| Serialization | Built-in JSON/MsgPack | Manual |
| Protocol overhead | Higher (framing) | Minimal |
