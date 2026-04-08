package user

import (
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/Pratham-Creating/NTAT/handles"
	"encoding/json"
	"github.com/google/uuid"
	"github.com/gorilla/mux"


)


func HandleProductByID(w http.ResponseWriter, r *http.Request, q *database.Queries){

	ctx := r.Context()
	var newIDMap map[string]string
	newIDMap = mux.Vars(r)
	newID , err := uuid.Parse(newIDMap["id"])
	if err != nil{
		handles.SendError(w,"application/json","Product Not Found")
		return
	}
	pDetailByID, err := q.GetProductById(ctx, newID )
	if err != nil{
		handles.SendError(w,"application/json","Product Detail Not Found")
		return
	}

	w.Header().Set("Content-Type","application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(pDetailByID)
}