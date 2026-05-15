package dm

import (
	"context"
	"net/http"

	"yomayo/internal/db"

	"github.com/gin-gonic/gin"
)

func GetConversations(c *gin.Context) {
	userID := c.GetString("user_id")

	rows, err := db.Pool.Query(context.Background(),
		`SELECT 
			dc.id,
			CASE WHEN dc.user1_id = $1 THEN dc.user2_id ELSE dc.user1_id END as other_id,
			u.username,
			u.avatar_url,
			dc.updated_at
		FROM dm_conversations dc
		JOIN users u ON u.id = CASE WHEN dc.user1_id = $1 THEN dc.user2_id ELSE dc.user1_id END
		WHERE dc.user1_id = $1 OR dc.user2_id = $1
		ORDER BY dc.updated_at DESC`,
		userID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка"})
		return
	}
	defer rows.Close()

	type Conv struct {
		ID        string  `json:"id"`
		OtherID   string  `json:"other_id"`
		Username  string  `json:"username"`
		AvatarURL *string `json:"avatar_url"`
		UpdatedAt string  `json:"updated_at"`
	}

	convs := []Conv{}
	for rows.Next() {
		var conv Conv
		rows.Scan(&conv.ID, &conv.OtherID, &conv.Username, &conv.AvatarURL, &conv.UpdatedAt)
		convs = append(convs, conv)
	}
	c.JSON(http.StatusOK, convs)
}

func GetMessages(c *gin.Context) {
	userID := c.GetString("user_id")
	otherID := c.Param("id")

	rows, err := db.Pool.Query(context.Background(),
		`SELECT id, from_user_id, content, created_at
		 FROM direct_messages
		 WHERE (from_user_id = $1 AND to_user_id = $2)
		    OR (from_user_id = $2 AND to_user_id = $1)
		 ORDER BY created_at ASC
		 LIMIT 50`,
		userID, otherID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка"})
		return
	}
	defer rows.Close()

	type Msg struct {
		ID         string `json:"id"`
		FromUserID string `json:"from_user_id"`
		Content    string `json:"content"`
		CreatedAt  string `json:"created_at"`
	}

	msgs := []Msg{}
	for rows.Next() {
		var m Msg
		rows.Scan(&m.ID, &m.FromUserID, &m.Content, &m.CreatedAt)
		msgs = append(msgs, m)
	}
	c.JSON(http.StatusOK, msgs)
}

func SendMessage(c *gin.Context) {
	userID := c.GetString("user_id")
	otherID := c.Param("id")

	var input struct {
		Content string `json:"content" binding:"required"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var msgID string
	err := db.Pool.QueryRow(context.Background(),
		`INSERT INTO direct_messages (from_user_id, to_user_id, content)
		 VALUES ($1, $2, $3) RETURNING id`,
		userID, otherID, input.Content,
	).Scan(&msgID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка отправки"})
		return
	}

	db.Pool.Exec(context.Background(),
		`INSERT INTO dm_conversations (user1_id, user2_id, updated_at)
		 VALUES (LEAST($1::uuid, $2::uuid), GREATEST($1::uuid, $2::uuid), NOW())
		 ON CONFLICT (user1_id, user2_id) DO UPDATE SET updated_at = NOW()`,
		userID, otherID,
	)

	c.JSON(http.StatusCreated, gin.H{"id": msgID})
}
