package user

import (
	"context"
	"net/http"

	"yomayo/internal/db"

	"github.com/gin-gonic/gin"
)

func GetUser(c *gin.Context) {
	userID := c.Param("id")

	var id, username string
	var avatarURL *string

	err := db.Pool.QueryRow(context.Background(),
		`SELECT id, username, avatar_url FROM users WHERE id = $1`,
		userID,
	).Scan(&id, &username, &avatarURL)

	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "пользователь не найден"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"id":         id,
		"username":   username,
		"avatar_url": avatarURL,
	})
}
