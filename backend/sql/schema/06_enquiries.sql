-- +goose up
CREATE TABLE enquiries (
    e_id UUID PRIMARY KEY,
    id UUID NOT NULL,
    p_id UUID NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),

    CONSTRAINT fk_enquiries_user
        FOREIGN KEY (id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_enquiries_product
        FOREIGN KEY (p_id)
        REFERENCES product(p_id)
        ON DELETE CASCADE
);

-- +goose down
DROP TABLE enquiries;