-- +goose up
ALTER TABLE subcategory ADD sc_banner TEXT;
ALTER TABLE product ADD p_condition TEXT;

-- +goose down
ALTER TABLE subcategory DROP COLUMN sc_banner;
ALTER TABLE product DROP COLUMN p_condition;