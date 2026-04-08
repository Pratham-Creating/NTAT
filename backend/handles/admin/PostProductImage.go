package admin

import (
    "context"
    "encoding/json"
    "net/http"
    "path/filepath"

    "github.com/google/uuid"

    "github.com/aws/aws-sdk-go-v2/aws"
    "github.com/aws/aws-sdk-go-v2/config"
    "github.com/aws/aws-sdk-go-v2/service/s3"
)

func UploadImage(w http.ResponseWriter, r *http.Request) {

    file, header, err := r.FormFile("image")
    if err != nil {
        http.Error(w, "Invalid file", http.StatusBadRequest)
        return
    }
    defer file.Close()

    // Load AWS config
    cfg, err := config.LoadDefaultConfig(
		context.TODO(),
		config.WithRegion("ap-south-1"),
	)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	client := s3.NewFromConfig(cfg, func(o *s3.Options) {
		o.UsePathStyle = true
	})

    // Unique file name
    key := "products/" + uuid.New().String() + filepath.Ext(header.Filename)

    _, err = client.PutObject(context.TODO(), &s3.PutObjectInput{
        Bucket: aws.String("ntat-images"),
        Key:    aws.String(key),
        Body:   file,
        ContentType: aws.String(header.Header.Get("Content-Type")),
    })

    if err != nil {
        http.Error(w, err.Error(), http.StatusInternalServerError)
        return
    }

    url := "https://d24twhzql26x5p.cloudfront.net/" + key

    json.NewEncoder(w).Encode(map[string]string{
        "image_url": url,
    })
}
