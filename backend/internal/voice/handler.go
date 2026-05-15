package voice

import (
	"context"
	"net/http"
	"os"
	"time"
	"yomayo/internal/db"

	"github.com/gin-gonic/gin"
	"github.com/livekit/protocol/auth"
)

func GetToken(c *gin.Context) {
	channelID := c.Param("id")
	userID := c.GetString("user_id")
	username := c.GetString("username")

	var avatarURL string
	db.Pool.QueryRow(context.Background(),
		`SELECT COALESCE(avatar_url, '') FROM users WHERE id = $1`, userID,
	).Scan(&avatarURL)

	at := auth.NewAccessToken(
		os.Getenv("LIVEKIT_API_KEY"),
		os.Getenv("LIVEKIT_API_SECRET"),
	)

	grant := &auth.VideoGrant{
		RoomJoin: true,
		Room:     channelID,
	}

	at.SetVideoGrant(grant).
		SetIdentity(userID).
		SetName(username).
		SetMetadata(`{"avatar_url":"` + avatarURL + `"}`).
		SetValidFor(4 * time.Hour)

	token, err := at.ToJWT()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка генерации токена"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token": token,
		"url":   os.Getenv("LIVEKIT_HOST"),
	})
}
