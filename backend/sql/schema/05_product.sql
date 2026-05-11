-- +goose up
CREATE TABLE product(
    p_id UUID PRIMARY KEY,
    sc_id UUID NOT NULL,
    p_name TEXT NOT NULL,
    p_stock INTEGER NOT NULL,
    p_price NUMERIC(10,2),
    p_img TEXT NOT NULL,
    p_description TEXT NOT NULL,
    in_stock BOOLEAN NOT NULL,
    p_createdAt TIMESTAMP NOT NULL DEFAULT NOW(),
    p_updatedAt TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_subcategory
        FOREIGN KEY (sc_id)
        REFERENCES subcategory(sc_id)
        ON DELETE CASCADE
);

CREATE INDEX idx_product_subcategory ON product (sc_id);
CREATE INDEX idx_product_price ON product (p_price);

-- +goose down
DROP TABLE product;