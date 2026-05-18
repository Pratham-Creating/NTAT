package user

import(
	"net/http"
	"encoding/json"
	"github.com/Pratham-Creating/NTAT/handles"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/google/uuid"
	"github.com/gorilla/mux"
	"bytes"
	"os"

)


func SendEnquiryMessage(w http.ResponseWriter, r *http.Request, q *database.Queries) {

	ctx := r.Context()

	userID := mux.Vars(r)["user_id"]

	// Fetch enquiry details
	data, err := q.GetEnquiryUserData(ctx, uuid.MustParse(userID))
	if err != nil {
		handles.SendError(w, "application/json", "Error fetching enquiry data")
		return
	}

	// ---------------- Admin MESSAGE ----------------

	userBody := map[string]interface{}{
		"integrated_number": "919355499970",
		"content_type": "template",
		"payload": map[string]interface{}{
			"messaging_product": "whatsapp",
			"type": "template",
			"template": map[string]interface{}{
				"name": "enquiry_admin",
				"language": map[string]string{
					"code":   "en",
					"policy": "deterministic",
				},
				"namespace": "d257e643_9a41_4fbc_9a73_8db187936a81",
				"to_and_components": []map[string]interface{}{
					{
						"to": []string{
							"919311099970",
						},
						"components": map[string]interface{}{
							"body_customer_name": map[string]string{
								"type":           "text",
								"value":          data.Name,
								"parameter_name": "customer_name",
							},
							"body_product_name": map[string]string{
								"type":           "text",
								"value":          data.PName,
								"parameter_name": "product_name",
							},
							"body_customer_number": map[string]string{
								"type": 			"text",
								"value": 			data.MobileNumber,
								"parameter_name": 	"customer_number",
							},
						},
					},
				},
			},
		},
	}

	jsonData, _ := json.Marshal(userBody)

	req, _ := http.NewRequest(
		"POST",
		"https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/",
		bytes.NewBuffer(jsonData),
	)

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("authkey",  os.Getenv("msg_auth"))

	client := &http.Client{}

	resp, err := client.Do(req)
	if err != nil {
		handles.SendError(w, "application/json", "Failed sending WhatsApp")
		return
	}
	defer resp.Body.Close()





	// ---------------- User MESSAGE ----------------

	adminBody := map[string]interface{}{
		"integrated_number": "919355499970",
		"content_type": "template",
		"payload": map[string]interface{}{
			"messaging_product": "whatsapp",
			"type": "template",
			"template": map[string]interface{}{
				"name": "enquiry_user",
				"language": map[string]string{
					"code":   "en",
					"policy": "deterministic",
				},
				"namespace": "d257e643_9a41_4fbc_9a73_8db187936a81",
				"to_and_components": []map[string]interface{}{
					{
						"to": []string{
							"91" + data.MobileNumber,
						},
						"components": map[string]interface{}{
							"body_customer_name": map[string]string{
								"type":           "text",
								"value":          data.Name,
								"parameter_name": "customer_name",
							},
							"body_product_name": map[string]string{
								"type":           "text",
								"value":          data.PName,
								"parameter_name": "product_name",
							},
						},
					},
				},
			},
		},
	}

	adminJson, _ := json.Marshal(adminBody)

	adminReq, _ := http.NewRequest(
		"POST",
		"https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/",
		bytes.NewBuffer(adminJson),
	)

	adminReq.Header.Set("Content-Type", "application/json")
	adminReq.Header.Set("authkey",  os.Getenv("msg_auth"))

	adminResp, err := client.Do(adminReq)
	if err != nil {
		handles.SendError(w, "application/json", "Failed sending admin WhatsApp")
		return
	}
	defer adminResp.Body.Close()

	handles.SendSuccess(w, "application/json", "Enquiry sent successfully")
}