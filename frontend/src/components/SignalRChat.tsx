import { useState, useEffect, useRef, useCallback } from 'react'
import * as signalR from '@microsoft/signalr'
import { Radio, Send, Users, LogOut, LogIn, Bot, MessageSquare, User } from 'lucide-react'

interface ChatMessage {
  user: string
  text: string
  timestamp: Date
  isSystem?: boolean
}

interface BotChatMessage {
  text: string
  timestamp: Date
  isFromBot: boolean
  botType?: string
}

interface DirectMessage {
  text: string
  timestamp: Date
  fromMe: boolean
  fromUser?: string
  toUser?: string
}

type ChatMode = 'group' | 'dm' | 'bot'

const HUB_URL = 'http://localhost:5000/hubs/chat'

export default function SignalRChat() {
  const [connection, setConnection] = useState<signalR.HubConnection | null>(null)
  const [connected, setConnected] = useState(false)
  const [userName, setUserName] = useState('')
  const [chatMode, setChatMode] = useState<ChatMode>('group')

  // Group Chat state
  const [groupMessage, setGroupMessage] = useState('')
  const [groupMessages, setGroupMessages] = useState<ChatMessage[]>([])
  const [groupName, setGroupName] = useState('room1')
  const [joinedGroup, setJoinedGroup] = useState(false)
  const [typingUser, setTypingUser] = useState<string | null>(null)

  // Online Users & Direct Message state
  const [onlineUsers, setOnlineUsers] = useState<string[]>([])
  const [selectedUser, setSelectedUser] = useState<string | null>(null)
  const [dmMessage, setDmMessage] = useState('')
  const [directMessages, setDirectMessages] = useState<Record<string, DirectMessage[]>>({})
  const [directTypingUser, setDirectTypingUser] = useState<string | null>(null)

  // Bot Chat state
  const [botMessage, setBotMessage] = useState('')
  const [botMessages, setBotMessages] = useState<BotChatMessage[]>([])
  const [botTyping, setBotTyping] = useState(false)

  const groupMessagesEndRef = useRef<HTMLDivElement>(null)
  const botMessagesEndRef = useRef<HTMLDivElement>(null)
  const dmMessagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => { groupMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [groupMessages])
  useEffect(() => { botMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [botMessages])
  useEffect(() => { dmMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [directMessages, selectedUser])

  useEffect(() => {
    if (typingUser) { const t = setTimeout(() => setTypingUser(null), 3000); return () => clearTimeout(t) }
  }, [typingUser])

  useEffect(() => {
    if (directTypingUser) { const t = setTimeout(() => setDirectTypingUser(null), 3000); return () => clearTimeout(t) }
  }, [directTypingUser])

  const connect = useCallback(async () => {
    if (!userName.trim()) return

    const conn = new signalR.HubConnectionBuilder()
      .withUrl(HUB_URL)
      .withAutomaticReconnect([0, 2000, 5000, 10000])
      .configureLogging(signalR.LogLevel.Information)
      .build()

    // Group Chat handlers
    conn.on('ReceiveMessage', (user: string, text: string) => {
      setGroupMessages(prev => [...prev, { user, text, timestamp: new Date(), isSystem: user === 'System' }])
    })
    conn.on('UserTyping', (user: string) => { setTypingUser(user) })

    // Online Users handlers
    conn.on('OnlineUsers', (users: string[]) => { setOnlineUsers(users) })
    conn.on('UserJoined', (user: string) => { setOnlineUsers(prev => [...prev.filter(u => u !== user), user]) })
    conn.on('UserLeft', (user: string) => {
      setOnlineUsers(prev => prev.filter(u => u !== user))
      if (selectedUser === user) setSelectedUser(null)
    })

    // Direct Message handlers
    conn.on('DirectMessageReceived', (fromUser: string, message: string) => {
      setDirectMessages(prev => ({
        ...prev,
        [fromUser]: [...(prev[fromUser] || []), { text: message, timestamp: new Date(), fromMe: false, fromUser }]
      }))
    })
    conn.on('DirectMessageSent', (toUser: string, message: string) => {
      setDirectMessages(prev => ({
        ...prev,
        [toUser]: [...(prev[toUser] || []), { text: message, timestamp: new Date(), fromMe: true, toUser }]
      }))
    })
    conn.on('DirectMessageError', (error: string) => {
      setGroupMessages(prev => [...prev, { user: 'System', text: error, timestamp: new Date(), isSystem: true }])
    })
    conn.on('DirectTyping', (fromUser: string) => { setDirectTypingUser(fromUser) })

    // Bot Chat handlers
    conn.on('BotChatSent', (message: string) => {
      setBotMessages(prev => [...prev, { text: message, timestamp: new Date(), isFromBot: false }])
    })
    conn.on('BotChatReceived', (text: string, botType: string) => {
      setBotTyping(false)
      setBotMessages(prev => [...prev, { text, timestamp: new Date(), isFromBot: true, botType }])
    })

    conn.onreconnected(async () => {
      setConnected(true)
      await conn.invoke('RegisterUser', userName)
      setGroupMessages(prev => [...prev, { user: 'System', text: 'Reconnected to server', timestamp: new Date(), isSystem: true }])
    })
    conn.onreconnecting(() => {
      setConnected(false)
      setGroupMessages(prev => [...prev, { user: 'System', text: 'Attempting to reconnect...', timestamp: new Date(), isSystem: true }])
    })
    conn.onclose(() => { setConnected(false); setOnlineUsers([]) })

    try {
      await conn.start()
      await conn.invoke('RegisterUser', userName)
      setConnected(true)
      setConnection(conn)
    } catch (err) {
      console.error('SignalR connection error:', err)
    }
  }, [userName, selectedUser])

  const disconnect = useCallback(async () => {
    if (connection) {
      await connection.stop()
      setConnection(null)
      setConnected(false)
      setJoinedGroup(false)
      setOnlineUsers([])
      setSelectedUser(null)
    }
  }, [connection])

  // Group Chat Actions
  const sendGroupMessage = useCallback(async () => {
    if (!connection || !groupMessage.trim()) return
    try {
      if (joinedGroup) {
        await connection.invoke('SendMessageToGroup', groupName, userName, groupMessage.trim())
      } else {
        await connection.invoke('SendMessage', userName, groupMessage.trim())
      }
      setGroupMessage('')
    } catch (err) { console.error('Send error:', err) }
  }, [connection, groupMessage, userName, joinedGroup, groupName])

  const joinGroup = useCallback(async () => {
    if (!connection) return
    try { await connection.invoke('JoinGroup', groupName); setJoinedGroup(true) }
    catch (err) { console.error('Join group error:', err) }
  }, [connection, groupName])

  const handleTyping = useCallback(() => {
    if (!connection) return
    connection.invoke('SendTypingIndicator', userName).catch(() => {})
  }, [connection, userName])

  // Direct Message Actions
  const sendDirectMessage = useCallback(async () => {
    if (!connection || !dmMessage.trim() || !selectedUser) return
    try {
      await connection.invoke('SendDirectMessage', selectedUser, dmMessage.trim())
      setDmMessage('')
    } catch (err) { console.error('DM error:', err) }
  }, [connection, dmMessage, selectedUser])

  const handleDirectTyping = useCallback(() => {
    if (!connection || !selectedUser) return
    connection.invoke('SendDirectTypingIndicator', selectedUser).catch(() => {})
  }, [connection, selectedUser])

  // Bot Chat Actions
  const sendBotMessage = useCallback(async () => {
    if (!connection || !botMessage.trim()) return
    try { setBotTyping(true); await connection.invoke('SendToBot', botMessage.trim()); setBotMessage('') }
    catch (err) { console.error('Bot chat error:', err); setBotTyping(false) }
  }, [connection, botMessage])

  const currentDmMessages = selectedUser ? (directMessages[selectedUser] || []) : []

  const getUnreadCount = (user: string) => {
    const msgs = directMessages[user] || []
    return msgs.filter(m => !m.fromMe).length
  }

  return (
    <div className="space-y-6">
      {/* Info Card */}
      <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-5">
        <h3 className="text-indigo-300 font-semibold flex items-center gap-2 mb-2">
          <Radio className="w-5 h-5" /> What is SignalR?
        </h3>
        <p className="text-slate-300 text-sm leading-relaxed">
          SignalR is an ASP.NET Core library that abstracts real-time communication. It automatically
          chooses the best transport (WebSockets, Server-Sent Events, Long Polling) and provides
          <strong className="text-indigo-300"> Hub</strong> abstractions for RPC-style method calls,
          <strong className="text-indigo-300"> automatic reconnection</strong>, and
          <strong className="text-indigo-300"> group management</strong> — all handled for you.
        </p>
      </div>

      {/* Connection Panel */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
        <h3 className="text-white font-semibold mb-4">Connection Settings</h3>
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm text-slate-400 mb-1">Username</label>
            <input
              type="text"
              value={userName}
              onChange={e => setUserName(e.target.value)}
              disabled={connected}
              placeholder="Enter your name"
              className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500 disabled:opacity-50"
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm text-slate-400 mb-1">Hub URL</label>
            <input
              type="text"
              value={HUB_URL}
              disabled
              className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-slate-400 text-sm opacity-50"
            />
          </div>
          {!connected ? (
            <button
              onClick={connect}
              disabled={!userName.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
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

        <div className="mt-3 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-slate-500'}`} />
            <span className="text-sm text-slate-400">
              {connected ? `Connected as ${userName}` : 'Disconnected'}
            </span>
          </div>
          {connected && (
            <span className="text-xs text-slate-500">
              {onlineUsers.length} other user{onlineUsers.length !== 1 ? 's' : ''} online
            </span>
          )}
        </div>
      </div>

      {/* ── Chat Mode Selector ── */}
      {connected && (
        <div className="flex gap-2 p-1 bg-slate-800/50 rounded-xl w-fit">
          <button
            onClick={() => setChatMode('group')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-all ${
              chatMode === 'group'
                ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <MessageSquare className="w-4 h-4" /> Group Chat
          </button>
          <button
            onClick={() => setChatMode('dm')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-all ${
              chatMode === 'dm'
                ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/25'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <User className="w-4 h-4" /> Direct Message
          </button>
          <button
            onClick={() => setChatMode('bot')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-all ${
              chatMode === 'bot'
                ? 'bg-violet-500 text-white shadow-lg shadow-violet-500/25'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <Bot className="w-4 h-4" /> Bot Chat
          </button>
        </div>
      )}

      {/* ═══════════════════════════════════════
          GROUP CHAT MODE
         ═══════════════════════════════════════ */}
      {connected && chatMode === 'group' && (
        <>
          {/* Group Panel */}
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
            <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-400" /> Group Messaging
            </h3>
            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <label className="block text-sm text-slate-400 mb-1">Group Name</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={e => setGroupName(e.target.value)}
                  disabled={joinedGroup}
                  placeholder="e.g. room1"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500 disabled:opacity-50"
                />
              </div>
              {!joinedGroup ? (
                <button
                  onClick={joinGroup}
                  className="px-4 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 rounded-lg text-sm font-medium transition-colors"
                >
                  Join Group
                </button>
              ) : (
                <div className="px-4 py-2 bg-green-500/10 text-green-400 rounded-lg text-sm">
                  In group: {groupName}
                </div>
              )}
            </div>
          </div>

          {/* Group Chat Messages */}
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-700/50 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-400" />
              <span className="text-white font-semibold text-sm">
                {joinedGroup ? `Group: ${groupName}` : 'Global Chat'}
              </span>
              <span className="text-xs text-slate-500 ml-auto">Messages broadcast to all clients</span>
            </div>
            <div className="h-80 overflow-y-auto p-4 space-y-3">
              {groupMessages.length === 0 && (
                <p className="text-slate-500 text-sm text-center mt-12">No messages yet. Start chatting!</p>
              )}
              {groupMessages.map((msg, i) => (
                <div key={i} className={`flex flex-col ${msg.isSystem ? 'items-center' : ''}`}>
                  {msg.isSystem ? (
                    <span className="text-xs text-slate-500 italic">{msg.text}</span>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-2">
                        <span className={`text-sm font-semibold ${msg.user === userName ? 'text-emerald-300' : 'text-indigo-300'}`}>
                          {msg.user === userName ? 'You' : msg.user}
                        </span>
                        <span className="text-xs text-slate-500">{msg.timestamp.toLocaleTimeString()}</span>
                      </div>
                      <p className="text-sm text-slate-300">{msg.text}</p>
                    </>
                  )}
                </div>
              ))}
              {typingUser && (
                <div className="text-xs text-slate-500 italic animate-pulse">{typingUser} is typing...</div>
              )}
              <div ref={groupMessagesEndRef} />
            </div>
            <div className="border-t border-slate-700/50 p-3 flex gap-2">
              <input
                type="text"
                value={groupMessage}
                onChange={e => { setGroupMessage(e.target.value); handleTyping() }}
                onKeyDown={e => e.key === 'Enter' && sendGroupMessage()}
                placeholder="Type a message to everyone..."
                className="flex-1 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={sendGroupMessage}
                disabled={!groupMessage.trim()}
                className="flex items-center gap-1 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 text-white rounded-lg text-sm font-medium transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* ═══════════════════════════════════════
          DIRECT MESSAGE MODE
         ═══════════════════════════════════════ */}
      {connected && chatMode === 'dm' && (
        <div className="flex gap-4">
          {/* Online Users Panel */}
          <div className="w-64 shrink-0 bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-700/50 flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-400" />
              <span className="text-white font-semibold text-sm">Online Users</span>
            </div>
            <div className="p-2 space-y-1">
              {onlineUsers.length === 0 && (
                <p className="text-slate-500 text-xs text-center py-4">No other users online</p>
              )}
              {onlineUsers.map(user => (
                <button
                  key={user}
                  onClick={() => setSelectedUser(user)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                    selectedUser === user
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-300 hover:bg-slate-700/50'
                  }`}
                >
                  <div className="w-2 h-2 rounded-full bg-green-400" />
                  <span className="flex-1 text-left truncate">{user}</span>
                  {getUnreadCount(user) > 0 && (
                    <span className="px-1.5 py-0.5 bg-cyan-500 text-white text-xs rounded-full">{getUnreadCount(user)}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* DM Conversation */}
          <div className="flex-1 bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
            {selectedUser ? (
              <>
                <div className="px-4 py-3 border-b border-slate-700/50 flex items-center gap-2">
                  <User className="w-4 h-4 text-cyan-400" />
                  <span className="text-white font-semibold text-sm">{selectedUser}</span>
                  <div className="w-2 h-2 rounded-full bg-green-400" />
                  <span className="text-xs text-slate-500 ml-auto">Private — only you two see this</span>
                </div>
                <div className="h-80 overflow-y-auto p-4 space-y-3">
                  {currentDmMessages.length === 0 && (
                    <div className="text-center mt-8">
                      <User className="w-10 h-10 text-cyan-400/30 mx-auto mb-3" />
                      <p className="text-slate-500 text-sm">Start a conversation with {selectedUser}</p>
                    </div>
                  )}
                  {currentDmMessages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.fromMe ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-xl p-3 ${
                        msg.fromMe
                          ? 'bg-cyan-500/10 border border-cyan-500/20'
                          : 'bg-slate-700/50 border border-slate-600/50'
                      }`}>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-xs font-semibold ${msg.fromMe ? 'text-cyan-300' : 'text-slate-300'}`}>
                            {msg.fromMe ? 'You' : selectedUser}
                          </span>
                          <span className="text-xs text-slate-500">{msg.timestamp.toLocaleTimeString()}</span>
                        </div>
                        <p className="text-sm text-slate-300">{msg.text}</p>
                      </div>
                    </div>
                  ))}
                  {directTypingUser === selectedUser && (
                    <div className="flex justify-start">
                      <div className="bg-slate-700/50 border border-slate-600/50 rounded-xl p-3">
                        <span className="text-xs text-slate-400 italic animate-pulse">{selectedUser} is typing...</span>
                      </div>
                    </div>
                  )}
                  <div ref={dmMessagesEndRef} />
                </div>
                <div className="border-t border-slate-700/50 p-3 flex gap-2">
                  <input
                    type="text"
                    value={dmMessage}
                    onChange={e => { setDmMessage(e.target.value); handleDirectTyping() }}
                    onKeyDown={e => e.key === 'Enter' && sendDirectMessage()}
                    placeholder={`Message ${selectedUser}...`}
                    className="flex-1 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    onClick={sendDirectMessage}
                    disabled={!dmMessage.trim()}
                    className="flex items-center gap-1 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 disabled:opacity-40 text-white rounded-lg text-sm font-medium transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <div className="h-80 flex items-center justify-center">
                <div className="text-center">
                  <User className="w-12 h-12 text-cyan-400/30 mx-auto mb-3" />
                  <p className="text-slate-500 text-sm">Select a user to start a direct message</p>
                  {onlineUsers.length === 0 && (
                    <p className="text-slate-600 text-xs mt-2">No other users online — open another browser tab!</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          BOT CHAT MODE
         ═══════════════════════════════════════ */}
      {connected && chatMode === 'bot' && (
        <>
          <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-violet-500/20 rounded-lg">
                <Bot className="w-6 h-6 text-violet-400" />
              </div>
              <div>
                <h3 className="text-violet-300 font-semibold">SignalBot 🤖</h3>
                <p className="text-xs text-slate-400">Private 1-on-1 chat — only you see this</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {['hello', 'help', 'time', 'joke', 'quote', 'weather', 'about', 'signalr', 'websocket'].map(cmd => (
                <button
                  key={cmd}
                  onClick={() => setBotMessage(cmd)}
                  className="px-2.5 py-1 bg-violet-500/10 border border-violet-500/20 rounded-md text-xs text-violet-300 hover:bg-violet-500/20 transition-colors"
                >
                  {cmd}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-700/50 flex items-center gap-2">
              <Bot className="w-4 h-4 text-violet-400" />
              <span className="text-white font-semibold text-sm">Chat with SignalBot</span>
              <span className="text-xs text-slate-500 ml-auto">Private — only you see this</span>
            </div>
            <div className="h-80 overflow-y-auto p-4 space-y-3">
              {botMessages.length === 0 && (
                <div className="text-center mt-8">
                  <Bot className="w-10 h-10 text-violet-400/30 mx-auto mb-3" />
                  <p className="text-slate-500 text-sm">Start a conversation with SignalBot!</p>
                  <p className="text-slate-600 text-xs mt-1">Try typing "hello" or "help"</p>
                </div>
              )}
              {botMessages.map((msg, i) => (
                <div key={i} className={`flex ${msg.isFromBot ? 'justify-start' : 'justify-end'}`}>
                  <div className={`max-w-[80%] rounded-xl p-3 ${
                    msg.isFromBot ? 'bg-violet-500/10 border border-violet-500/20' : 'bg-indigo-500/10 border border-indigo-500/20'
                  }`}>
                    <div className="flex items-center gap-2 mb-1">
                      {msg.isFromBot && <Bot className="w-3.5 h-3.5 text-violet-400" />}
                      <span className={`text-xs font-semibold ${msg.isFromBot ? 'text-violet-300' : 'text-indigo-300'}`}>
                        {msg.isFromBot ? 'SignalBot' : 'You'}
                      </span>
                      <span className="text-xs text-slate-500">{msg.timestamp.toLocaleTimeString()}</span>
                    </div>
                    <p className="text-sm text-slate-300 whitespace-pre-wrap">{msg.text}</p>
                  </div>
                </div>
              ))}
              {botTyping && (
                <div className="flex justify-start">
                  <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-3 flex items-center gap-2">
                    <Bot className="w-4 h-4 text-violet-400 animate-bounce" />
                    <span className="text-xs text-violet-300 italic animate-pulse">SignalBot is thinking...</span>
                  </div>
                </div>
              )}
              <div ref={botMessagesEndRef} />
            </div>
            <div className="border-t border-slate-700/50 p-3 flex gap-2">
              <input
                type="text"
                value={botMessage}
                onChange={e => setBotMessage(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendBotMessage()}
                placeholder="Ask SignalBot something..."
                className="flex-1 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:border-violet-500"
              />
              <button
                onClick={sendBotMessage}
                disabled={!botMessage.trim()}
                className="flex items-center gap-1 px-4 py-2 bg-violet-500 hover:bg-violet-600 disabled:opacity-40 text-white rounded-lg text-sm font-medium transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Key Concepts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: 'Clients.Client(target)', desc: 'SendDirectMessage delivers to a specific connection — true private messaging', color: 'cyan' },
          { title: 'ConnectedUserService', desc: 'Server tracks who is online by connectionId + username, enabling user discovery', color: 'cyan' },
          { title: 'Auto Reconnect', desc: 'withAutomaticReconnect() handles dropped connections with exponential backoff', color: 'indigo' },
        ].map(item => (
          <div key={item.title} className="bg-slate-800/30 border border-slate-700/30 rounded-lg p-4">
            <h4 className={`font-medium text-sm mb-1 ${item.color === 'cyan' ? 'text-cyan-300' : 'text-indigo-300'}`}>{item.title}</h4>
            <p className="text-slate-400 text-xs leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
