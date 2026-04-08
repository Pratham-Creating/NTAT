package user

import(
	"encoding/json"
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/Pratham-Creating/NTAT/handles"
	"github.com/google/uuid"



)

func GetSubcategoryByCategory(w http.ResponseWriter , r *http.Request, q *database.Queries){
	ctx := r.Context();


	catIDstr := r.URL.Query().Get("category_id")
	if catIDstr == ""{
		handles.SendError(w,"application/json","Category is required")
	}

	catID, err := uuid.Parse(catIDstr)
	if err != nil {
		handles.SendError(w, "application/json", "Invalid category ID")
		return
	}


	subList , err := q.GetSubcategoryByCategory(ctx,catID)
	if err != nil{
		handles.SendError(w,"application/json","Error Getting the subcategories")
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(subList)
}