package upload

import (
	"context"
	"net/http"

	"yomayo/internal/db"
	"yomayo/internal/storage"

	"github.com/gin-gonic/gin"
)

func UploadAvatar(c *gin.Context) {
	userID := c.GetString("user_id")

	file, header, err := c.Request.FormFile("avatar")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "файл не найден"})
		return
	}
	defer file.Close()

	if header.Size > 5*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "файл слишком большой, максимум 5MB"})
		return
	}

	contentType := header.Header.Get("Content-Type")
	allowed := map[string]bool{
		"image/jpeg": true,
		"image/png":  true,
		"image/webp": true,
		"image/gif":  true,
	}
	if !allowed[contentType] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "разрешены только изображения"})
		return
	}

	url, err := storage.UploadAvatar(userID, file, header.Size, contentType)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка загрузки"})
		return
	}

	_, err = db.Pool.Exec(context.Background(),
		`UPDATE users SET avatar_url = $1 WHERE id = $2`,
		url, userID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка обновления профиля"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"avatar_url": url})
}
