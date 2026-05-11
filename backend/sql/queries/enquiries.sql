-- name: PostEnquiry :one

INSERT INTO enquiries(
    e_id,
    id,
    p_id,
    created_at,
    quant
)VALUES (
    gen_random_uuid(),$1,$2,NOW(),$3
)
RETURNING *;


-- name: GetEnquiryUserData :one

SELECT enquiries.*,u.name,u.mobile_number,p.p_name FROM enquiries
JOIN users u ON enquiries.id = u.id
JOIN product p ON enquiries.p_id = p.p_id
WHERE u.id = $1;