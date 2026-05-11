package auth

import (

	"net/http"
	"encoding/json"


)


func Me(w http.ResponseWriter, r *http.Request) {

	userIDVal := r.Context().Value("user_id")
	roleVal := r.Context().Value("role")

	userID, ok1 := userIDVal.(string)
	role, ok2 := roleVal.(string)

	if !ok1 || !ok2 {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	json.NewEncoder(w).Encode(map[string]interface{}{
		"user_id": userID,
		"role": role,
	})
}