-- name: CreateUser :one
INSERT INTO users (
    id,
    name,
    created_at,
    mobile_number,
    email,
    address,
    role,
    password
) VALUES (
    $1,$2,NOW(), $3, $4, $5,'user',''
)
RETURNING *;



-- name: GetUserByMobile :one
SELECT * FROM users
WHERE mobile_number = $1
LIMIT 1;



-- name: GeneratePassword :one
UPDATE users SET password = $1 
WHERE mobile_number = $2
RETURNING *;