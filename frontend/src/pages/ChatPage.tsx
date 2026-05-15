import { useNavigate } from 'react-router-dom'
import { useEffect, useState, useRef } from 'react'
import { useAuthStore } from '../store/auth'
import api from '../api/client'
import type { Server, Channel, Message } from '../types'
import VoiceRoom from '../components/VoiceRoom'
import ProfileModal from '../components/ProfileModal'

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

export default function ChatPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const [servers, setServers] = useState<Server[]>([])
  const [activeServer, setActiveServer] = useState<Server | null>(null)
  const [channels, setChannels] = useState<Channel[]>([])
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [newServerName, setNewServerName] = useState('')
  const [showNewServer, setShowNewServer] = useState(false)
  const [avatars, setAvatars] = useState<Record<string, string>>({})
  const wsRef = useRef<WebSocket | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const avatarsRef = useRef<Record<string, string>>({})
  const [showNewChannel, setShowNewChannel] = useState(false)
  const [newChannelName, setNewChannelName] = useState('')
  const [newChannelType, setNewChannelType] = useState<'text' | 'voice'>('text')
  const [showGiphy, setShowGiphy] = useState(false)
  const [giphySearch, setGiphySearch] = useState('')
  const [gifs, setGifs] = useState<Array<{id: string, url: string, preview: string, gif: string}>>([])
  const [gifsLoading, setGifsLoading] = useState(false)
  const [inVoice, setInVoice] = useState(false)
  const [voiceChannelId, setVoiceChannelId] = useState('')
  const [voiceChannelName, setVoiceChannelName] = useState('')
  const [showProfile, setShowProfile] = useState(false)
  const debouncedSearch = useDebounce(giphySearch, 400)

  const loadAvatar = async (userId: string) => {
    if (avatarsRef.current[userId] !== undefined) return
    avatarsRef.current[userId] = ''
    try {
      const res = await api.get(`/users/${userId}`)
      if (res.data.avatar_url) {
        avatarsRef.current[userId] = res.data.avatar_url
        setAvatars(prev => ({ ...prev, [userId]: res.data.avatar_url }))
      }
    } catch {}
  }

  const loadServers = async () => {
    const res = await api.get('/servers')
    setServers(res.data || [])
  }

  const searchGifs = async (query: string) => {
    if (!query.trim()) { setGifs([]); return }
    setGifsLoading(true)
    const key = (import.meta as any).env.VITE_GIPHY_KEY
    const res = await fetch(`https://api.giphy.com/v1/gifs/search?api_key=${key}&q=${query}&limit=24&rating=g`)
    const data = await res.json()
    setGifs(data.data.map((g: any) => ({
      id: g.id,
      url: g.images.original.url,
      preview: g.images.fixed_height_downsampled.url,
      gif: g.images.fixed_height.url,
    })))
    setGifsLoading(false)
  }

  const loadTrending = async () => {
    setGifsLoading(true)
    const key = (import.meta as any).env.VITE_GIPHY_KEY
    const res = await fetch(`https://api.giphy.com/v1/gifs/trending?api_key=${key}&limit=24&rating=g`)
    const data = await res.json()
    setGifs(data.data.map((g: any) => ({
      id: g.id,
      url: g.images.original.url,
      preview: g.images.fixed_height_downsampled.url,
      gif: g.images.fixed_height.url,
    })))
    setGifsLoading(false)
  }

  const loadChannels = async (serverId: string) => {
    const res = await api.get(`/servers/${serverId}/channels`)
    setChannels(res.data || [])
    const textChannels = (res.data || []).filter((c: Channel) => c.type === 'text')
    if (textChannels.length > 0) setActiveChannel(textChannels[0])
  }

  const sendGif = (gif: string) => {
    if (!wsRef.current) return
    wsRef.current.send(JSON.stringify({ content: gif }))
    setShowGiphy(false)
    setGifs([])
    setGiphySearch('')
  }

  const loadMessages = async (channelId: string) => {
    const res = await api.get(`/channels/${channelId}/messages`)
    const msgs = res.data || []
    setMessages(msgs)
    const uniqueIds = [...new Set(msgs.map((m: Message) => m.user_id))] as string[]
    uniqueIds.forEach(id => loadAvatar(id))
  }

  const connectWS = (channelId: string) => {
    wsRef.current?.close()
    const token = localStorage.getItem('token')
    const ws = new WebSocket(`ws://localhost:8080/api/channels/${channelId}/ws?token=${token}`)
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data)
      setMessages(prev => [...prev, msg])
      loadAvatar(msg.user_id)
    }
    wsRef.current = ws
  }

  const sendMessage = () => {
    if (!input.trim() || !wsRef.current) return
    wsRef.current.send(JSON.stringify({ content: input }))
    setInput('')
  }

  const createChannel = async () => {
    if (!newChannelName.trim() || !activeServer) return
    await api.post(`/servers/${activeServer.id}/channels`, {
      name: newChannelName,
      type: newChannelType,
    })
    setNewChannelName('')
    setNewChannelType('text')
    setShowNewChannel(false)
    loadChannels(activeServer.id)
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
    setInVoice(false)
    loadChannels(server.id)
  }

  const createInvite = async () => {
    if (!activeServer) return
    const res = await api.post(`/servers/${activeServer.id}/invite`)
    alert(`Ссылка для приглашения:\n${res.data.url}`)
  }

  useEffect(() => { loadServers() }, [])
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])
  useEffect(() => {
    if (!activeChannel) return
    loadMessages(activeChannel.id)
    connectWS(activeChannel.id)
    return () => wsRef.current?.close()
  }, [activeChannel])
  useEffect(() => {
    if (debouncedSearch.trim()) searchGifs(debouncedSearch)
  }, [debouncedSearch])

  const textChannels = channels.filter(ch => ch.type === 'text')
  const voiceChannels = channels.filter(ch => ch.type === 'voice')

  return (
    <div style={s.wrap}>

      <div style={s.serverBar}>
        <div
          style={{ ...s.serverIcon, background: '#3b4cca', marginBottom: '4px' }}
          onClick={() => navigate('/dm')}
          title="Личные сообщения"
        >
          💬
        </div>
        <div style={s.divider} />
        {servers.map(srv => (
          <div
            key={srv.id}
            className="server-icon"
            style={{ ...s.serverIcon, background: activeServer?.id === srv.id ? '#d94f2b' : '#2e2c2a' }}
            onClick={() => selectServer(srv)}
            title={srv.name}
          >
            {srv.name[0].toUpperCase()}
          </div>
        ))}
        <div
          className="server-icon"
          style={{ ...s.serverIcon, background: '#2e2c2a' }}
          onClick={() => setShowNewServer(true)}
          title="Создать сервер"
        >
          +
        </div>
      </div>

      <div style={s.sidebar}>
        <div style={s.sidebarHeader}>
          <span>{activeServer ? activeServer.name : 'Йомайо'}</span>
          {activeServer && (
            <button style={s.addChannelBtn} onClick={() => setShowNewChannel(true)} title="Создать канал">+</button>
          )}
        </div>
        <div style={s.channelList}>
          {textChannels.length > 0 && <div style={s.channelGroup}>ТЕКСТ</div>}
          {textChannels.map(ch => (
            <div
              key={ch.id}
              style={{ ...s.channelItem, background: activeChannel?.id === ch.id && !inVoice ? '#3a3835' : 'transparent' }}
              onClick={() => { setActiveChannel(ch); setInVoice(false) }}
            >
              # {ch.name}
            </div>
          ))}
          {voiceChannels.length > 0 && <div style={s.channelGroup}>ГОЛОС</div>}
          {voiceChannels.map(ch => (
            <div
              key={ch.id}
              style={{ ...s.channelItem, background: voiceChannelId === ch.id && inVoice ? '#3a3835' : 'transparent' }}
              onClick={() => { setVoiceChannelId(ch.id); setVoiceChannelName(ch.name); setInVoice(true) }}
            >
              🔊 {ch.name}
            </div>
          ))}
        </div>
        <div style={s.userBar}>
          <div
            style={s.userAvatar}
            onClick={() => setShowProfile(true)}
            title="Профиль"
          >
            {user?.avatar_url
              ? <img src={user.avatar_url} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
              : user?.username?.[0]?.toUpperCase() ?? '?'
            }
          </div>
          <span style={{ fontSize: '14px', color: '#f5f2eb' }}>{user?.username}</span>
          {activeServer && (
            <button style={{ ...s.logoutBtn, marginLeft: 0 }} onClick={createInvite} title="Пригласить">👤+</button>
          )}
          <button style={s.logoutBtn} onClick={logout}>Выйти</button>
        </div>
      </div>

      <div style={{ ...s.chat, position: 'relative' }}>
        {inVoice ? (
          <VoiceRoom channelId={voiceChannelId} channelName={voiceChannelName} onLeave={() => setInVoice(false)} />
        ) : activeChannel ? (
          <>
            <div style={s.chatHeader}># {activeChannel.name}</div>
            <div style={s.messages}>
              {messages.map((msg, i) => (
                <div key={msg.id || i} style={s.message}>
                  <div style={s.msgAvatar}>
                    {avatars[msg.user_id]
                      ? <img src={avatars[msg.user_id]} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                      : msg.username?.[0]?.toUpperCase() ?? '?'
                    }
                  </div>
                  <div>
                    <div style={s.msgHeader}>
                      <span style={s.msgName}>{msg.username}</span>
                      <span style={s.msgTime}>{new Date(msg.created_at).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div style={s.msgText}>
                        {msg.content.includes('giphy.com')
                          ? <img src={msg.content} style={{ maxWidth: '240px', maxHeight: '180px', borderRadius: '8px', display: 'block' }} />
                          : msg.content
                        }
                    </div>
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            {showGiphy && (
              <div style={s.giphyPanel}>
                <div style={{ padding: '8px', borderBottom: '1px solid #2e2c2a' }}>
                  <input
                    style={{ ...s.input, width: '100%' }}
                    placeholder="🔍 Поиск гифок..."
                    value={giphySearch}
                    onChange={e => setGiphySearch(e.target.value)}
                    autoFocus
                  />
                </div>
                <div style={s.gifGrid}>
                  {gifsLoading
                    ? Array.from({ length: 12 }).map((_, i) => (
                        <div key={i} style={{
                          width: '100%',
                          height: i % 3 === 0 ? '90px' : i % 3 === 1 ? '70px' : '80px',
                          marginBottom: '3px', borderRadius: '4px', background: '#2e2c2a',
                          animation: 'pulse 1.2s ease infinite',
                          animationDelay: `${i * 0.05}s`,
                          breakInside: 'avoid' as const, display: 'block',
                        }} />
                      ))
                    : gifs.map(gif => (
                        <img key={gif.id} src={gif.preview} className="gif-item"
                          style={s.gifItem} onClick={() => sendGif(gif.gif)} loading="lazy" />
                      ))
                  }
                </div>
              </div>
            )}

            <div style={s.inputArea}>
              <button style={s.gifBtn} onClick={() => { setShowGiphy(!showGiphy); if (!showGiphy) loadTrending() }}>GIF</button>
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

      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}

      {showNewServer && (
        <div style={s.modal}>
          <div style={s.modalCard}>
            <h2 style={{ marginBottom: '16px', fontSize: '20px' }}>Новый сервер</h2>
            <input style={s.modalInput} placeholder="Название сервера" value={newServerName}
              onChange={e => setNewServerName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && createServer()} autoFocus />
            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button style={s.modalBtn} onClick={createServer}>Создать</button>
              <button style={{ ...s.modalBtn, background: '#2e2c2a' }} onClick={() => setShowNewServer(false)}>Отмена</button>
            </div>
          </div>
        </div>
      )}

      {showNewChannel && (
        <div style={s.modal}>
          <div style={s.modalCard}>
            <h2 style={{ marginBottom: '16px', fontSize: '20px' }}>Новый канал</h2>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
              <button style={{ ...s.modalBtn, background: newChannelType === 'text' ? '#d94f2b' : '#2e2c2a' }} onClick={() => setNewChannelType('text')}>💬 Текст</button>
              <button style={{ ...s.modalBtn, background: newChannelType === 'voice' ? '#d94f2b' : '#2e2c2a' }} onClick={() => setNewChannelType('voice')}>🔊 Голос</button>
            </div>
            <input
              style={s.modalInput}
              placeholder={newChannelType === 'voice' ? 'голосовой-канал' : 'название-канала'}
              value={newChannelName}
              onChange={e => setNewChannelName(e.target.value.toLowerCase().replace(/\s/g, '-'))}
              onKeyDown={e => e.key === 'Enter' && createChannel()}
              autoFocus
            />
            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button style={s.modalBtn} onClick={createChannel}>Создать</button>
              <button style={{ ...s.modalBtn, background: '#2e2c2a' }} onClick={() => setShowNewChannel(false)}>Отмена</button>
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
  serverIcon: { width: '48px', height: '48px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '18px', fontWeight: 700, transition: 'border-radius 0.2s, transform 0.15s', flexShrink: 0 },
  divider: { width: '32px', height: '1px', background: '#2e2c2a' },
  sidebar: { width: '240px', background: '#1e1c1b', display: 'flex', flexDirection: 'column', borderRight: '1px solid #2e2c2a' },
  sidebarHeader: { padding: '16px 20px', fontWeight: 700, fontSize: '15px', borderBottom: '1px solid #2e2c2a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  channelList: { flex: 1, overflowY: 'auto', padding: '8px' },
  channelGroup: { padding: '8px 12px 4px', fontSize: '11px', fontWeight: 700, color: '#5a5855', letterSpacing: '0.5px' },
  channelItem: { padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '14px', color: '#a09c98', marginBottom: '2px', transition: 'background 0.15s' },
  userBar: { padding: '12px 16px', borderTop: '1px solid #2e2c2a', display: 'flex', alignItems: 'center', gap: '10px' },
  userAvatar: { width: '32px', height: '32px', borderRadius: '50%', background: '#d94f2b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700, flexShrink: 0, cursor: 'pointer', overflow: 'hidden' },
  addChannelBtn: { background: 'transparent', border: 'none', color: '#7a7570', cursor: 'pointer', fontSize: '20px', lineHeight: 1, padding: '0 4px' },
  logoutBtn: { marginLeft: 'auto', background: 'transparent', border: 'none', color: '#7a7570', cursor: 'pointer', fontSize: '12px' },
  chat: { flex: 1, display: 'flex', flexDirection: 'column', background: '#1a1917' },
  chatHeader: { padding: '16px 24px', borderBottom: '1px solid #2e2c2a', fontWeight: 600, fontSize: '15px' },
  messages: { flex: 1, overflowY: 'auto', padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: '16px' },
  message: { display: 'flex', gap: '12px', alignItems: 'flex-start', animation: 'slideIn 0.2s ease' },
  msgAvatar: { width: '38px', height: '38px', borderRadius: '50%', background: '#3b4cca', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 700, flexShrink: 0, overflow: 'hidden' },
  msgHeader: { display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '4px' },
  msgName: { fontSize: '14px', fontWeight: 600 },
  msgTime: { fontSize: '11px', color: '#5a5855' },
  msgText: { fontSize: '14px', color: '#c8c4be', lineHeight: 1.5 },
  inputArea: { padding: '16px 24px', borderTop: '1px solid #2e2c2a', display: 'flex', gap: '8px' },
  input: { flex: 1, background: '#2e2c2a', border: 'none', borderRadius: '8px', padding: '12px 16px', color: '#f5f2eb', fontSize: '15px', outline: 'none' },
  sendBtn: { background: '#d94f2b', border: 'none', borderRadius: '8px', padding: '12px 20px', color: 'white', fontSize: '18px', cursor: 'pointer' },
  gifBtn: { background: '#2e2c2a', border: 'none', borderRadius: '8px', padding: '12px 14px', color: '#a09c98', fontSize: '12px', fontWeight: 700, cursor: 'pointer' },
  giphyPanel: { position: 'absolute', bottom: '70px', left: '0', right: '0', background: '#141312', border: '1px solid #2e2c2a', borderRadius: '12px', height: '360px', display: 'flex', flexDirection: 'column', zIndex: 50, margin: '0 16px', overflow: 'hidden' },
  gifGrid: { columnCount: 4, columnGap: '3px', padding: '6px', overflowY: 'auto', flex: 1 },
  gifItem: { width: '100%', marginBottom: '3px', borderRadius: '4px', cursor: 'pointer', display: 'block', breakInside: 'avoid' as const, animation: 'fadeIn 0.2s ease' },
  empty: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5a5855', fontSize: '16px' },
  modal: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  modalCard: { background: '#242220', padding: '32px', borderRadius: '16px', width: '360px', border: '1px solid #2e2c2a', animation: 'popIn 0.2s ease' },
  modalInput: { width: '100%', background: '#1a1917', border: '1px solid #2e2c2a', borderRadius: '8px', padding: '12px 16px', color: '#f5f2eb', fontSize: '15px', outline: 'none' },
  modalBtn: { flex: 1, background: '#d94f2b', border: 'none', borderRadius: '8px', padding: '12px', color: 'white', fontSize: '15px', fontWeight: 700, cursor: 'pointer' },
}