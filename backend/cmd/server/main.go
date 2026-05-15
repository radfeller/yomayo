package main

import (
	"context"
	"log"
	"net/http"
	"os"

	"yomayo/internal/auth"
	"yomayo/internal/chat"
	"yomayo/internal/db"
	"yomayo/internal/server"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"

	"yomayo/internal/storage"
	"yomayo/internal/upload"
	"yomayo/internal/user"
	"yomayo/internal/voice"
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
		api.POST("/auth/register", auth.Register)
		api.POST("/auth/login", auth.Login)
		api.GET("/channels/:id/ws", chat.ServeWS)

		protected := api.Group("/")

		protected.Use(auth.Middleware())
		{
			protected.GET("/me", func(c *gin.Context) {
				userID := c.GetString("user_id")
				var id, username string
				var avatarURL *string
				db.Pool.QueryRow(context.Background(),
					`SELECT id, username, avatar_url FROM users WHERE id = $1`, userID,
				).Scan(&id, &username, &avatarURL)
				c.JSON(http.StatusOK, gin.H{
					"user_id":    id,
					"username":   username,
					"avatar_url": avatarURL,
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
