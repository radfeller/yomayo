import { useEffect, useState } from 'react'
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useParticipants,
} from '@livekit/components-react'
import '@livekit/components-styles'
import api from '../api/client'

interface Props {
  channelId: string
  channelName: string
  onLeave: () => void
}

export default function VoiceRoom({ channelId, channelName, onLeave }: Props) {
  const [token, setToken] = useState('')
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api.get(`/channels/${channelId}/voice-token`).then(res => {
      if (!cancelled) {
        setToken(res.data.token)
        setUrl(res.data.url)
        setLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [channelId])

  if (loading) return (
    <div style={s.loading}>
      <div style={s.spinner} />
      Подключаемся...
    </div>
  )

  return (
    <div style={s.wrap}>
      <div style={s.header}>
        <span>🔊 {channelName}</span>
        <button style={s.leaveBtn} onClick={onLeave}>Отключиться</button>
      </div>
      <LiveKitRoom
        token={token}
        serverUrl={url}
        connect={true}
        audio={true}
        video={false}
        onDisconnected={onLeave}
      >
        <RoomAudioRenderer />
        <ParticipantsList />
      </LiveKitRoom>
    </div>
  )
}

function ParticipantsList() {
  const participants = useParticipants()

  return (
    <div style={s.participants}>
      <div style={s.participantsTitle}>В канале — {participants.length}</div>
      {participants.map(p => {
        const meta = p.metadata ? (() => { try { return JSON.parse(p.metadata) } catch { return {} } })() : {}
        const speaking = p.isSpeaking
        return (
          <div key={p.identity} style={{
            ...s.participant,
            boxShadow: speaking ? '0 0 0 2px #22c55e' : 'none',
            transition: 'box-shadow 0.2s',
          }}>
            <div style={{ ...s.participantAvatar, overflow: 'hidden' }}>
              {meta.avatar_url
                ? <img src={meta.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : p.name?.[0]?.toUpperCase() ?? '?'
              }
            </div>
            <span style={s.participantName}>{p.name ?? p.identity}</span>
            <span style={{ fontSize: '16px' }}>
              {p.isMicrophoneEnabled ? '🎤' : '🔇'}
            </span>
            {speaking && <span style={{ fontSize: '12px', color: '#22c55e' }}>говорит</span>}
          </div>
        )
      })}
    </div>
  )
}

const s: Record<string, React.CSSProperties> = {
  wrap: { display: 'flex', flexDirection: 'column', height: '100%', background: '#1a1917' },
  header: { padding: '16px 24px', borderBottom: '1px solid #2e2c2a', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 600, fontSize: '15px' },
  leaveBtn: { background: '#e74c3c', border: 'none', borderRadius: '8px', padding: '8px 20px', color: 'white', fontSize: '13px', fontWeight: 700, cursor: 'pointer' },
  loading: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', color: '#7a7570', fontSize: '15px' },
  spinner: { width: '32px', height: '32px', borderRadius: '50%', border: '3px solid #2e2c2a', borderTopColor: '#d94f2b', animation: 'spin 0.8s linear infinite' },
  participants: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '8px' },
  participantsTitle: { fontSize: '12px', color: '#5a5855', fontWeight: 700, letterSpacing: '0.5px', marginBottom: '8px', textTransform: 'uppercase' },
  participant: { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', background: '#242220', borderRadius: '10px' },
  participantAvatar: { width: '36px', height: '36px', borderRadius: '50%', background: '#3b4cca', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 700, flexShrink: 0 },
  participantName: { flex: 1, fontSize: '14px', fontWeight: 500 },
}