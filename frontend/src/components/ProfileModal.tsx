import { useState, useRef, useEffect } from 'react'
import { useAuthStore } from '../store/auth'
import api from '../api/client'

interface Props {
  onClose: () => void
}

const STATUS_OPTIONS = [
  { value: 'online', label: 'В сети', color: '#22c55e' },
  { value: 'idle', label: 'Отошёл', color: '#f59e0b' },
  { value: 'dnd', label: 'Не беспокоить', color: '#ef4444' },
  { value: 'invisible', label: 'Невидимый', color: '#6b7280' },
]

const BANNER_COLORS = [
  '#d94f2b', '#3b4cca', '#22c55e', '#f59e0b',
  '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4',
]

export default function ProfileModal({ onClose }: Props) {
  const { user } = useAuthStore()
  const [username, setUsername] = useState(user?.username ?? '')
  const [status, setStatus] = useState((user as any)?.status ?? 'online')
  const [statusText, setStatusText] = useState((user as any)?.status_text ?? '')
  const [bannerColor, setBannerColor] = useState((user as any)?.banner_color ?? '#d94f2b')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [tab, setTab] = useState<'profile' | 'appearance'>('profile')
  const fileRef = useRef<HTMLInputElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    setTimeout(() => document.addEventListener('mousedown', handleClick), 0)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [onClose])

  const uploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const form = new FormData()
    form.append('avatar', file)
    const res = await api.post('/upload/avatar', form, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    if (user) useAuthStore.setState({ user: { ...user, avatar_url: res.data.avatar_url } })
  }

  const saveProfile = async () => {
    setSaving(true)
    try {
      await api.patch('/me', { username, status, status_text: statusText, banner_color: bannerColor })
      if (user) useAuthStore.setState({ user: { ...user, username, avatar_url: user.avatar_url } })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {}
    setSaving(false)
  }

  const currentStatus = STATUS_OPTIONS.find(s => s.value === status) ?? STATUS_OPTIONS[0]

  return (
    <div style={s.wrap} ref={modalRef}>
      <div style={{ ...s.banner, background: bannerColor }} />

      <div style={s.avatarRow}>
        <div style={s.avatarWrap} onClick={() => fileRef.current?.click()}>
          <div style={s.avatar}>
            {user?.avatar_url
              ? <img src={user.avatar_url} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
              : <span style={{ fontSize: '28px', fontWeight: 700, color: 'white' }}>{user?.username?.[0]?.toUpperCase()}</span>
            }
          </div>
          <div style={s.statusDot(currentStatus.color)} />
          <div style={s.avatarOverlay}>📷</div>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={uploadAvatar} />
        </div>
      </div>

      <div style={s.tabs}>
        <button style={{ ...s.tab, ...(tab === 'profile' ? s.tabActive : {}) }} onClick={() => setTab('profile')}>Профиль</button>
        <button style={{ ...s.tab, ...(tab === 'appearance' ? s.tabActive : {}) }} onClick={() => setTab('appearance')}>Оформление</button>
      </div>

      <div style={s.body}>
        {tab === 'profile' && (
          <>
            <div style={s.section}>
              <div style={s.label}>НИКНЕЙМ</div>
              <input style={s.input} value={username} onChange={e => setUsername(e.target.value)} maxLength={32} />
            </div>

            <div style={s.section}>
              <div style={s.label}>СТАТУС</div>
              <div style={s.statusList}>
                {STATUS_OPTIONS.map(opt => (
                  <div
                    key={opt.value}
                    style={{ ...s.statusOption, background: status === opt.value ? '#2e2c2a' : 'transparent' }}
                    onClick={() => setStatus(opt.value)}
                  >
                    <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: opt.color, flexShrink: 0 }} />
                    <span style={{ fontSize: '14px' }}>{opt.label}</span>
                    {status === opt.value && <span style={{ marginLeft: 'auto', color: '#d94f2b' }}>✓</span>}
                  </div>
                ))}
              </div>
            </div>

            <div style={s.section}>
              <div style={s.label}>О СЕБЕ</div>
              <input
                style={s.input}
                value={statusText}
                onChange={e => setStatusText(e.target.value)}
                placeholder="Что у тебя происходит?"
                maxLength={100}
              />
            </div>
          </>
        )}

        {tab === 'appearance' && (
          <>
            <div style={s.section}>
              <div style={s.label}>ЦВЕТ БАННЕРА</div>
              <div style={s.colorGrid}>
                {BANNER_COLORS.map(color => (
                  <div
                    key={color}
                    style={{
                      ...s.colorSwatch,
                      background: color,
                      boxShadow: bannerColor === color ? `0 0 0 3px white, 0 0 0 5px ${color}` : 'none',
                    }}
                    onClick={() => setBannerColor(color)}
                  />
                ))}
              </div>
            </div>

            <div style={s.section}>
              <div style={s.label}>ПРЕДПРОСМОТР</div>
              <div style={s.preview}>
                <div style={{ ...s.previewBanner, background: bannerColor }} />
                <div style={s.previewBody}>
                  <div style={s.previewAvatar}>
                    {user?.avatar_url
                      ? <img src={user.avatar_url} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                      : <span style={{ fontSize: '16px', fontWeight: 700, color: 'white' }}>{user?.username?.[0]?.toUpperCase()}</span>
                    }
                    <div style={{ ...s.statusDot(currentStatus.color), width: '10px', height: '10px', bottom: '0', right: '0' }} />
                  </div>
                  <div style={{ padding: '8px 12px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px' }}>{username}</div>
                    {statusText && <div style={{ fontSize: '12px', color: '#7a7570', marginTop: '2px' }}>{statusText}</div>}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
          <button style={s.saveBtn} onClick={saveProfile} disabled={saving}>
            {saved ? '✓ Сохранено' : saving ? '...' : 'Сохранить'}
          </button>
          <button style={s.cancelBtn} onClick={onClose}>Закрыть</button>
        </div>
      </div>
    </div>
  )
}

