package handles

import (
	"net/http"
	"encoding/json"
	"math/big"
	"fmt"
	"crypto/rand"
	"net/smtp"



)


//TO SEND RESPONSE
type sendMessage struct{
		Err string 		`json:"error"`
		Suc string 		`json:"success"`
}

func SendError(w http.ResponseWriter,ctype string,err string){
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




func SendEmail(to string, otp string) error {
	from := "neenatoolsandtraders@gmail.com"
	appPassword := "ubsb qjka oyqk xhvn"

	smtpHost := "smtp.gmail.com"
	smtpPort := "587"

	auth := smtp.PlainAuth("", from, appPassword, smtpHost)

	subject := "Subject: Verify your account\r\n"
	mime := "MIME-version: 1.0;\r\nContent-Type: text/html; charset=\"UTF-8\";\r\n\r\n"

	body := fmt.Sprintf(`
		<html>
			<body>
				<p>Your OTP is:</p>
				<h2 style="color:#2d89ef;"><b>%s</b></h2>
				<p>This OTP is valid for 5 minutes.</p>
			</body>
		</html>
	`, otp)

	msg := []byte(subject + mime + body)

	err := smtp.SendMail(
		smtpHost+":"+smtpPort,
		auth,
		from,
		[]string{to},
		msg,
	)

	return err
}




//Function to generate otp
func GenOTP() (string, error) {
	max := big.NewInt(1000000) // 0 - 999999
	n, err := rand.Int(rand.Reader, max)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}

