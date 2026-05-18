package admin


import(
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"encoding/json"
	"github.com/Pratham-Creating/NTAT/handles"
	"github.com/google/uuid"
	"github.com/gorilla/mux"
	"database/sql"

)

func EditData(w http.ResponseWriter, r *http.Request, q *database.Queries){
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

	var pdata ProductData
	decoder:= json.NewDecoder(r.Body)
	if err:= decoder.Decode(&pdata); err!= nil{
		handles.SendError(w,"application/json","Please Enter Data Correctly")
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

	var condition sql.NullString

	if pdata.PCondition != nil {
		condition = sql.NullString{
			String: *pdata.PCondition,
			Valid: true,
		}
	} else {
		condition = sql.NullString{
			Valid: false,
		}
	}


	_, err2:= q.EditProduct(ctx, database.EditProductParams{
		PID: newID,
		ScID: pdata.SCID,
		PName: pdata.PName,
		PStock: int32(pdata.PStock),
		PPrice: pdata.PPrice,
		PImg: pdata.PImg,
		PDescription: pdata.PDescription,
		PCondition: condition,
	})

	if err2 != nil{
		handles.SendError(w,"application/json","Error Adding the Product")
		return
	}

	handles.SendSuccess(w,"application/json","Product Updated")



}