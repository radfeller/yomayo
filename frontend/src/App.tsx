import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './store/auth'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ChatPage from './pages/ChatPage'
import InvitePage from './pages/InvitePage'
import api from './api/client'
import DMPage from './pages/DMPage'

function App() {
  const { token, setAuth, logout } = useAuthStore()

  useEffect(() => {
    if (!token) return
    api.get('/me').then(res => {
      setAuth({
        id: res.data.user_id,
        username: res.data.username,
        email: '',
        avatar_url: res.data.avatar_url ?? undefined,
      }, token)
    }).catch(() => {
      logout()
    })
  }, [])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={!token ? <LoginPage /> : <Navigate to="/" />} />
        <Route path="/register" element={!token ? <RegisterPage /> : <Navigate to="/" />} />
        <Route path="/invite/:code" element={<InvitePage />} />
        <Route path="/" element={token ? <ChatPage /> : <Navigate to="/login" />} />
        <Route path="/dm" element={token ? <DMPage /> : <Navigate to="/login" />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App