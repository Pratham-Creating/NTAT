package auth
import(
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/Pratham-Creating/NTAT/handles"
	"encoding/json"
	"golang.org/x/crypto/bcrypt"
	"database/sql"
)

type LoginRequest struct{
	MobileNumber string `json:"mobile_number"`
	Password string 	`json:"password"`
}


func UserLogin(w http.ResponseWriter, r *http.Request, q *database.Queries){
	var newLogin LoginRequest
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(&newLogin); err != nil{
		handles.SendError(w, "application/json","Error while login")
		return
	}

	ctx := r.Context()

	userData,err := q.GetUserByMobile(ctx,newLogin.MobileNumber)
	if err == sql.ErrNoRows {
		handles.SendError(w,"application/json","User not found")
		return
	}
	if err != nil {
		handles.SendError(w,"application/json","Error")
		return
	}

	if userData.Password == "" {
		handles.SendError(w,"application/json","Please set password first")
		return
	}

	err = bcrypt.CompareHashAndPassword([]byte(userData.Password), []byte(newLogin.Password))
	if err!=nil{
		handles.SendError(w,"application/json","Wrong Password")
		return	
	}

	
	token, err := GenerateJWT(userData.ID.String(),userData.Role)
	if err != nil{
		handles.SendError(w, "application/json", "Error")
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     "token",
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   false,  //have to change it to true for production. 
		SameSite: http.SameSiteLaxMode,
	})

	json.NewEncoder(w).Encode(map[string]string{
		"message" : "Login Successfull",
	})

}