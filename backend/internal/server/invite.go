package server

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"net/http"

	"yomayo/internal/db"

	"github.com/gin-gonic/gin"
)

func generateCode() (string, error) {
	b := make([]byte, 6)
	_, err := rand.Read(b)
	if err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func CreateInvite(c *gin.Context) {
	serverID := c.Param("id")
	userID := c.GetString("user_id")

	var ownerID string
	err := db.Pool.QueryRow(context.Background(),
		`SELECT owner_id FROM servers WHERE id = $1`,
		serverID,
	).Scan(&ownerID)

	if err != nil || ownerID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "нет прав"})
		return
	}

	code, err := generateCode()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка генерации кода"})
		return
	}

	_, err = db.Pool.Exec(context.Background(),
		`INSERT INTO invites (server_id, code, created_by)
		 VALUES ($1, $2, $3)
		 ON CONFLICT (code) DO NOTHING`,
		serverID, code, userID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка создания инвайта"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"code": code,
		"url":  "http://localhost:5173/invite/" + code,
	})
}

func JoinByInvite(c *gin.Context) {
	code := c.Param("code")
	userID := c.GetString("user_id")

	var serverID string
	err := db.Pool.QueryRow(context.Background(),
		`SELECT server_id FROM invites WHERE code = $1`,
		code,
	).Scan(&serverID)

	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "инвайт не найден"})
		return
	}

	_, err = db.Pool.Exec(context.Background(),
		`INSERT INTO server_members (server_id, user_id, role)
		 VALUES ($1, $2, 'member')
		 ON CONFLICT (server_id, user_id) DO NOTHING`,
		serverID, userID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка вступления"})
		return
	}

	var serverName string
	db.Pool.QueryRow(context.Background(),
		`SELECT name FROM servers WHERE id = $1`, serverID,
	).Scan(&serverName)

	c.JSON(http.StatusOK, gin.H{
		"server_id":   serverID,
		"server_name": serverName,
	})
}
