package user 


import(
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"encoding/json"
	"github.com/Pratham-Creating/NTAT/handles"
	"github.com/google/uuid"
)


type EnquiryData struct{
	ID    uuid.UUID			`json:"id"`
	PID   uuid.UUID			`json:"p_id"`
	Quant int32				`json:"quant"`
}

func HandlePostEnquiries(w http.ResponseWriter, r *http.Request, q *database.Queries){
	var edata EnquiryData
	decoder:= json.NewDecoder(r.Body)
	if err:= decoder.Decode(&edata); err != nil{
		handles.SendError(w, "application/json","Data incorrect")
		return
	}

	ctx := r.Context()
	
	_,err2:= q.PostEnquiry(ctx,database.PostEnquiryParams{
		ID : edata.ID,
		PID : edata.PID,
		Quant: int32(edata.Quant),
	})

	if err2!= nil{
		handles.SendError(w,"application/json","Error Sending Request")
		return
	}

	handles.SendSuccess(w,"application/json","Enquiry Added")

}
