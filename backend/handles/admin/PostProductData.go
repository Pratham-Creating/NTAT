package admin

import(
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"encoding/json"
	"github.com/Pratham-Creating/NTAT/handles"
	"github.com/shopspring/decimal"
	"github.com/google/uuid"
	"database/sql"

)

type ProductData struct{
	SCID			uuid.UUID		 `json:"sc_id"`
	PName 			string			 `json:"p_name"` 
	PStock			int32 			 `json:"p_stock"`
	PPrice 			decimal.Decimal	 `json:"p_price"`
	PImg    		string			 `json:"p_img"`
	PDescription 	string			 `json:"p_description"`
	PCondition		*string			 `json:"p_condition"`
}




func PostProductData(w http.ResponseWriter, r *http.Request, q *database.Queries){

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

	var condition sql.NullString

	if pdata.PCondition!= nil{
		condition = sql.NullString{
			String: *pdata.PCondition,
			Valid: true,
		}
	}else {
		condition = sql.NullString{
			Valid: false,
		}
	}

	ctx := r.Context()
	_, err2 := q.AddNewProduct(ctx,database.AddNewProductParams{
		ScID: pdata.SCID,
		PName: pdata.PName,
		PStock: int32(pdata.PStock),
		PPrice: pdata.PPrice,
		PImg: pdata.PImg,
		PDescription: pdata.PDescription,
		PCondition : condition,
	})

	if err2 != nil{
		handles.SendError(w,"application/json","Error Adding the Product")
		return
	}

	handles.SendSuccess(w,"application/json","Successfully added the product")

}

