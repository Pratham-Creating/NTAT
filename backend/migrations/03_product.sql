-- +goose up
CREATE TABLE product(
    p_id UUID PRIMARY KEY,
    p_name TEXT NOT NULL,
    p_type TEXT NOT NULL,
    p_price NUMERIC(10,2) NOT NULL,
    p_img TEXT NOT NULL,
    p_description TEXT NOT NULL,
    in_stock BOOLEAN NOT NULL,
    p_createdAt TIMESTAMP NOT NULL DEFAULT NOW(),
    p_updatedAt TIMESTAMP NOT NULL DEFAULT NOW()

);

CREATE INDEX category ON product (p_type);

-- +goose down
DROP TABLE product;