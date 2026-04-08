package auth

import (
	"net/http"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"encoding/json"
	"database/sql"
	"github.com/Pratham-Creating/NTAT/handles"
	"github.com/google/uuid"
)


type OtpCheck struct {
	Email string `json:"email"`
	OtpEntered string  `json:"otp_entered"`
}

func UserReg(w http.ResponseWriter, r *http.Request, q *database.Queries){


	var otpChk OtpCheck
	decoder2 := json.NewDecoder(r.Body)
	if err := decoder2.Decode(&otpChk); err != nil{
		handles.SendError(w,"application/json","Please Enter OTP properly")
		return
	}

	ctx := r.Context()
	otpValid , err := q.CheckOTP(ctx,database.CheckOTPParams{
		Email: sql.NullString{
				String: otpChk.Email,
				Valid:  otpChk.Email != "",
		},
		Otp : otpChk.OtpEntered,
	})
	if err == nil{

		//Updating is_used in otp table
		errOtpUpdate := q.UpdateOTPUsed(ctx,database.UpdateOTPUsedParams{
			Email: sql.NullString{
				String: otpChk.Email,
				Valid:  otpChk.Email != "",
			},
			Otp : otpChk.OtpEntered,
		})
		if errOtpUpdate != nil{
			handles.SendError(w,"application/json","Error Signing")
		}


		//Adding the data to users table
		_, err = q.CreateUser(ctx,database.CreateUserParams{
			ID : 			uuid.New(),
			Name : 			otpValid.Name,
			MobileNumber : 	otpValid.MobileNumber,
			Email : 		otpValid.Email,
		})

		if err != nil{
			handles.SendError(w,"application/json","Error Signing You IN")
			return
		}
	}else if err == sql.ErrNoRows {
		handles.SendError(w,"application/json","OTP Entered Is Wrong.")
		return
	}else{
		handles.SendError(w,"application/json","Error")
		return
	}

	handles.SendSuccess(w, "application/json", "User Created Successfully")
}