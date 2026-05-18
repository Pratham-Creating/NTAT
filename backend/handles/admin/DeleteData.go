package admin

import (
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/Pratham-Creating/NTAT/handles"
	"github.com/google/uuid"
	"github.com/gorilla/mux"
)


func DeleteData(w http.ResponseWriter, r *http.Request, q *database.Queries){
	roleVal := r.Context().Value("role")
	role, ok := roleVal.(string)
	if !ok {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if role != "admin"{
		http.Error(w,"Forbidden",http.StatusForbidden)
		return
	}

	ctx := r.Context()
	var newIDMap map[string]string
	newIDMap = mux.Vars(r)
	newID , err := uuid.Parse(newIDMap["id"])
	if err != nil{
		handles.SendError(w,"application/json","Product Not Found")
		return
	}
	_, err2 := q.DeleteProuduct(ctx, newID )
	if err2 != nil{
		handles.SendError(w,"application/json","Product Detail Not Found")
		return
	}


	handles.SendSuccess(w,"application/json","Product Deleted")
	
}