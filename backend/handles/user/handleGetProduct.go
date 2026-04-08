package user

import (
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/Pratham-Creating/NTAT/handles"
	"encoding/json"
	
)


func GetProductList(w http.ResponseWriter, r *http.Request, q *database.Queries){
	ctx := r.Context()
	pDetail, err := q.GetAllProduct(ctx)
	if err != nil{
		handles.SendError(w,"application/json","Error Getting the products")
		return
	}

	w.Header().Set("Content-Type","application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(pDetail)

}