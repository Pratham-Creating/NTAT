-- name: GetSubcategoryByCategory :many
SELECT subcategory.*,c.c_name,c.c_img,c.c_description FROM subcategory
JOIN category c ON subcategory.c_id = c.c_id
WHERE c.c_id = $1;
