-- +goose up
ALTER TABLE enquiries ADD COLUMN quant INTEGER;

-- +goose down
ALTER TABLE users DROP COLUMN quant;