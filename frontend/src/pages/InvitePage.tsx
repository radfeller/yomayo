import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/auth'
import api from '../api/client'

export default function InvitePage() {
  const { code } = useParams()
  const { token } = useAuthStore()
  const navigate = useNavigate()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [serverName, setServerName] = useState('')

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    join()
  }, [])

  const join = async () => {
    try {
      const res = await api.post(`/invite/${code}/join`)
      setServerName(res.data.server_name)
      setStatus('success')
      setTimeout(() => navigate('/'), 2000)
    } catch {
      setStatus('error')
    }
  }

  return (
    <div style={s.wrap}>
      <div style={s.card}>
        <h1 style={s.logo}>Йо<span style={{ color: '#d94f2b' }}>майо</span></h1>
        {status === 'loading' && <p style={s.text}>Вступаем в сервер...</p>}
        {status === 'success' && (
          <>
            <p style={{ ...s.text, color: '#22c55e' }}>✓ Ты вступил в {serverName}</p>
            <p style={s.sub}>Перенаправляем...</p>
          </>
        )}
        {status === 'error' && (
          <p style={{ ...s.text, color: '#f87171' }}>Инвайт недействителен или устарел</p>
        )}
      </div>
    </div>
  )
}

const s: Record<string, React.CSSProperties> = {
  wrap: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#1a1917' },
  card: { background: '#242220', padding: '48px 40px', borderRadius: '16px', width: '400px', border: '1px solid #2e2c2a', textAlign: 'center' },
  logo: { fontFamily: 'sans-serif', fontSize: '32px', fontWeight: 900, marginBottom: '24px' },
  text: { fontSize: '18px', color: '#f5f2eb', marginBottom: '8px' },
  sub: { fontSize: '14px', color: '#7a7570' },
}