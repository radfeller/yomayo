import { useEffect, useState, useRef } from 'react'
import { useAuthStore } from '../store/auth'
import api from '../api/client'
import type { Server, Channel, Message } from '../types'

export default function ChatPage() {
  const { user, logout } = useAuthStore()
  const [servers, setServers] = useState<Server[]>([])
  const [activeServer, setActiveServer] = useState<Server | null>(null)
  const [channels, setChannels] = useState<Channel[]>([])
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [newServerName, setNewServerName] = useState('')
  const [showNewServer, setShowNewServer] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const loadServers = async () => {
    const res = await api.get('/servers')
    setServers(res.data || [])
  }

  const loadChannels = async (serverId: string) => {
    const res = await api.get(`/servers/${serverId}/channels`)
    setChannels(res.data || [])
    if (res.data?.length > 0) setActiveChannel(res.data[0])
  }

  const loadMessages = async (channelId: string) => {
    const res = await api.get(`/channels/${channelId}/messages`)
    setMessages(res.data || [])
  }

  const connectWS = (channelId: string) => {
    wsRef.current?.close()
    const token = localStorage.getItem('token')
    const ws = new WebSocket(`ws://localhost:8080/api/channels/${channelId}/ws?token=${token}`)
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data)
      setMessages(prev => [...prev, msg])
    }
    wsRef.current = ws
  }

  const sendMessage = () => {
    if (!input.trim() || !wsRef.current) return
    wsRef.current.send(JSON.stringify({ content: input }))
    setInput('')
  }

  const createServer = async () => {
    if (!newServerName.trim()) return
    await api.post('/servers', { name: newServerName })
    setNewServerName('')
    setShowNewServer(false)
    loadServers()
  }

  const selectServer = (server: Server) => {
    setActiveServer(server)
    setActiveChannel(null)
    setMessages([])
    loadChannels(server.id)
  }

  useEffect(() => {
    loadServers()
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (!activeChannel) return
    loadMessages(activeChannel.id)
    connectWS(activeChannel.id)
    return () => wsRef.current?.close()
  }, [activeChannel])

  return (
    <div style={s.wrap}>
      {/* Серверы */}
      <div style={s.serverBar}>
        {servers.map(srv => (
          <div
            key={srv.id}
            style={{ ...s.serverIcon, background: activeServer?.id === srv.id ? '#d94f2b' : '#2e2c2a' }}
            onClick={() => selectServer(srv)}
            title={srv.name}
          >
            {srv.name[0].toUpperCase()}
          </div>
        ))}
        <div style={{ ...s.serverIcon, background: '#2e2c2a' }} onClick={() => setShowNewServer(true)} title="Создать сервер">
          +
        </div>
      </div>

      {/* Каналы */}
      <div style={s.sidebar}>
        <div style={s.sidebarHeader}>
          {activeServer ? activeServer.name : 'Йомайо'}
        </div>
        <div style={s.channelList}>
          {channels.map(ch => (
            <div
              key={ch.id}
              style={{ ...s.channelItem, background: activeChannel?.id === ch.id ? '#3a3835' : 'transparent' }}
              onClick={() => setActiveChannel(ch)}
            >
              # {ch.name}
            </div>
          ))}
        </div>
        <div style={s.userBar}>
          <div style={s.userAvatar}>{user?.username?.[0]?.toUpperCase() ?? '?'}</div>
          <span style={{ fontSize: '14px', color: '#f5f2eb' }}>{user?.username}</span>
          <button style={s.logoutBtn} onClick={logout}>Выйти</button>
        </div>
      </div>

      {/* Чат */}
      <div style={s.chat}>
        {activeChannel ? (
          <>
            <div style={s.chatHeader}># {activeChannel.name}</div>
            <div style={s.messages}>
              {messages.map((msg, i) => (
                <div key={msg.id || i} style={s.message}>
                  <div style={s.msgAvatar}>{msg.username?.[0]?.toUpperCase() ?? '?'}</div>
                  <div>
                    <div style={s.msgHeader}>
                      <span style={s.msgName}>{msg.username}</span>
                      <span style={s.msgTime}>{new Date(msg.created_at).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div style={s.msgText}>{msg.content}</div>
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
            <div style={s.inputArea}>
              <input
                style={s.input}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendMessage()}
                placeholder={`Написать в #${activeChannel.name}...`}
              />
              <button style={s.sendBtn} onClick={sendMessage}>→</button>
            </div>
          </>
        ) : (
          <div style={s.empty}>
            {activeServer ? 'Выбери канал' : 'Выбери или создай сервер →'}
          </div>
        )}
      </div>

      {/* Модалка создания сервера */}
      {showNewServer && (
        <div style={s.modal}>
          <div style={s.modalCard}>
            <h2 style={{ marginBottom: '16px', fontSize: '20px' }}>Новый сервер</h2>
            <input
              style={s.modalInput}
              placeholder="Название сервера"
              value={newServerName}
              onChange={e => setNewServerName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && createServer()}
              autoFocus
            />
            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button style={s.modalBtn} onClick={createServer}>Создать</button>
              <button style={{ ...s.modalBtn, background: '#2e2c2a' }} onClick={() => setShowNewServer(false)}>Отмена</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const s: Record<string, React.CSSProperties> = {
  wrap: { display: 'flex', height: '100vh', background: '#1a1917', color: '#f5f2eb', overflow: 'hidden' },
  serverBar: { width: '72px', background: '#111110', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 0', gap: '8px', overflowY: 'auto' },
  serverIcon: { width: '48px', height: '48px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '18px', fontWeight: 700, transition: 'border-radius 0.2s', flexShrink: 0 },
  sidebar: { width: '240px', background: '#1e1c1b', display: 'flex', flexDirection: 'column', borderRight: '1px solid #2e2c2a' },
  sidebarHeader: { padding: '16px 20px', fontWeight: 700, fontSize: '15px', borderBottom: '1px solid #2e2c2a' },
  channelList: { flex: 1, overflowY: 'auto', padding: '8px' },
  channelItem: { padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '14px', color: '#a09c98', marginBottom: '2px' },
  userBar: { padding: '12px 16px', borderTop: '1px solid #2e2c2a', display: 'flex', alignItems: 'center', gap: '10px' },
  userAvatar: { width: '32px', height: '32px', borderRadius: '50%', background: '#d94f2b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700, flexShrink: 0 },
  logoutBtn: { marginLeft: 'auto', background: 'transparent', border: 'none', color: '#7a7570', cursor: 'pointer', fontSize: '12px' },
  chat: { flex: 1, display: 'flex', flexDirection: 'column', background: '#1a1917' },
  chatHeader: { padding: '16px 24px', borderBottom: '1px solid #2e2c2a', fontWeight: 600, fontSize: '15px' },
  messages: { flex: 1, overflowY: 'auto', padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: '16px' },
  message: { display: 'flex', gap: '12px', alignItems: 'flex-start' },
  msgAvatar: { width: '38px', height: '38px', borderRadius: '50%', background: '#3b4cca', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 700, flexShrink: 0 },
  msgHeader: { display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '4px' },
  msgName: { fontSize: '14px', fontWeight: 600 },
  msgTime: { fontSize: '11px', color: '#5a5855' },
  msgText: { fontSize: '14px', color: '#c8c4be', lineHeight: 1.5 },
  inputArea: { padding: '16px 24px', borderTop: '1px solid #2e2c2a', display: 'flex', gap: '8px' },
  input: { flex: 1, background: '#2e2c2a', border: 'none', borderRadius: '8px', padding: '12px 16px', color: '#f5f2eb', fontSize: '15px', outline: 'none' },
  sendBtn: { background: '#d94f2b', border: 'none', borderRadius: '8px', padding: '12px 20px', color: 'white', fontSize: '18px', cursor: 'pointer' },
  empty: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5a5855', fontSize: '16px' },
  modal: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  modalCard: { background: '#242220', padding: '32px', borderRadius: '16px', width: '360px', border: '1px solid #2e2c2a' },
  modalInput: { width: '100%', background: '#1a1917', border: '1px solid #2e2c2a', borderRadius: '8px', padding: '12px 16px', color: '#f5f2eb', fontSize: '15px', outline: 'none' },
  modalBtn: { flex: 1, background: '#d94f2b', border: 'none', borderRadius: '8px', padding: '12px', color: 'white', fontSize: '15px', fontWeight: 700, cursor: 'pointer' },
}