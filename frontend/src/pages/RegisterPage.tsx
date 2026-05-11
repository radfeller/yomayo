import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuthStore } from '../store/auth'
import api from '../api/client'

export default function RegisterPage() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const { setAuth } = useAuthStore()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await api.post('/auth/register', { username, email, password })
      const res = await api.post('/auth/login', { email, password })
      setAuth({ id: res.data.user_id, username: res.data.username, email }, res.data.token)
      navigate('/')
    } catch {
      setError('Пользователь уже существует или ошибка сервера')
    }
  }

  return (
    <div style={styles.wrap}>
      <div style={styles.card}>
        <h1 style={styles.logo}>Йо<span style={{ color: '#d94f2b' }}>майо</span></h1>
        <p style={styles.sub}>Создай аккаунт</p>
        {error && <p style={styles.error}>{error}</p>}
        <form onSubmit={handleSubmit} style={styles.form}>
          <input style={styles.input} type="text" placeholder="Никнейм" value={username} onChange={e => setUsername(e.target.value)} required />
          <input style={styles.input} type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          <input style={styles.input} type="password" placeholder="Пароль" value={password} onChange={e => setPassword(e.target.value)} required />
          <button style={styles.btn} type="submit">Создать аккаунт</button>
        </form>
        <p style={styles.link}>
          Уже есть аккаунт? <Link to="/login" style={{ color: '#d94f2b' }}>Войти</Link>
        </p>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrap: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#1a1917' },
  card: { background: '#242220', padding: '48px 40px', borderRadius: '16px', width: '400px', border: '1px solid #2e2c2a' },
  logo: { fontFamily: 'sans-serif', fontSize: '32px', fontWeight: 900, marginBottom: '8px', textAlign: 'center' },
  sub: { color: '#7a7570', fontSize: '14px', marginBottom: '28px', textAlign: 'center' },
  error: { background: '#3d1a1a', color: '#f87171', padding: '10px', borderRadius: '8px', fontSize: '14px', marginBottom: '16px' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
  input: { background: '#1a1917', border: '1px solid #2e2c2a', borderRadius: '8px', padding: '12px 16px', color: '#f5f2eb', fontSize: '15px', outline: 'none' },
  btn: { background: '#d94f2b', color: 'white', border: 'none', borderRadius: '8px', padding: '13px', fontSize: '15px', fontWeight: 700, cursor: 'pointer', marginTop: '4px' },
  link: { color: '#7a7570', fontSize: '13px', marginTop: '20px', textAlign: 'center' },
}