package storage

import (
	"context"
	"fmt"
	"mime/multipart"
	"os"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
)

var Client *minio.Client
var Bucket string

func Connect() error {
	endpoint := os.Getenv("MINIO_ENDPOINT")
	accessKey := os.Getenv("MINIO_ACCESS_KEY")
	secretKey := os.Getenv("MINIO_SECRET_KEY")
	Bucket = os.Getenv("MINIO_BUCKET")
	useSSL := os.Getenv("MINIO_USE_SSL") == "true"

	client, err := minio.New(endpoint, &minio.Options{
		Creds:  credentials.NewStaticV4(accessKey, secretKey, ""),
		Secure: useSSL,
	})
	if err != nil {
		return fmt.Errorf("ошибка подключения к MinIO: %w", err)
	}

	Client = client
	return nil
}

func UploadAvatar(userID string, file multipart.File, size int64, contentType string) (string, error) {
	objectName := fmt.Sprintf("avatars/%s.webp", userID)

	_, err := Client.PutObject(
		context.Background(),
		Bucket,
		objectName,
		file,
		size,
		minio.PutObjectOptions{ContentType: contentType},
	)
	if err != nil {
		return "", fmt.Errorf("ошибка загрузки файла: %w", err)
	}

	url := fmt.Sprintf("http://%s/%s/%s",
		os.Getenv("MINIO_ENDPOINT"),
		Bucket,
		objectName,
	)

	return url, nil
}