const s: Record<string, any> = {
  wrap: {
    position: 'fixed', bottom: '70px', left: '80px',
    width: '340px', background: '#1e1c1b',
    borderRadius: '16px', overflow: 'hidden',
    border: '1px solid #2e2c2a',
    boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
    zIndex: 200, animation: 'popIn 0.2s ease',
  },
  banner: { height: '70px', transition: 'background 0.3s' },
  avatarRow: { padding: '0 16px', marginTop: '-30px', marginBottom: '4px' },
  avatarWrap: {
    position: 'relative', width: '60px', height: '60px',
    cursor: 'pointer', display: 'inline-block',
  },
  avatar: {
    width: '60px', height: '60px', borderRadius: '50%',
    background: '#d94f2b', border: '4px solid #1e1c1b',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarOverlay: {
    position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    borderRadius: '50%', opacity: 0, transition: 'opacity 0.2s', fontSize: '16px',
  },
  statusDot: (color: string) => ({
    position: 'absolute', bottom: '2px', right: '2px',
    width: '14px', height: '14px', borderRadius: '50%',
    background: color, border: '2px solid #1e1c1b',
  }),
  tabs: { display: 'flex', padding: '0 16px', borderBottom: '1px solid #2e2c2a', marginBottom: '0' },
  tab: { background: 'transparent', border: 'none', color: '#7a7570', padding: '10px 12px', fontSize: '13px', cursor: 'pointer', fontWeight: 600, borderBottom: '2px solid transparent' },
  tabActive: { color: '#f5f2eb', borderBottom: '2px solid #d94f2b' },
  body: { padding: '12px 16px 16px' },
  section: { marginBottom: '14px' },
  label: { fontSize: '10px', fontWeight: 700, color: '#5a5855', letterSpacing: '1px', marginBottom: '6px' },
  input: { width: '100%', background: '#141312', border: '1px solid #2e2c2a', borderRadius: '8px', padding: '9px 12px', color: '#f5f2eb', fontSize: '14px', outline: 'none', boxSizing: 'border-box' },
  statusList: { display: 'flex', flexDirection: 'column', gap: '2px' },
  statusOption: { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: '8px', cursor: 'pointer' },
  colorGrid: { display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: '8px' },
  colorSwatch: { width: '28px', height: '28px', borderRadius: '50%', cursor: 'pointer', transition: 'box-shadow 0.15s' },
  preview: { background: '#141312', borderRadius: '10px', overflow: 'hidden' },
  previewBanner: { height: '40px', transition: 'background 0.3s' },
  previewBody: { display: 'flex', alignItems: 'center', padding: '0 0 8px' },
  previewAvatar: { width: '40px', height: '40px', borderRadius: '50%', background: '#d94f2b', marginLeft: '12px', marginTop: '-16px', border: '3px solid #141312', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative', flexShrink: 0 },
  saveBtn: { flex: 1, background: '#d94f2b', border: 'none', borderRadius: '8px', padding: '10px', color: 'white', fontSize: '13px', fontWeight: 700, cursor: 'pointer' },
  cancelBtn: { flex: 1, background: '#2e2c2a', border: 'none', borderRadius: '8px', padding: '10px', color: '#a09c98', fontSize: '13px', cursor: 'pointer' },
}