-- Migration to add image storage to menu_items table

USE restohub_db;

-- Add image data columns if they don't exist
ALTER TABLE menu_items 
ADD COLUMN IF NOT EXISTS image_data LONGBLOB DEFAULT NULL,
ADD COLUMN IF NOT EXISTS image_mime_type VARCHAR(50) DEFAULT NULL;

-- Create index for faster lookups
ALTER TABLE menu_items 
ADD INDEX IF NOT EXISTS idx_image_data (item_id);
