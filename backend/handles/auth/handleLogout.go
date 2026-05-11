package auth

import(
	"net/http"

)


func Logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     "token",
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   false,  //have to change it to true for production. 
		SameSite: http.SameSiteLaxMode,
		MaxAge: -1,
	})
	w.Write([]byte("Logged out"))
}