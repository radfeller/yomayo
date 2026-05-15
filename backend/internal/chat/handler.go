package chat

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"

	"yomayo/internal/db"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

var GlobalHub = NewHub()

func ServeWS(c *gin.Context) {
	channelID := c.Param("id")

	userID := c.GetString("user_id")
	username := c.GetString("username")

	if userID == "" {
		token := c.Query("token")
		if token == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "токен не передан"})
			return
		}

		parsed, err := jwt.Parse(token, func(t *jwt.Token) (interface{}, error) {
			return []byte(os.Getenv("JWT_SECRET")), nil
		})
		if err != nil || !parsed.Valid {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "невалидный токен"})
			return
		}

		claims := parsed.Claims.(jwt.MapClaims)
		userID = claims["user_id"].(string)
		username = claims["username"].(string)
	}

	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Println("Ошибка WebSocket:", err)
		return
	}

	client := &Client{
		UserID:    userID,
		Username:  username,
		ChannelID: channelID,
		Send:      make(chan []byte, 256),
		Hub:       GlobalHub,
	}

	GlobalHub.Register(client)
	go writePump(client, conn)
	readPump(client, conn)
}

func readPump(client *Client, conn *websocket.Conn) {
	defer func() {
		GlobalHub.Unregister(client)
		conn.Close()
	}()

	for {
		_, msgBytes, err := conn.ReadMessage()
		if err != nil {
			break
		}

		var incoming struct {
			Content string `json:"content"`
		}
		if err := json.Unmarshal(msgBytes, &incoming); err != nil || incoming.Content == "" {
			continue
		}
		if len(incoming.Content) > 2000 {
			continue
		}

		now := time.Now()

		var msgID string
		err = db.Pool.QueryRow(context.Background(),
			`INSERT INTO messages (channel_id, user_id, content)
			 VALUES ($1, $2, $3) RETURNING id`,
			client.ChannelID, client.UserID, incoming.Content,
		).Scan(&msgID)

		if err != nil {
			log.Println("Ошибка сохранения сообщения:", err)
			continue
		}

		msg := Message{
			ChannelID: client.ChannelID,
			UserID:    client.UserID,
			Username:  client.Username,
			Content:   incoming.Content,
			CreatedAt: now.Format(time.RFC3339),
		}

		data, _ := json.Marshal(msg)
		GlobalHub.Broadcast(client.ChannelID, data)
	}
}

func writePump(client *Client, conn *websocket.Conn) {
	defer conn.Close()

	for msg := range client.Send {
		if err := conn.WriteMessage(websocket.TextMessage, msg); err != nil {
			break
		}
	}

}

func GetMessages(c *gin.Context) {
	channelID := c.Param("id")

	rows, err := db.Pool.Query(context.Background(),
		`SELECT m.id, m.content, m.created_at, u.id, u.username
		 FROM messages m
		 JOIN users u ON m.user_id = u.id
		 WHERE m.channel_id = $1
		 ORDER BY m.created_at ASC
		 LIMIT 50`,
		channelID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка получения сообщений"})
		return
	}
	defer rows.Close()

	type MessageResponse struct {
		ID        string `json:"id"`
		Content   string `json:"content"`
		CreatedAt string `json:"created_at"`
		UserID    string `json:"user_id"`
		Username  string `json:"username"`
	}

	messages := []MessageResponse{}
	for rows.Next() {
		var m MessageResponse
		rows.Scan(&m.ID, &m.Content, &m.CreatedAt, &m.UserID, &m.Username)
		messages = append(messages, m)
	}

	c.JSON(http.StatusOK, messages)
}
