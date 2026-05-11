package user

import(
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/gorilla/mux"
	"github.com/Pratham-Creating/NTAT/handles"
	"encoding/json"
	"github.com/google/uuid"


)

func HandleProductBySubcategory(w http.ResponseWriter, r *http.Request, q *database.Queries){
	ctx := r.Context()
	
	var newMap map[string]string
	newMap = mux.Vars(r)


	subcategoryId,err := uuid.Parse(newMap["subcategoryId"])
	if err!= nil{
		handles.SendError(w,"application/json","Error Getting Products")
		return
	}




	pList , err := q.GetProductBySubCategory(ctx, subcategoryId)
	if err != nil {
		handles.SendError(w, "application/json", "Product Not found")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(pList)

}