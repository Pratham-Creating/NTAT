package auth

import(
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/Pratham-Creating/NTAT/handles"
	"encoding/json"
	"golang.org/x/crypto/bcrypt"
	"database/sql"
)

type NewPassword struct{
	Email string `json:"email"`
	Password string 	`json:"password"`


}

func GeneratePassword(w http.ResponseWriter, r *http.Request, q *database.Queries){


	var newpass NewPassword
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(&newpass); err!=nil{
		handles.SendError(w,"application/json", "Please Enter Valid Password")
		return
	}

	ctx := r.Context()
	hashed, err := bcrypt.GenerateFromPassword([]byte(newpass.Password), bcrypt.DefaultCost)
	if err != nil {
		handles.SendError(w,"application/json","Error hashing password")
		return
	}

	_, err = q.GeneratePassword(ctx,database.GeneratePasswordParams{
		Password : string(hashed),
		Email : sql.NullString{
			String : newpass.Email,
			Valid: newpass.Email != "",
		},
	})
	if err != nil{
		handles.SendError(w,"application/json","Error Creating User")
		return
	}

	handles.SendSuccess(w,"application/json","Password Created Successfully")
}
