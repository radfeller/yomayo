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
	var avatarURL, statusText, bannerColor, profileBadge *string
	var status string

	err := db.Pool.QueryRow(context.Background(),
		`SELECT id, username, avatar_url, status, status_text, banner_color, profile_badge 
		 FROM users WHERE id = $1`,
		userID,
	).Scan(&id, &username, &avatarURL, &status, &statusText, &bannerColor, &profileBadge)

	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "пользователь не найден"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"id":            id,
		"username":      username,
		"avatar_url":    avatarURL,
		"status":        status,
		"status_text":   statusText,
		"banner_color":  bannerColor,
		"profile_badge": profileBadge,
	})
}

func GetUserByUsername(c *gin.Context) {
	username := c.Param("username")

	var id, uname string
	var avatarURL *string

	err := db.Pool.QueryRow(context.Background(),
		`SELECT id, username, avatar_url FROM users WHERE username = $1`,
		username,
	).Scan(&id, &uname, &avatarURL)

	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "пользователь не найден"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"id":         id,
		"username":   uname,
		"avatar_url": avatarURL,
	})
}
