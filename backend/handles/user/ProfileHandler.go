package user

import(
	"net/http"
)


func ProfileHandler(w http.ResponseWriter, r *http.Request) {
	userID := r.Context().Value("user_id").(string)

	w.Write([]byte("User ID: " + userID))
}