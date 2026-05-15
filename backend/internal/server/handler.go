package server

import (
	"context"
	"net/http"

	"yomayo/internal/db"

	"github.com/gin-gonic/gin"
)

type CreateServerInput struct {
	Name string `json:"name" binding:"required,min=2,max=100"`
}

type CreateChannelInput struct {
	Name string `json:"name" binding:"required,min=2,max=100"`
	Type string `json:"type"`
}

func CreateServer(c *gin.Context) {
	var input CreateServerInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ownerID := c.GetString("user_id")

	var serverID string
	err := db.Pool.QueryRow(context.Background(),
		`INSERT INTO servers (name, owner_id) VALUES ($1, $2) RETURNING id`,
		input.Name, ownerID,
	).Scan(&serverID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка создания сервера"})
		return
	}

	db.Pool.Exec(context.Background(),
		`INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, 'owner')`,
		serverID, ownerID,
	)

	db.Pool.Exec(context.Background(),
		`INSERT INTO channels (server_id, name, type) VALUES ($1, 'общий', 'text')`,
		serverID,
	)

	c.JSON(http.StatusCreated, gin.H{
		"id":       serverID,
		"name":     input.Name,
		"owner_id": ownerID,
	})
}

func GetMyServers(c *gin.Context) {
	userID := c.GetString("user_id")

	rows, err := db.Pool.Query(context.Background(),
		`SELECT s.id, s.name, s.owner_id, s.created_at
		 FROM servers s
		 JOIN server_members sm ON s.id = sm.server_id
		 WHERE sm.user_id = $1
		 ORDER BY s.created_at ASC`,
		userID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка получения серверов"})
		return
	}
	defer rows.Close()

	type Server struct {
		ID        string `json:"id"`
		Name      string `json:"name"`
		OwnerID   string `json:"owner_id"`
		CreatedAt string `json:"created_at"`
	}

	servers := []Server{}
	for rows.Next() {
		var s Server
		rows.Scan(&s.ID, &s.Name, &s.OwnerID, &s.CreatedAt)
		servers = append(servers, s)
	}

	c.JSON(http.StatusOK, servers)
}

func GetChannels(c *gin.Context) {
	serverID := c.Param("id")

	rows, err := db.Pool.Query(context.Background(),
		`SELECT id, name, type FROM channels WHERE server_id = $1 ORDER BY created_at ASC`,
		serverID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка получения каналов"})
		return
	}
	defer rows.Close()

	type Channel struct {
		ID   string `json:"id"`
		Name string `json:"name"`
		Type string `json:"type"`
	}

	channels := []Channel{}
	for rows.Next() {
		var ch Channel
		rows.Scan(&ch.ID, &ch.Name, &ch.Type)
		channels = append(channels, ch)
	}

	c.JSON(http.StatusOK, channels)
}

func CreateChannel(c *gin.Context) {
	serverID := c.Param("id")

	var input CreateChannelInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	channelType := "text"
	if input.Type == "voice" {
		channelType = "voice"
	}

	var channelID string
	err := db.Pool.QueryRow(context.Background(),
		`INSERT INTO channels (server_id, name, type) VALUES ($1, $2, $3) RETURNING id`,
		serverID, input.Name, channelType,
	).Scan(&channelID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка создания канала"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"id":        channelID,
		"server_id": serverID,
		"name":      input.Name,
		"type":      channelType,
	})
}
