-- +goose up
CREATE TABLE category(
    c_id UUID PRIMARY KEY,
    c_name TEXT NOT NULL,
    c_description TEXT,
    c_img TEXT,
    c_createdAt TIMESTAMP NOT NULL DEFAULT NOW(),
    c_updatedAt TIMESTAMP NOT NULL DEFAULT NOW()
);


-- +goose down
DROP TABLE category;