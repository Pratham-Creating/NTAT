package user

import(

	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/Pratham-Creating/NTAT/handles"
	"encoding/json"
	"github.com/google/uuid"
	"github.com/gorilla/mux"



)


func HandleGetUserByEnquiry(w http.ResponseWriter, r *http.Request,q *database.Queries){
	ctx := r.Context()
	var newEnquiryMap map[string]string
	newEnquiryMap = mux.Vars(r)
	newEnquiry , err := uuid.Parse(newEnquiryMap["id"])
	if err != nil{
		handles.SendError(w,"application/json","Product Not Found")
		return
	}
	eDetailByID, err := q.GetEnquiryUserData(ctx, newEnquiry )
	if err != nil{
		handles.SendError(w,"application/json","Product Detail Not Found")
		return
	}

	w.Header().Set("Content-Type","application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(eDetailByID)
}