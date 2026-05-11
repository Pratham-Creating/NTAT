package user

import(
	"net/http"
	"encoding/json"
	"github.com/Pratham-Creating/NTAT/handles"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/google/uuid"
	"github.com/gorilla/mux"
	"bytes"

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

	// ---------------- USER MESSAGE ----------------

	userBody := map[string]interface{}{
		"integrated_number": "919355499970",
		"content_type": "template",
		"payload": map[string]interface{}{
			"messaging_product": "whatsapp",
			"type": "template",
			"template": map[string]interface{}{
				"name": "enquiry_received_notification",
				"language": map[string]string{
					"code":   "en",
					"policy": "deterministic",
				},
				"namespace": "08c0c5a5_75d1_437c_82b2_3aea69a2b95e",
				"to_and_components": []map[string]interface{}{
					{
						"to": []string{
							"91" + data.MobileNumber,
						},
						"components": map[string]interface{}{
							"customer_name": map[string]string{
								"type":           "text",
								"value":          data.Name,
								"parameter_name": "customer_name",
							},
							"product": map[string]string{
								"type":           "text",
								"value":          data.PName,
								"parameter_name": "product",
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
	req.Header.Set("authkey", "513937A2uqtb52JSw669f8e6c1P1")

	client := &http.Client{}

	resp, err := client.Do(req)
	if err != nil {
		handles.SendError(w, "application/json", "Failed sending WhatsApp")
		return
	}
	defer resp.Body.Close()





	// ---------------- ADMIN MESSAGE ----------------

	adminBody := map[string]interface{}{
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
				"namespace": "08c0c5a5_75d1_437c_82b2_3aea69a2b95e",
				"to_and_components": []map[string]interface{}{
					{
						"to": []string{
							"919355499970",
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
							"body_cutomer_mobilenumber": map[string]string{
								"type":           "text",
								"value":          data.MobileNumber,
								"parameter_name": "customer_mobilenumber",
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
	adminReq.Header.Set("authkey", "513937A2uqtb52JSw669f8e6c1P1")

	adminResp, err := client.Do(adminReq)
	if err != nil {
		handles.SendError(w, "application/json", "Failed sending admin WhatsApp")
		return
	}
	defer adminResp.Body.Close()

	handles.SendSuccess(w, "application/json", "Enquiry sent successfully")
}