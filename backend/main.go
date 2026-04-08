package main

import (
	"database/sql"
	"log"
	"net/http"
	"os"
	"github.com/gorilla/mux"
	"github.com/Pratham-Creating/NTAT/handles/user"
	"github.com/joho/godotenv"
	_ "github.com/lib/pq"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/Pratham-Creating/NTAT/handles/admin"
	"github.com/Pratham-Creating/NTAT/handles/auth"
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
	router := mux.NewRouter()




	//-------------------------------------------Handlers------------------------------------------




	//OTP HANDLERS

	//Request OTP
	router.HandleFunc("/auth/request_otp", func(w http.ResponseWriter, r *http.Request) {
		auth.RequestOTP(w, r, queries)
	}).Methods("POST")


	//Validate OTP & Register User
	router.HandleFunc("/auth/check_otp", func(w http.ResponseWriter, r *http.Request){
		auth.UserReg(w,r,queries)
	}).Methods("POST")
	
	router.HandleFunc("/auth/generate_password", func(w http.ResponseWriter, r *http.Request){
		auth.GeneratePassword(w,r,queries)
	}).Methods("POST")

	router.HandleFunc("/auth/login",func(w http.ResponseWriter, r *http.Request){
		auth.UserLogin(w,r,queries)
	}).Methods("POST")






	//User Profile
	router.Handle("/api/profile",auth.JwtMiddleware(http.HandlerFunc(user.ProfileHandler)))






	//Category Handler


	//GetCategory List
	router.HandleFunc("/api/category", func(w http.ResponseWriter, r *http.Request){	
		user.GetCategory(w,r,queries)
	}).Methods("GET")

	//Get subcategory By using category name
	router.HandleFunc("/api/subcategory",func(w http.ResponseWriter, r *http.Request){
		user.GetSubcategoryByCategory(w,r,queries)
	}).Methods("GET")












	//Product Handlers

	//GET the list of all the products
	router.HandleFunc("/api/product",func(w http.ResponseWriter, r *http.Request){
		user.GetProductList(w,r,queries)
	}).Methods("GET")

	//GET the data by product ID
	router.HandleFunc("/api/product/id/{id}", func(w http.ResponseWriter, r *http.Request){
		user.HandleProductByID(w,r,queries)
	}).Methods("GET")

	router.HandleFunc("/api/product/category/{categoryName}", func(w http.ResponseWriter, r *http.Request){
		user.HandleProductByCategoryName(w,r,queries)
	}).Methods("GET")
	










	//ADMIN Handlers

	router.Handle("/admin/product",auth.JwtMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request){
		admin.PostProductData(w,r,queries)
	}))).Methods("POST")

	router.HandleFunc("/admin/product/image",func(w http.ResponseWriter, r *http.Request){
		admin.UploadImage(w,r)
	}).Methods("POST")














	

	//Starting Server
	srv := &http.Server{
		Addr:    port,
		Handler: router,
	}

	router.Use(mux.CORSMethodMiddleware(router))
	if err := srv.ListenAndServe(); err != nil {
		log.Fatal(err)
	}
}
