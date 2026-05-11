-- +goose up
ALTER TABLE enquiries
ALTER COLUMN quant SET NOT NULL;

-- +goose down
ALTER TABLE enquiries
ALTER COLUMN quant DROP NOT NULL;