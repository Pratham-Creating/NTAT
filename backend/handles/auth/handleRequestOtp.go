package auth


import(
	"encoding/json"
	"net/http"
	"net/mail"
	"regexp"
	"database/sql"
	"fmt"
	"time"
	"github.com/Pratham-Creating/NTAT/internal/database"
	"github.com/Pratham-Creating/NTAT/handles"
)


//For email check
var re = regexp.MustCompile(`^[0-9]{10}$`)







//For Response Sending
type Otp struct{
	Name string 		 `json:"name"`
	MobileNumber string `json:"mobile_number"`
	Email string 		 `json:"email"`
}





//Main Handler

func RequestOTP(w http.ResponseWriter, r *http.Request, q *database.Queries){
	//Getting the data in the Otp struct
	var newOtp Otp
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(&newOtp); err!= nil{
		handles.SendError(w,"application/json","Error While Reading The Data")
		return
	}
		

	//-----------------------------------Validating the Data ---------------------------

	//Checking the Name
	if len(newOtp.Name) <= 2 {
		handles.SendError(w,"application/json","Please Enter a Valid Name")
		return
	}

	//Checking the MobileNumber
	if !re.MatchString(newOtp.MobileNumber){
		handles.SendError(w,"application/json","Please Enter a Valid Phone Number")
		return
	}


	//Checking the Email
	var newEmail sql.NullString

	if newOtp.Email == "" {
		handles.SendError(w,"application/json","Email is required")
		return
	}

	if _, err := mail.ParseAddress(newOtp.Email); err != nil {
		handles.SendError(w,"application/json","Please Enter a Valid Email Id")
		return
	}

	newEmail.String = newOtp.Email
	newEmail.Valid = true

	//--------------------------------Checking If User Already Exist ---------------------------
	ctx := r.Context()
	_ , err := q.GetUserByMobile(ctx,newOtp.MobileNumber)
	if err == nil{
		handles.SendError(w,"application/json","User Already Exist")
		return
	}

	if err != sql.ErrNoRows {
		fmt.Println(err)
		handles.SendError(w,"application/json","Error Creating Your Account")
		return	
	}




	//---------------------------------Updating the data in database ----------------------------

	//Generating the OTP number
	otpNumber,err:= handles.GenOTP()
	if err != nil{
		handles.SendError(w,"application/json","The values Enter are wrong")
		return
	}




	_, err2 := q.SendOTP(ctx, database.SendOTPParams{
		Name : newOtp.Name,
		MobileNumber : newOtp.MobileNumber,
		Email : newEmail,
		Otp : otpNumber,
		ExpiresAt : time.Now().Add(2 * time.Minute),
	})

	if err2 != nil {
		handles.SendError(w,"application/json","Error Storing the values in otp table")
		return
	}


	err = handles.SendEmail(newOtp.Email, otpNumber)
	if err != nil {
		handles.SendError(w,"application/json","Failed to send OTP email")
		return
	}


	handles.SendSuccess(w, "application/json", "OTP sent to Email")



}
