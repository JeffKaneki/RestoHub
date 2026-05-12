-- =====================================================
-- Migration: Add First Name and Last Name to Users Table
-- =====================================================

USE restohub_db;

-- Add f_name and l_name columns to users table if they don't exist
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS f_name VARCHAR(50) DEFAULT NULL AFTER password_hash,
ADD COLUMN IF NOT EXISTS l_name VARCHAR(50) DEFAULT NULL AFTER f_name;

-- Verify the columns were added
SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
WHERE TABLE_NAME='users' AND COLUMN_NAME IN ('f_name', 'l_name');
