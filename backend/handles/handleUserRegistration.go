package handles

import (
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"encoding/json"
	"database/sql"
)


type OtpCheck struct {
	MobileNumber string `json:"mobile_number"`
	OtpEntered string  `json:"otp_entered"`
}

func UserReg(w http.ResponseWriter, r *http.Request, q *database.Queries){


	var otpChk OtpCheck
	decoder2 := json.NewDecoder(r.Body)
	if err := decoder2.Decode(&otpChk); err != nil{
		sendError(w,"application/json","Please Enter OTP properly")
		return
	}

	ctx := r.Context()
	otpValid , err := q.CheckOTP(ctx,database.CheckOTPParams{
		MobileNumber : otpChk.MobileNumber,
		Otp : otpChk.OtpEntered,
	})

	if err == nil{

		//Updating is_used in otp table
		errOtpUpdate := q.UpdateOTPUsed(ctx,database.UpdateOTPUsedParams{
			MobileNumber : otpChk.MobileNumber,
			Otp : otpChk.OtpEntered,
		})
		if errOtpUpdate != nil{
			sendError(w,"application/json","Error Signing You In")
		}


		//Adding the data to users table
		_, err := q.CreateUser(ctx,database.CreateUserParams{
			Name : 			otpValid.Name,
			MobileNumber : 	otpValid.MobileNumber,
			Email : 		otpValid.Email,
		})

		if err != nil{
			sendError(w,"application/json","Error Signing You In")
			return
		}
	}else if err == sql.ErrNoRows {
		sendError(w,"application/json","OTP Entered Is Wrong.")
		return
	}else{
		sendError(w,"application/json","Error Signing You In")
		return
	}

	SendSuccess(w,"application/json","User Created Successfully")
}