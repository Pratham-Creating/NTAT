package user

import(
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/Pratham-Creating/NTAT/handles"
	"encoding/json"


)

func GetCategory(w http.ResponseWriter, r *http.Request, q *database.Queries){

	ctx := r.Context();
	cat, err := q.GetCategory(ctx);
	if err != nil{
		handles.SendError(w,"application/json","Error getting categories")
		return
	}

	w.Header().Set("Content-Type","application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(cat)
	
}