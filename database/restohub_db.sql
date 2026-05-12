-- =====================================================
-- RestoHub Restaurant Management System Database
-- MySQL Database Schema
-- =====================================================

-- Create database
CREATE DATABASE IF NOT EXISTS restohub_db;
USE restohub_db;

-- =====================================================
-- USERS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'staff') NOT NULL DEFAULT 'staff',
    created_by VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    INDEX idx_username (username),
    INDEX idx_role (role)
) ENGINE=InnoDB;

-- =====================================================
-- MENU ITEMS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS menu_items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    base_price DECIMAL(10,2) NOT NULL,
    category VARCHAR(50) NOT NULL,
    image_path VARCHAR(255),
    has_sizes BOOLEAN DEFAULT FALSE,
    sizes_json JSON,
    has_flavors BOOLEAN DEFAULT FALSE,
    flavors_json JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_available BOOLEAN DEFAULT TRUE,
    INDEX idx_category (category),
    INDEX idx_name (name),
    INDEX idx_is_available (is_available),
    INDEX idx_category_available (category, is_available)
) ENGINE=InnoDB;

-- =====================================================
-- RESTAURANT TABLES / TABLE SESSIONS REFACTOR
-- =====================================================
CREATE TABLE IF NOT EXISTS restaurant_tables (
    table_id INT AUTO_INCREMENT PRIMARY KEY,
    table_name VARCHAR(50) NOT NULL,
    capacity INT NOT NULL DEFAULT 4,
    status ENUM('Available', 'Occupied', 'Reserved', 'OutOfService') NOT NULL DEFAULT 'Available',
    notes TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_table_name (table_name),
    INDEX idx_status (status),
    INDEX idx_capacity (capacity)
) ENGINE=InnoDB;

-- =====================================================
-- QUEUE TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS queue (
    queue_id INT AUTO_INCREMENT PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL,
    party_size INT DEFAULT 1,
    phone VARCHAR(20),
    estimated_wait INT DEFAULT 0,
    status ENUM('Waiting', 'Seated', 'Canceled') DEFAULT 'Waiting',
    queued_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    seated_at DATETIME,
    user_id INT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_status (status),
    INDEX idx_queued_at (queued_at)
) ENGINE=InnoDB;

-- =====================================================
-- TABLE SESSIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS table_sessions (
    session_id INT AUTO_INCREMENT PRIMARY KEY,
    table_id INT NOT NULL,
    queue_id INT NULL,
    opened_by INT NULL,
    opened_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    closed_at DATETIME NULL,
    session_status ENUM('Open', 'Closed', 'Canceled', 'Transferred') NOT NULL DEFAULT 'Open',
    current_order_id INT NULL,
    notes TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (table_id) REFERENCES restaurant_tables(table_id) ON DELETE CASCADE,
    FOREIGN KEY (queue_id) REFERENCES queue(queue_id) ON DELETE SET NULL,
    INDEX idx_table_id (table_id),
    INDEX idx_session_status (session_status),
    INDEX idx_opened_at (opened_at)
) ENGINE=InnoDB;

-- =====================================================
-- ORDERS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    receipt_id VARCHAR(50) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    table_id INT,
    session_id INT NULL,
    party_size INT DEFAULT 1,
    subtotal DECIMAL(10,2) NOT NULL,
    total DECIMAL(10,2) NOT NULL,
    status ENUM('Waiting', 'Seated', 'Paid', 'Canceled') DEFAULT 'Seated',
    order_date DATE NOT NULL,
    order_time TIME NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (table_id) REFERENCES restaurant_tables(table_id) ON DELETE SET NULL,
    FOREIGN KEY (session_id) REFERENCES table_sessions(session_id) ON DELETE SET NULL,
    INDEX idx_receipt_id (receipt_id),
    INDEX idx_user_id (user_id),
    INDEX idx_table_id (table_id),
    INDEX idx_session_id (session_id),
    INDEX idx_status (status),
    INDEX idx_order_date (order_date),
    INDEX idx_timestamp (timestamp)
) ENGINE=InnoDB;

-- =====================================================
-- ORDER ITEMS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS order_items (
    order_item_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    item_id INT NULL,
    item_name VARCHAR(100) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL,
    size VARCHAR(20),
    flavor VARCHAR(50),
    subtotal DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES menu_items(item_id) ON DELETE CASCADE,
    INDEX idx_order_id (order_id),
    INDEX idx_item_id (item_id)
) ENGINE=InnoDB;

