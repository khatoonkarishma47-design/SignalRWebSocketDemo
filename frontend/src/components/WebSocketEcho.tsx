import { useState, useEffect, useRef, useCallback } from 'react'
import { Wifi, Send, Trash2, LogIn, LogOut } from 'lucide-react'

interface WsMessage {
  type: string
  connectionId?: string
  message?: string
  originalMessage?: string
  timestamp?: string
  serverNote?: string
  direction: 'sent' | 'received'
  raw: string
  time: Date
}

const WS_URL = 'ws://localhost:5000/ws'

export default function WebSocketEcho() {
  const [ws, setWs] = useState<WebSocket | null>(null)
  const [connected, setConnected] = useState(false)
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<WsMessage[]>([])
  const [connectionId, setConnectionId] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const connect = useCallback(() => {
    const socket = new WebSocket(WS_URL)

    socket.onopen = () => {
      setConnected(true)
      setWs(socket)
    }

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'welcome') {
          setConnectionId(data.connectionId)
        }
        setMessages(prev => [...prev, {
          ...data,
          direction: 'received',
          raw: event.data,
          time: new Date()
        }])
      } catch {
        setMessages(prev => [...prev, {
          type: 'unknown',
          direction: 'received',
          raw: event.data,
          time: new Date()
        }])
      }
    }

    socket.onclose = () => {
      setConnected(false)
      setWs(null)
      setConnectionId(null)
    }

    socket.onerror = (err) => {
      console.error('WebSocket error:', err)
    }

    setWs(socket)
  }, [])

  const disconnect = useCallback(() => {
    if (ws) {
      ws.close()
      setWs(null)
      setConnected(false)
      setConnectionId(null)
    }
  }, [ws])

  const sendMessage = useCallback(() => {
    if (!ws || ws.readyState !== WebSocket.OPEN || !message.trim()) return

    ws.send(message.trim())

    setMessages(prev => [...prev, {
      type: 'sent',
      direction: 'sent',
      raw: message.trim(),
      time: new Date()
    }])
    setMessage('')
  }, [ws, message])

  const clearMessages = useCallback(() => {
    setMessages([])
  }, [])

  const readyStateLabel = (state: number) => {
    switch (state) {
      case WebSocket.CONNECTING: return 'CONNECTING'
      case WebSocket.OPEN: return 'OPEN'
      case WebSocket.CLOSING: return 'CLOSING'
      case WebSocket.CLOSED: return 'CLOSED'
      default: return 'UNKNOWN'
    }
  }

  return (
    <div className="space-y-6">
      {/* Info Card */}
      <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-5">
        <h3 className="text-emerald-300 font-semibold flex items-center gap-2 mb-2">
          <Wifi className="w-5 h-5" /> What is a Raw WebSocket?
        </h3>
        <p className="text-slate-300 text-sm leading-relaxed">
          A WebSocket is a persistent, full-duplex TCP connection. Unlike HTTP's request-response model,
          both client and server can push messages at any time. You handle
          <strong className="text-emerald-300"> connection lifecycle</strong>,
          <strong className="text-emerald-300"> reconnection</strong>,
          <strong className="text-emerald-300"> serialization</strong>, and
          <strong className="text-emerald-300"> message routing</strong> yourself.
        </p>
      </div>

      {/* Connection Panel */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
        <h3 className="text-white font-semibold mb-4">Connection Settings</h3>
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm text-slate-400 mb-1">WebSocket URL</label>
            <input
              type="text"
              value={WS_URL}
              disabled
              className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-slate-400 text-sm opacity-50"
            />
          </div>
          <div className="min-w-[120px]">
            <label className="block text-sm text-slate-400 mb-1">ReadyState</label>
            <div className="px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm">
              <span className={connected ? 'text-emerald-400' : 'text-slate-500'}>
                {ws ? readyStateLabel(ws.readyState) : 'CLOSED'}
              </span>
            </div>
          </div>
          {!connected ? (
            <button
              onClick={connect}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-medium transition-colors"
            >
              <LogIn className="w-4 h-4" /> Connect
            </button>
          ) : (
            <button
              onClick={disconnect}
              className="flex items-center gap-2 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg text-sm font-medium transition-colors"
            >
              <LogOut className="w-4 h-4" /> Disconnect
            </button>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-slate-500'}`} />
          <span className="text-sm text-slate-400">
            {connected
              ? `Connected${connectionId ? ` (ID: ${connectionId})` : ''}`
              : 'Disconnected'}
          </span>
        </div>
      </div>

      {/* Message Log */}
      {connected && (
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50">
            <h3 className="text-white font-semibold text-sm">Message Log</h3>
            <button
              onClick={clearMessages}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-red-400 transition-colors"
            >
              <Trash2 className="w-3 h-3" /> Clear
            </button>
          </div>

          <div className="h-80 overflow-y-auto p-4 space-y-2">
            {messages.length === 0 && (
              <p className="text-slate-500 text-sm text-center mt-12">No messages yet. Send something!</p>
            )}
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`rounded-lg p-3 text-xs font-mono ${
                  msg.direction === 'sent'
                    ? 'bg-amber-500/10 border border-amber-500/20 ml-8'
                    : msg.type === 'welcome'
                    ? 'bg-emerald-500/10 border border-emerald-500/20 mr-8'
                    : 'bg-blue-500/10 border border-blue-500/20 mr-8'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-semibold ${
                    msg.direction === 'sent' ? 'text-amber-400' : 'text-blue-400'
                  }`}>
                    {msg.direction === 'sent' ? '▲ SENT' : `▼ ${msg.type?.toUpperCase() || 'RECEIVED'}`}
                  </span>
                  <span className="text-slate-500">{msg.time.toLocaleTimeString()}</span>
                </div>
                <pre className="text-slate-300 whitespace-pre-wrap break-all">{msg.raw}</pre>
                {msg.serverNote && (
                  <p className="mt-1 text-emerald-400/70 italic">{msg.serverNote}</p>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="border-t border-slate-700/50 p-3 flex gap-2">
            <input
              type="text"
              value={message}
              onChange={e => setMessage(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendMessage()}
              placeholder="Type a message to echo..."
              className="flex-1 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
            />
            <button
              onClick={sendMessage}
              disabled={!message.trim()}
              className="flex items-center gap-1 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 text-white rounded-lg text-sm font-medium transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Key Concepts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: 'Manual Lifecycle', desc: 'You handle onopen, onmessage, onerror, onclose events yourself' },
          { title: 'No Auto-Reconnect', desc: 'If the connection drops, you must implement reconnection logic manually' },
          { title: 'Raw Frames', desc: 'Messages are just text/binary frames — no built-in method routing or serialization' },
        ].map(item => (
          <div key={item.title} className="bg-slate-800/30 border border-slate-700/30 rounded-lg p-4">
            <h4 className="text-emerald-300 font-medium text-sm mb-1">{item.title}</h4>
            <p className="text-slate-400 text-xs leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>

      {/* Comparison Table */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
        <h3 className="text-white font-semibold mb-4">SignalR vs Raw WebSocket — Comparison</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left py-2 px-3 text-slate-400 font-medium">Feature</th>
                <th className="text-left py-2 px-3 text-indigo-400 font-medium">SignalR</th>
                <th className="text-left py-2 px-3 text-emerald-400 font-medium">Raw WebSocket</th>
              </tr>
            </thead>
            <tbody className="text-slate-300">
              <tr className="border-b border-slate-700/30">
                <td className="py-2 px-3 text-slate-400">Transport</td>
                <td className="py-2 px-3">Auto-negotiates (WS/SSE/LP)</td>
                <td className="py-2 px-3">WebSocket only</td>
              </tr>
              <tr className="border-b border-slate-700/30">
                <td className="py-2 px-3 text-slate-400">Reconnection</td>
                <td className="py-2 px-3">Built-in with backoff</td>
                <td className="py-2 px-3">Manual</td>
              </tr>
              <tr className="border-b border-slate-700/30">
                <td className="py-2 px-3 text-slate-400">Method Invocation</td>
                <td className="py-2 px-3">RPC-style (hub.invoke)</td>
                <td className="py-2 px-3">Raw message frames</td>
              </tr>
              <tr className="border-b border-slate-700/30">
                <td className="py-2 px-3 text-slate-400">Groups</td>
                <td className="py-2 px-3">Server-managed</td>
                <td className="py-2 px-3">Self-managed</td>
              </tr>
              <tr className="border-b border-slate-700/30">
                <td className="py-2 px-3 text-slate-400">Serialization</td>
                <td className="py-2 px-3">Built-in JSON/MsgPack</td>
                <td className="py-2 px-3">Manual</td>
              </tr>
              <tr>
                <td className="py-2 px-3 text-slate-400">Protocol overhead</td>
                <td className="py-2 px-3">Higher (framing)</td>
                <td className="py-2 px-3">Minimal</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
