-- +goose Up
CREATE TABLE users (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    mobile_number TEXT NOT NULL,
    email TEXT NULL UNIQUE,
    address TEXT NOT NULL
);

-- +goose Down
DROP TABLE users;



--Connection String :-  "postgres://pratham:tuffy@localhost:5432/ntat"
