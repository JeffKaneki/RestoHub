-- =====================================================
-- RestoHub Restaurant Management System Database
-- PostgreSQL Database Schema for Railway Deployment
-- =====================================================

-- Create database (PostgreSQL will create this for you)
-- On Railway, the database is automatically created
-- This file creates the tables

-- =====================================================
-- USERS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
    user_id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    f_name VARCHAR(100),
    l_name VARCHAR(100),
    role VARCHAR(20) NOT NULL DEFAULT 'staff',
    created_by VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    CONSTRAINT check_role CHECK (role IN ('admin', 'staff'))
);

CREATE INDEX idx_username ON users(username);
CREATE INDEX idx_role ON users(role);

-- =====================================================
-- MENU ITEMS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS menu_items (
    item_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    base_price DECIMAL(10, 2),
    category VARCHAR(50),
    image_path VARCHAR(255),
    image_data BYTEA,
    image_mime_type VARCHAR(50),
    has_sizes BOOLEAN DEFAULT FALSE,
    has_flavors BOOLEAN DEFAULT FALSE,
    sizes_json TEXT,
    flavors_json TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_category ON menu_items(category);
CREATE INDEX idx_name ON menu_items(name);

-- =====================================================
-- ORDERS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS orders (
    order_id SERIAL PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE,
    table_id INT,
    customer_name VARCHAR(100),
    total_price DECIMAL(10, 2),
    status VARCHAR(50) DEFAULT 'pending',
    items_json TEXT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_table_id ON orders(table_id);
CREATE INDEX idx_status ON orders(status);
CREATE INDEX idx_created_at ON orders(created_at);

-- =====================================================
-- TABLES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS tables (
    id SERIAL PRIMARY KEY,
    table_number INT UNIQUE,
    status VARCHAR(50) DEFAULT 'available',
    current_order_id INT,
    capacity INT,
    location VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_table_number ON tables(table_number);
CREATE INDEX idx_status ON tables(status);

-- =====================================================
-- Insert default admin user (optional)
-- Username: admin, Password: admin123 (hashed: $2b$12$...)
-- You should change this password after first login!
-- =====================================================
-- This is a placeholder - actual password hash should be generated
-- INSERT INTO users (username, password_hash, f_name, l_name, role, is_active)
-- VALUES ('admin', '$2b$12$...', 'Admin', 'User', 'admin', TRUE);

-- =====================================================
-- Insert sample menu items (optional)
-- =====================================================
INSERT INTO menu_items (name, base_price, category, has_sizes, has_flavors) VALUES
('Burger', 120, 'Main Course', FALSE, FALSE),
('Fries', 80, 'Side Dishes', TRUE, FALSE),
('Pizza', 280, 'Main Course', TRUE, TRUE),
('Fried Chicken', 150, 'Main Course', FALSE, FALSE),
('Spaghetti', 140, 'Pasta', FALSE, FALSE),
('Carbonara', 160, 'Pasta', FALSE, FALSE),
('Chicken Adobo', 180, 'Filipino Favorites', FALSE, FALSE),
('Pork Adobo', 200, 'Filipino Favorites', FALSE, FALSE),
('Chicken Fried Rice', 130, 'Rice Dishes', FALSE, FALSE),
('Plain Rice', 35, 'Rice Dishes', FALSE, FALSE),
('Ribeye Steak', 450, 'Premium', FALSE, FALSE),
('Coca Cola', 50, 'Beverages', FALSE, FALSE),
('Fruit Soda', 45, 'Beverages', FALSE, FALSE),
('Glass of Wine', 150, 'Beverages', FALSE, FALSE)
ON CONFLICT (item_id) DO NOTHING;

-- Create default tables (optional)
INSERT INTO tables (table_number, capacity, status) VALUES
(1, 2, 'available'),
(2, 2, 'available'),
(3, 4, 'available'),
(4, 4, 'available'),
(5, 6, 'available'),
(6, 6, 'available')
ON CONFLICT (table_number) DO NOTHING;
