export interface User {
  id: string
  username: string
  email: string
  avatar_url?: string
}

export interface Server {
  id: string
  name: string
  owner_id: string
  created_at: string
}

export interface Channel {
  id: string
  name: string
  type: string
}

export interface Message {
  id: string
  content: string
  created_at: string
  user_id: string
  username: string
  channel_id: string
}