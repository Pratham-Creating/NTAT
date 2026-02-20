package main

import (
	"database/sql"
	"log"
	"net/http"
	"os"

	"github.com/Pratham-Creating/NTAT/handles"
	"github.com/joho/godotenv"
	_ "github.com/lib/pq"
	"github.com/Pratham-Creating/NTAT/internal/database"
)

func main() {


	//Connecting to Database

	godotenv.Load()
	dbURL := os.Getenv("DB_URL")
	if dbURL == "" {
		log.Fatal("DB_URL must be set")
	}
	dbConn, err := sql.Open("postgres", dbURL)
	if err != nil {
		log.Fatalf("Error opening database: %s", err)
	}
	if err := dbConn.Ping(); err != nil {
		log.Fatalf("Error connecting to database: %s", err)
	}
	queries := database.New(dbConn)



	const port = ":8080"
	mux := http.NewServeMux()




	//-------------------------------------------Handlers------------------------------------------


	//Request OTP
	mux.HandleFunc("POST /api/request_otp", func(w http.ResponseWriter, r *http.Request) {
		handles.RequestOTP(w, r, queries)
	})
	//Validate OTP & Register User
	mux.HandleFunc("POST /api/check_otp", func(w http.ResponseWriter, r *http.Request){
		handles.UserReg(w,r,queries)
	})


	//Starting Server
	srv := &http.Server{
		Addr:    port,
		Handler: mux,
	}

	if err := srv.ListenAndServe(); err != nil {
		log.Fatal(err)
	}
}
