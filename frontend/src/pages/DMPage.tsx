import { useEffect, useState, useRef } from 'react'
import { useAuthStore } from '../store/auth'
import api from '../api/client'
import { useNavigate } from 'react-router-dom'


interface Conversation {
  id: string
  other_id: string
  username: string
  avatar_url?: string
  updated_at: string
}

interface Message {
  id: string
  from_user_id: string
  content: string
  created_at: string
}

export default function DMPage() {
    const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const [convs, setConvs] = useState<Conversation[]>([])
  const [activeConv, setActiveConv] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [newDMUsername, setNewDMUsername] = useState('')
  const [showNewDM, setShowNewDM] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => { loadConvs() }, [])
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])
  useEffect(() => {
    if (!activeConv) return
    loadMessages(activeConv.other_id)
  }, [activeConv])

  const loadConvs = async () => {
    const res = await api.get('/dm')
    setConvs(res.data || [])
  }

  const loadMessages = async (otherID: string) => {
    const res = await api.get(`/dm/${otherID}/messages`)
    setMessages(res.data || [])
  }

  const sendMessage = async () => {
    if (!input.trim() || !activeConv) return
    await api.post(`/dm/${activeConv.other_id}/send`, { content: input })
    setInput('')
    loadMessages(activeConv.other_id)
  }

  const startDM = async () => {
    if (!newDMUsername.trim()) return
    setError('')
    try {
      const res = await api.get(`/users/by-username/${newDMUsername}`)
      const otherUser = res.data
      setConvs(prev => {
        const exists = prev.find(c => c.other_id === otherUser.id)
        if (exists) { setActiveConv(exists); return prev }
        const newConv: Conversation = {
          id: otherUser.id,
          other_id: otherUser.id,
          username: otherUser.username,
          avatar_url: otherUser.avatar_url,
          updated_at: new Date().toISOString(),
        }
        setActiveConv(newConv)
        return [newConv, ...prev]
      })
      setShowNewDM(false)
      setNewDMUsername('')
    } catch {
      setError('Пользователь не найден')
    }
  }

  return (
    <div style={s.wrap}>
      <div style={s.sidebar}>
        <div style={s.sidebarHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
            style={{ background: 'transparent', border: 'none', color: '#7a7570', cursor: 'pointer', fontSize: '18px', padding: '0' }}
            onClick={() => navigate('/')}
            title="К серверам"
            >
            ←
            </button>
            <span>Личные сообщения</span>
        </div>
        <button style={s.newBtn} onClick={() => setShowNewDM(true)}>+</button>
        </div>
        <div style={s.convList}>
          {convs.map(conv => (
            <div
              key={conv.id}
              style={{ ...s.convItem, background: activeConv?.other_id === conv.other_id ? '#3a3835' : 'transparent' }}
              onClick={() => setActiveConv(conv)}
            >
              <div style={s.convAvatar}>
                {conv.avatar_url
                  ? <img src={conv.avatar_url} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                  : conv.username[0].toUpperCase()
                }
              </div>
              <span style={{ fontSize: '14px' }}>{conv.username}</span>
            </div>
          ))}
          {convs.length === 0 && (
            <div style={{ padding: '16px', color: '#5a5855', fontSize: '13px' }}>
              Нажми + чтобы начать переписку
            </div>
          )}
        </div>
        <div style={s.userBar}>
          <div style={s.userAvatar}>
            {user?.avatar_url
              ? <img src={user.avatar_url} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
              : user?.username?.[0]?.toUpperCase() ?? '?'
            }
          </div>
          <span style={{ fontSize: '14px' }}>{user?.username}</span>
          <button style={s.logoutBtn} onClick={logout}>Выйти</button>
        </div>
      </div>

      <div style={s.chat}>
        {activeConv ? (
          <>
            <div style={s.chatHeader}>
              <div style={{ ...s.convAvatar, width: '28px', height: '28px', fontSize: '12px' }}>
                {activeConv.avatar_url
                  ? <img src={activeConv.avatar_url} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                  : activeConv.username[0].toUpperCase()
                }
              </div>
              {activeConv.username}
            </div>
            <div style={s.messages}>
              {messages.map((msg, i) => {
                const isMe = msg.from_user_id === user?.id
                return (
                  <div key={msg.id || i} style={{ ...s.message, flexDirection: isMe ? 'row-reverse' : 'row' }}>
                    <div style={{ ...s.msgBubble, background: isMe ? '#d94f2b' : '#242220', borderRadius: isMe ? '16px 4px 16px 16px' : '4px 16px 16px 16px' }}>
                      <div style={s.msgText}>{msg.content}</div>
                      <div style={s.msgTime}>{new Date(msg.created_at).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                  </div>
                )
              })}
              <div ref={bottomRef} />
            </div>
            <div style={s.inputArea}>
              <input
                style={s.input}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendMessage()}
                placeholder={`Написать ${activeConv.username}...`}
              />
              <button style={s.sendBtn} onClick={sendMessage}>→</button>
            </div>
          </>
        ) : (
          <div style={s.empty}>Выбери переписку или начни новую</div>
        )}
      </div>

      {showNewDM && (
        <div style={s.modal}>
          <div style={s.modalCard}>
            <h2 style={{ marginBottom: '16px', fontSize: '20px' }}>Новое сообщение</h2>
            {error && <p style={{ color: '#f87171', fontSize: '14px', marginBottom: '12px' }}>{error}</p>}
            <input
              style={s.modalInput}
              placeholder="Никнейм пользователя"
              value={newDMUsername}
              onChange={e => setNewDMUsername(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && startDM()}
              autoFocus
            />
            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button style={s.modalBtn} onClick={startDM}>Написать</button>
              <button style={{ ...s.modalBtn, background: '#2e2c2a' }} onClick={() => { setShowNewDM(false); setError('') }}>Отмена</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const s: Record<string, React.CSSProperties> = {
  wrap: { display: 'flex', height: '100vh', background: '#1a1917', color: '#f5f2eb', overflow: 'hidden' },
  sidebar: { width: '280px', background: '#1e1c1b', display: 'flex', flexDirection: 'column', borderRight: '1px solid #2e2c2a' },
  sidebarHeader: { padding: '16px 20px', fontWeight: 700, fontSize: '15px', borderBottom: '1px solid #2e2c2a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  newBtn: { background: '#d94f2b', border: 'none', borderRadius: '6px', padding: '4px 12px', color: 'white', fontSize: '18px', cursor: 'pointer' },
  convList: { flex: 1, overflowY: 'auto', padding: '8px' },
  convItem: { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px', borderRadius: '8px', cursor: 'pointer', marginBottom: '2px' },
  convAvatar: { width: '36px', height: '36px', borderRadius: '50%', background: '#3b4cca', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 700, flexShrink: 0, overflow: 'hidden' },
  userBar: { padding: '12px 16px', borderTop: '1px solid #2e2c2a', display: 'flex', alignItems: 'center', gap: '10px' },
  userAvatar: { width: '32px', height: '32px', borderRadius: '50%', background: '#d94f2b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700, flexShrink: 0, overflow: 'hidden' },
  logoutBtn: { marginLeft: 'auto', background: 'transparent', border: 'none', color: '#7a7570', cursor: 'pointer', fontSize: '12px' },
  chat: { flex: 1, display: 'flex', flexDirection: 'column' },
  chatHeader: { padding: '16px 24px', borderBottom: '1px solid #2e2c2a', fontWeight: 600, fontSize: '15px', display: 'flex', alignItems: 'center', gap: '10px' },
  messages: { flex: 1, overflowY: 'auto', padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: '8px' },
  message: { display: 'flex', gap: '8px' },
  msgBubble: { maxWidth: '60%', padding: '10px 14px' },
  msgText: { fontSize: '14px', lineHeight: 1.5 },
  msgTime: { fontSize: '10px', color: 'rgba(255,255,255,0.4)', marginTop: '4px', textAlign: 'right' },
  inputArea: { padding: '16px 24px', borderTop: '1px solid #2e2c2a', display: 'flex', gap: '8px' },
  input: { flex: 1, background: '#2e2c2a', border: 'none', borderRadius: '8px', padding: '12px 16px', color: '#f5f2eb', fontSize: '15px', outline: 'none' },
  sendBtn: { background: '#d94f2b', border: 'none', borderRadius: '8px', padding: '12px 20px', color: 'white', fontSize: '18px', cursor: 'pointer' },
  empty: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5a5855', fontSize: '16px' },
  modal: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  modalCard: { background: '#242220', padding: '32px', borderRadius: '16px', width: '360px', border: '1px solid #2e2c2a' },
  modalInput: { width: '100%', background: '#1a1917', border: '1px solid #2e2c2a', borderRadius: '8px', padding: '12px 16px', color: '#f5f2eb', fontSize: '15px', outline: 'none' },
  modalBtn: { flex: 1, background: '#d94f2b', border: 'none', borderRadius: '8px', padding: '12px', color: 'white', fontSize: '15px', fontWeight: 700, cursor: 'pointer' },
}