-- =====================================================
-- ORDER HISTORY ARCHIVE TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS order_history (
    order_history_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    receipt_id VARCHAR(50) NOT NULL,
    user_id INT,
    table_id INT,
    customer_name VARCHAR(100),
    payment_method VARCHAR(50),
    order_status ENUM('Waiting', 'Seated', 'Paid', 'Canceled') DEFAULT 'Seated',
    party_size INT DEFAULT 1,
    subtotal DECIMAL(10,2) NOT NULL,
    tax DECIMAL(10,2) DEFAULT 0.00,
    discount DECIMAL(10,2) DEFAULT 0.00,
    total DECIMAL(10,2) NOT NULL,
    ordered_items JSON,
    item_count INT DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at DATETIME NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL,
    FOREIGN KEY (table_id) REFERENCES restaurant_tables(table_id) ON DELETE SET NULL,
    UNIQUE INDEX idx_order_history_order_id (order_id),
    UNIQUE INDEX idx_order_history_receipt_id (receipt_id),
    INDEX idx_order_history_user_id (user_id),
    INDEX idx_order_history_table_id (table_id),
    INDEX idx_order_history_order_status (order_status),
    INDEX idx_order_history_created_at (created_at)
) ENGINE=InnoDB;

-- =====================================================
-- QUEUE TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS queue (
    queue_id INT AUTO_INCREMENT PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL,
    party_size INT DEFAULT 1,
    phone VARCHAR(20),
    estimated_wait INT DEFAULT 0,
    status ENUM('Waiting', 'Seated', 'Canceled') DEFAULT 'Waiting',
    queued_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    seated_at DATETIME,
    user_id INT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_status (status),
    INDEX idx_queued_at (queued_at)
) ENGINE=InnoDB;

-- =====================================================
-- DAILY EARNINGS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS daily_earnings (
    date DATE PRIMARY KEY,
    total_orders INT DEFAULT 0,
    total_revenue DECIMAL(12,2) DEFAULT 0.00,
    total_customers INT DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_date (date)
) ENGINE=InnoDB;

-- =====================================================
-- INSERT DEFAULT DATA
-- =====================================================

