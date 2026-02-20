-- name: SendOTP :one
INSERT INTO otp(
    name,
    mobile_number,
    email,
    otp,
    is_used,
    expires_at
) VALUES(
    $1, $2, $3, $4, false, $5
)
RETURNING *;

-- name: CheckOTP :one
SELECT * FROM otp
WHERE mobile_number = $1
AND otp = $2
AND is_used = false
AND expires_at > NOW();


-- name: UpdateOTPUsed :exec
UPDATE otp
SET is_used = true
WHERE mobile_number = $1
  AND otp = $2
  AND is_used = false;
