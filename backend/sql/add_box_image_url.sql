-- Migration for existing MySQL databases: box image.
ALTER TABLE boxes ADD COLUMN image_url VARCHAR(500) NULL AFTER description;
CREATE INDEX idx_boxes_name ON boxes(name);
CREATE INDEX idx_boxes_is_active ON boxes(is_active);
