package handles


import(
	"encoding/json"
	"net/http"
	"net/mail"
	"regexp"
	"crypto/rand"
	"database/sql"
	"math/big"
	"fmt"
	"time"
	"github.com/Pratham-Creating/NTAT/internal/database"


)


//For email check
var re = regexp.MustCompile(`^[0-9]{10}$`)







//For Response Sending
type Otp struct{
	Name string 		 `json:"name"`
	MobileNumber string `json:"mobile_number"`
	Email string 		 `json:"email"`
}

type sendMessage struct{
		Err string 		`json:"error"`
		Suc string 		`json:"success"`
}

func sendError(w http.ResponseWriter,ctype string,err string){
	w.Header().Set("Content-Type",ctype)
	w.WriteHeader(http.StatusBadRequest)
	json.NewEncoder(w).Encode(sendMessage{
		Err : err,
	})
}

func SendSuccess(w http.ResponseWriter,ctype string,msg string){
	w.Header().Set("Content-Type",ctype)
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(sendMessage{
		Suc : msg,
	})
}





//Function to generate otp
func genOTP() (string, error) {
	max := big.NewInt(1000000) // 0 - 999999
	n, err := rand.Int(rand.Reader, max)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}




//Main Handler

func RequestOTP(w http.ResponseWriter, r *http.Request, q *database.Queries){
	//Getting the data in the Otp struct
	var newOtp Otp
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(&newOtp); err!= nil{
		sendError(w,"application/json","Error While Reading The Data")
		return
	}
		

	//-----------------------------------Validating the Data ---------------------------

	//Checking the Name
	if len(newOtp.Name) <= 2 {
		sendError(w,"application/json","Please Enter a Valid Name")
		return
	}

	//Checking the MobileNumber
	if !re.MatchString(newOtp.MobileNumber){
		sendError(w,"application/json","Please Enter a Valid Phone Number")
		return
	}


	//Checking the Email
	var newEmail sql.NullString
	if newOtp.Email != ""{
		if _,err := mail.ParseAddress(newOtp.Email);err != nil{
			sendError(w,"application/json","Please Enter a Valid Email Id")
			return
		}
		newEmail.String = newOtp.Email
		newEmail.Valid = true
	}else{
		newEmail.Valid = false
	}

	//--------------------------------Checking If User Already Exist ---------------------------
	ctx := r.Context()
	_ , err := q.GetUserByMobile(ctx,newOtp.MobileNumber)
	if err == nil{
		sendError(w,"application/json","User Already Exist")
		return
	}

	if err != sql.ErrNoRows {
		fmt.Println(err)
		sendError(w,"application/json","Error Creating Your Account")
		return	
	}




	//---------------------------------Updating the data in database ----------------------------

	//Generating the OTP number
	otpNumber,err:= genOTP()
	if err != nil{
		sendError(w,"application/json","The values Enter are wrong")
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
		sendError(w,"application/json","Error Storing the values in otp table")
		return
	}


	SendSuccess(w, "application/json", "OTP sent successfully")



}
