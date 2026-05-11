-- name: GetAllProduct :many
SELECT
    product.*,
    sc.sc_id,
    sc.sc_name,
    c.c_id,
    c.c_name
FROM product
JOIN subcategory sc ON product.sc_id = sc.sc_id
JOIN category c ON sc.c_id = c.c_id;

-- name: GetProductById :one
SELECT product.*,c.c_name,sc.sc_name FROM product
JOIN subcategory sc ON product.sc_id = sc.sc_id
JOIN category c ON sc.c_id = c.c_id
WHERE product.p_id = $1; 

-- name: GetProductBySubCategory :many
SELECT product.*,c.c_name,sc.sc_name,sc.sc_img FROM product
JOIN subcategory sc ON product.sc_id = sc.sc_id
JOIN category c ON sc.c_id = c.c_id
WHERE sc.sc_id = $1;

-- name: GetProductByCategory :many
SELECT product.*,c.c_name, sc.sc_name ,sc.sc_img FROM product
JOIN subcategory sc ON product.sc_id = sc.sc_id
JOIN category c ON sc.c_id = c.c_id
WHERE c.c_id = $1;

-- name: AddNewProduct :one
INSERT INTO product (
    p_id,
    sc_id,
    p_name,
    p_stock,
    p_price,
    p_img,
    p_description,
    in_stock,
    p_createdAt,
    p_updatedAt
) VALUES (
    gen_random_uuid(),$1,$2,$3,$4,$5,$6,true,NOW(),NOW()
)
RETURNING *;