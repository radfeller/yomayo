package chat

import "sync"

type Client struct {
	ID        string
	UserID    string
	Username  string
	ChannelID string
	Send      chan []byte
	Hub       *Hub
}

type Message struct {
	ChannelID string `json:"channel_id"`
	UserID    string `json:"user_id"`
	Username  string `json:"username"`
	Content   string `json:"content"`
	CreatedAt string `json:"created_at"`
}

type Hub struct {
	mu       sync.RWMutex
	channels map[string]map[*Client]bool
}

func NewHub() *Hub {
	return &Hub{
		channels: make(map[string]map[*Client]bool),
	}
}

func (h *Hub) Register(client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.channels[client.ChannelID] == nil {
		h.channels[client.ChannelID] = make(map[*Client]bool)
	}
	h.channels[client.ChannelID][client] = true
}

func (h *Hub) Unregister(client *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if clients, ok := h.channels[client.ChannelID]; ok {
		delete(clients, client)
		close(client.Send)
	}
}

func (h *Hub) Broadcast(channelID string, message []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	for client := range h.channels[channelID] {
		select {
		case client.Send <- message:
		default:
			close(client.Send)
			delete(h.channels[channelID], client)
		}
	}
}
