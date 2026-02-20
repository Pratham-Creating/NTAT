-- +goose Up
CREATE TABLE otp(
    name TEXT NOT NULL,
    mobile_number TEXT NOT NULL,
    email TEXT NULL,
    otp TEXT NOT NULL,
    is_used BOOLEAN NOT NULL,
    expires_at TIMESTAMP NOT NULL
);

-- +goose Down
DROP TABLE otp;
