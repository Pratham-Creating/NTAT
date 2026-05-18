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
	"github.com/gorilla/handlers"

)

func main() {


	//Connecting to Database
	
	godotenv.Load()
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL must be set")
	}
	dbConn, err := sql.Open("postgres", dbURL)
	if err != nil {
		log.Fatalf("Error opening database: %s", err)
	}
	if err := dbConn.Ping(); err != nil {
		log.Fatalf("Error connecting to database: %s", err)
		log.Println("Database connected successfully")

	}
	queries := database.New(dbConn)



	const port = ":8080"
	router := mux.NewRouter()




	//-------------------------------------------Handlers------------------------------------------

	router.Methods("OPTIONS").HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})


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

	router.HandleFunc("/auth/logout", func(w http.ResponseWriter, r *http.Request){
		auth.Logout(w,r)
	}).Methods("POST")



	//User Check
	router.Handle("/auth/me",
		auth.JwtMiddleware(http.HandlerFunc(auth.Me)),
	).Methods("GET")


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

	router.HandleFunc("/api/product/category/{categoryId}", func(w http.ResponseWriter, r *http.Request){
		user.HandleProductByCategory(w,r,queries)
	}).Methods("GET")
	
	router.HandleFunc("/api/product/subcategory/{subcategoryId}", func(w http.ResponseWriter, r *http.Request){
		user.HandleProductBySubcategory(w,r,queries)
	}).Methods("GET")




	


	//Enquiry Handler
	router.HandleFunc("/api/enquiry/{id}",func(w http.ResponseWriter, r *http.Request){
		user.HandleGetUserByEnquiry(w,r,queries)
	}).Methods("GET")


	router.HandleFunc("/api/enquiry", func(w http.ResponseWriter, r *http.Request){
		user.HandlePostEnquiries(w,r,queries)
	}).Methods("POST")

	router.HandleFunc("/api/sendmsg/{user_id}", func(w http.ResponseWriter, r *http.Request){
		user.SendEnquiryMessage(w,r,queries)
	}).Methods("POST")






	//ADMIN Handlers

	router.Handle("/admin/product",auth.JwtMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request){
		admin.PostProductData(w,r,queries)
	}))).Methods("POST")

	router.Handle("/admin/product/image",auth.JwtMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request){
		admin.UploadImage(w,r)
	}))).Methods("POST")

	router.Handle("/admin/product/delete/{id}",auth.JwtMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request){
		admin.DeleteData(w,r,queries)
	}))).Methods("DELETE")

	router.Handle("/admin/product/edit/{id}",auth.JwtMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request){
		admin.EditData(w,r,queries)
	}))).Methods("PUT")








	

	//Starting Server
	cors := handlers.CORS(
		handlers.AllowedOrigins([]string{"http://localhost:5173"}),
		handlers.AllowedMethods([]string{"GET","DELETE","PUT", "POST", "OPTIONS"}),
		handlers.AllowedHeaders([]string{"Content-Type"}),
		handlers.AllowCredentials(),
	)

	log.Fatal(http.ListenAndServe(":8080", cors(router)))

}