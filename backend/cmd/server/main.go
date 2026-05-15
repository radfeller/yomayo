package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"yomayo/internal/auth"
	"yomayo/internal/chat"
	"yomayo/internal/db"
	"yomayo/internal/server"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"

	"yomayo/internal/dm"
	"yomayo/internal/middleware"
	"yomayo/internal/storage"
	"yomayo/internal/upload"
	"yomayo/internal/user"
	"yomayo/internal/voice"

	"golang.org/x/time/rate"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("Файл .env не найден, используем системные переменные")
	}

	if err := db.Connect(); err != nil {
		log.Fatal(err)
	}
	log.Println("Подключение к БД успешно")

	if err := db.Migrate(); err != nil {
		log.Fatal(err)
	}

	if err := storage.Connect(); err != nil {
		log.Fatal(err)
	}
	log.Println("Подключение к MinIO успешно")

	r := gin.Default()
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:5173"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		AllowCredentials: true,
	}))

	api := r.Group("/api")
	{
		api.POST("/auth/register", middleware.RateLimit(rate.Every(time.Minute), 5), auth.Register)
		api.POST("/auth/login", middleware.RateLimit(rate.Every(time.Minute), 10), auth.Login)
		api.GET("/channels/:id/ws", chat.ServeWS)

		protected := api.Group("/")

		protected.Use(auth.Middleware())
		{
			protected.GET("/me", func(c *gin.Context) {
				userID := c.GetString("user_id")
				var id, username, status string
				var avatarURL, statusText, bannerColor, profileBadge *string
				db.Pool.QueryRow(context.Background(),
					`SELECT id, username, avatar_url, status, status_text, banner_color, profile_badge FROM users WHERE id = $1`, userID,
				).Scan(&id, &username, &avatarURL, &status, &statusText, &bannerColor, &profileBadge)
				c.JSON(http.StatusOK, gin.H{
					"user_id":       id,
					"username":      username,
					"avatar_url":    avatarURL,
					"status":        status,
					"status_text":   statusText,
					"banner_color":  bannerColor,
					"profile_badge": profileBadge,
				})
			})

			protected.POST("/servers", server.CreateServer)
			protected.GET("/servers", server.GetMyServers)
			protected.GET("/servers/:id/channels", server.GetChannels)
			protected.POST("/servers/:id/channels", server.CreateChannel)
			protected.GET("/channels/:id/messages", chat.GetMessages)
			protected.POST("/upload/avatar", upload.UploadAvatar)
			protected.POST("/servers/:id/invite", server.CreateInvite)
			protected.POST("/invite/:code/join", server.JoinByInvite)
			protected.GET("/users/:id", user.GetUser)
			protected.GET("/channels/:id/voice-token", voice.GetToken)
			protected.GET("/dm", dm.GetConversations)
			protected.GET("/dm/:id/messages", dm.GetMessages)
			protected.POST("/dm/:id/send", dm.SendMessage)
			protected.GET("/users/by-username/:username", user.GetUserByUsername)
			protected.PATCH("/me", func(c *gin.Context) {
				userID := c.GetString("user_id")
				var input struct {
					Username    string `json:"username"`
					Status      string `json:"status"`
					StatusText  string `json:"status_text"`
					BannerColor string `json:"banner_color"`
				}
				if err := c.ShouldBindJSON(&input); err != nil {
					c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
					return
				}
				_, err := db.Pool.Exec(context.Background(),
					`UPDATE users SET 
						username = COALESCE(NULLIF($1, ''), username),
						status = COALESCE(NULLIF($2, ''), status),
						status_text = COALESCE($3, status_text),
						banner_color = COALESCE(NULLIF($4, ''), banner_color)
					WHERE id = $5`,
					input.Username, input.Status, input.StatusText, input.BannerColor, userID,
				)
				if err != nil {
					c.JSON(http.StatusInternalServerError, gin.H{"error": "ошибка обновления"})
					return
				}
				c.JSON(http.StatusOK, gin.H{"ok": true})
			})
		}
	}

	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status":  "ok",
			"service": "yomayo-backend",
		})
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Сервер запущен на порту %s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatal(err)
	}
}
