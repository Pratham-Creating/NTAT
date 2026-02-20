-- name: CreateUser :one
INSERT INTO users (
    id,
    name,
    created_at,
    mobile_number,
    email,
    address
) VALUES (
    gen_random_uuid(),$1,NOW(), $2, $3, $4
)
RETURNING *;



-- name: GetUserByMobile :one
SELECT * FROM users
WHERE mobile_number = $1
LIMIT 1;

