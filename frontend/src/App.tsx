import { useState } from 'react'
import SignalRChat from './components/SignalRChat'
import WebSocketEcho from './components/WebSocketEcho'
import { Wifi, Radio, Zap } from 'lucide-react'

type Tab = 'signalr' | 'websocket'

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('signalr')

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <header className="border-b border-slate-700/50 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/20 rounded-lg">
              <Zap className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">SignalR & WebSocket Demo</h1>
              <p className="text-sm text-slate-400">Real-time communication patterns compared side by side</p>
            </div>
          </div>
        </div>
      </header>

      {/* Tab Navigation */}
      <div className="max-w-5xl mx-auto px-6 pt-6">
        <div className="flex gap-2 p-1 bg-slate-800/50 rounded-xl w-fit">
          <button
            onClick={() => setActiveTab('signalr')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'signalr'
                ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <Radio className="w-4 h-4" />
            SignalR
          </button>
          <button
            onClick={() => setActiveTab('websocket')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'websocket'
                ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/25'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <Wifi className="w-4 h-4" />
            Raw WebSocket
          </button>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-5xl mx-auto px-6 py-6">
        {activeTab === 'signalr' ? <SignalRChat /> : <WebSocketEcho />}
      </main>
    </div>
  )
}
