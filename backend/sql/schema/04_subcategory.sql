-- +goose up
CREATE TABLE subcategory(
    sc_id UUID PRIMARY KEY,
    c_id UUID NOT NULL,
    sc_name TEXT NOT NULL,
    sc_description TEXT,
    sc_img TEXT,
    sc_createdAt TIMESTAMP NOT NULL DEFAULT NOW(),
    sc_updatedAt TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_category
        FOREIGN KEY (c_id)
        REFERENCES category(c_id)
        ON DELETE CASCADE
);

CREATE INDEX idx_subcategory_category ON subcategory (c_id);


-- +goose down
DROP TABLE subcategory;