-- Insert default admin user (password: Admin123 - hash this in production)
INSERT INTO users (username, password_hash, role, created_by) 
VALUES ('admin', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYqH3QYx5Fy', 'admin', NULL);

-- Insert default tables (T1-T12)
INSERT INTO restaurant_tables (table_id, table_name, capacity) VALUES
(1, 'T1', 4),
(2, 'T2', 4),
(3, 'T3', 4),
(4, 'T4', 4),
(5, 'T5', 6),
(6, 'T6', 6),
(7, 'T7', 2),
(8, 'T8', 2),
(9, 'T9', 8),
(10, 'T10', 8),
(11, 'T11', 10),
(12, 'T12', 10);

-- Insert default menu items
INSERT INTO menu_items (name, base_price, category, image_path, has_sizes, sizes_json, has_flavors, flavors_json) VALUES
('Burger', 120.00, 'Main Course', 'images/menu/burger.jpg', FALSE, NULL, FALSE, NULL),
('Fries', 80.00, 'Side Dishes', 'images/menu/fries.jpg', FALSE, NULL, FALSE, NULL),
('Pizza', 280.00, 'Main Course', 'images/menu/pizza.jpg', TRUE, '{"small": 220, "medium": 280, "large": 350}', TRUE, '["Pepperoni", "Hawaiian", "BBQ", "Margherita", "Four Cheese"]'),
('Fried Chicken', 150.00, 'Main Course', 'images/menu/fried chicken.jpg', FALSE, NULL, FALSE, NULL),
('Spaghetti', 140.00, 'Pasta', 'images/menu/spaghetti.jpg', FALSE, NULL, FALSE, NULL),
('Carbonara', 160.00, 'Pasta', 'images/menu/carbonara.jpg', FALSE, NULL, FALSE, NULL),
('Chicken Adobo', 180.00, 'Filipino Favorites', 'images/menu/chicken adobo.jpg', FALSE, NULL, FALSE, NULL),
('Pork Adobo', 200.00, 'Filipino Favorites', 'images/menu/pork adobo.jpg', FALSE, NULL, FALSE, NULL),
('Chicken Fried Rice', 130.00, 'Rice Dishes', 'images/menu/chicken fried rice.jpg', FALSE, NULL, FALSE, NULL),
('Plain Rice', 35.00, 'Rice Dishes', 'images/menu/plain rice.jpg', FALSE, NULL, FALSE, NULL),
('Ribeye Steak', 450.00, 'Premium', 'images/menu/ribeye steak.jpg', FALSE, NULL, FALSE, NULL),
('Coca Cola', 50.00, 'Beverages', 'images/menu/coca cola.jpg', TRUE, '{"small": 35, "medium": 50, "large": 70}', FALSE, NULL),
('Fruit Soda', 45.00, 'Beverages', 'images/menu/fruit soda.jpg', TRUE, '{"small": 30, "medium": 45, "large": 60}', TRUE, '["Apple", "Orange", "Grape", "Strawberry"]'),
('Glass of Wine', 150.00, 'Beverages', 'images/menu/glass of wine.jpg', FALSE, NULL, FALSE, NULL);

-- Add performance indexes if they don't exist
ALTER TABLE menu_items ADD INDEX IF NOT EXISTS idx_is_available (is_available);
ALTER TABLE menu_items ADD INDEX IF NOT EXISTS idx_category_available (category, is_available);
ALTER TABLE orders ADD INDEX IF NOT EXISTS idx_order_date_status (order_date, status);
ALTER TABLE order_items ADD INDEX IF NOT EXISTS idx_order_item (order_id, item_id);

DELIMITER //

-- Procedure to get dashboard statistics
CREATE PROCEDURE IF NOT EXISTS get_dashboard_stats(IN p_date DATE)
BEGIN
    SELECT 
        COALESCE(SUM(total), 0) AS today_earnings,
        COUNT(*) AS total_customers,
        SUM(CASE WHEN status != 'Waiting' THEN 1 ELSE 0 END) AS orders_served,
        (SELECT COUNT(*) FROM restaurant_tables WHERE status = 'Occupied') AS occupied_tables,
        (SELECT COUNT(*) FROM restaurant_tables WHERE status = 'Available') AS available_tables
    FROM orders 
    WHERE order_date = p_date;
END //

-- Procedure to get monthly statistics
CREATE PROCEDURE IF NOT EXISTS get_monthly_stats(IN p_year INT)
BEGIN
    SELECT 
        MONTH(order_date) AS month_num,
        MONTHNAME(order_date) AS month_name,
        SUM(total) AS total_earnings,
        COUNT(*) AS order_count,
        SUM(party_size) AS total_customers
    FROM orders 
    WHERE YEAR(order_date) = p_year AND status = 'Paid'
    GROUP BY MONTH(order_date)
    ORDER BY month_num;
END //

-- Procedure to create new order
CREATE PROCEDURE IF NOT EXISTS create_order(
    IN p_receipt_id VARCHAR(50),
    IN p_user_id INT,
    IN p_table_id INT,
    IN p_party_size INT,
    IN p_subtotal DECIMAL(10,2),
    IN p_total DECIMAL(10,2),
    IN p_status VARCHAR(20)
)
BEGIN
    INSERT INTO orders (receipt_id, user_id, table_id, party_size, subtotal, total, status, order_date, order_time, timestamp)
    VALUES (p_receipt_id, p_user_id, p_table_id, p_party_size, p_subtotal, p_total, p_status, CURDATE(), CURTIME(), NOW());
    
    SELECT LAST_INSERT_ID() AS order_id;
END //

-- Procedure to add order item
CREATE PROCEDURE IF NOT EXISTS add_order_item(
    IN p_order_id INT,
    IN p_item_id INT,
    IN p_item_name VARCHAR(100),
    IN p_quantity INT,
    IN p_unit_price DECIMAL(10,2),
    IN p_size VARCHAR(20),
    IN p_flavor VARCHAR(50),
    IN p_subtotal DECIMAL(10,2)
)
BEGIN
    INSERT INTO order_items (order_id, item_id, item_name, quantity, unit_price, size, flavor, subtotal)
    VALUES (p_order_id, p_item_id, p_item_name, p_quantity, p_unit_price, p_size, p_flavor, p_subtotal);
END //

DELIMITER ;

-- =====================================================
-- VIEWS
-- =====================================================

-- View for complete order history with user info
CREATE OR REPLACE VIEW v_order_history AS
SELECT 
    o.order_id,
    o.receipt_id,
    u.username AS staff_username,
    o.table_id,
    o.party_size,
    o.subtotal,
    o.total,
    o.status,
    o.order_date,
    o.order_time,
    o.timestamp,
    GROUP_CONCAT(CONCAT(oi.item_name, ' x', oi.quantity) SEPARATOR ', ') AS items
FROM orders o
JOIN users u ON o.user_id = u.user_id
LEFT JOIN order_items oi ON o.order_id = oi.order_id
GROUP BY o.order_id
ORDER BY o.timestamp DESC;

-- View for daily earnings summary
CREATE OR REPLACE VIEW v_daily_earnings_summary AS
SELECT 
    order_date AS date,
    COUNT(*) AS total_orders,
    SUM(total) AS total_revenue,
    SUM(party_size) AS total_customers
FROM orders
WHERE status = 'Paid'
GROUP BY order_date;