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
	PStock			int 			 `json:"p_stock"`
	PPrice 			decimal.Decimal	 `json:"p_price"`
	PImg    		string			 `json:"p_img"`
	PDescription 	string			 `json:"p_description"`
}




func PostProductData(w http.ResponseWriter, r *http.Request, q *database.Queries){

	role := r.Context().Value("role").(string)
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
	_, err2 := q.AddNewProduct(ctx,database.AddNewProductParams{
		ScID: pdata.SCID,
		PName: pdata.PName,
		PStock: sql.NullInt32{
        	Int32: int32(pdata.PStock),
        	Valid: true,
    	},
		PPrice: pdata.PPrice,
		PImg: pdata.PImg,
		PDescription: pdata.PDescription,
	})

	if err2 != nil{
		handles.SendError(w,"application/json","Error Adding the Product")
		return
	}

	handles.SendSuccess(w,"application/json","Successfully added the product")

}

