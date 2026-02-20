package handles

import(
	"net/http"
	"encoding/json"
	"github.com/google/uuid"
	"time"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"database/sql"
)

type UserData struct{
	Name string			 `json:"name"`
	Mobile_Number int64	 `json:"mobile_number"`
	Email string		 `json:"email"`
	Address string		 `json:"address"`
}

//Taking the data from the response and sending a success message if request handled successfully.
func UserReg(w http.ResponseWriter, r *http.Request ,q *database.Queries){

	type errorAdding struct {
		Err string 		`json:"error"`
	}

	type successAdding struct{
		Msg string 		`json:"message"`
	}

	//Decoding the data coming in as request
	var newUser UserData                     
	decoder:= json.NewDecoder(r.Body)
	if err:= decoder.Decode(&newUser); err != nil{
		w.Header().Set("Content-Type","application/json")
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(errorAdding{
			Err : "Error While Making A Account - Please Check The Data Entered",
		})
		return
	}



	//Creating User In database
	ctx := r.Context()

	user, err := q.CreateUser(ctx, database.CreateUserParams{
		ID:           uuid.New(),
		Name:         newUser.Name,
		CreatedAt: 	  time.Now(),
		MobileNumber: newUser.Mobile_Number,
		Email: 		  sql.NullString{
			String : newUser.Email,
			Valid : true,
		},
		Address: 	  newUser.Address,
	})

	if err != nil {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(errorAdding{
			Err: "Error storing user in database",
		})
		return
	}


	//Encoding a success message for the request to the response back.
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(user)

}