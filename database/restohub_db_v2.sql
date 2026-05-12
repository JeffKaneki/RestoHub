-- =====================================================
-- RestoHub Production-Grade Restaurant POS Database
-- MySQL Database Schema v2.0
-- =====================================================

-- Create database
CREATE DATABASE IF NOT EXISTS restohub_db;
USE restohub_db;

-- =====================================================
-- LOCATIONS TABLE (for multi-location support)
-- =====================================================
CREATE TABLE IF NOT EXISTS locations (
    location_id INT AUTO_INCREMENT PRIMARY KEY,
    location_name VARCHAR(100) NOT NULL,
    address TEXT,
    phone VARCHAR(20),
    timezone VARCHAR(50) DEFAULT 'UTC',
    is_active BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_active (is_active)
) ENGINE=InnoDB;

-- =====================================================
-- USERS TABLE (enhanced)
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'manager', 'staff') NOT NULL DEFAULT 'staff',
    location_id INT,
    first_name VARCHAR(50),
    last_name VARCHAR(50),
    email VARCHAR(100),
    phone VARCHAR(20),
    hire_date DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_username (username),
    INDEX idx_role (role),
    INDEX idx_location (location_id),
    INDEX idx_active (is_active),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB;

-- =====================================================
-- CATEGORIES TABLE (normalized)
-- =====================================================
CREATE TABLE IF NOT EXISTS categories (
    category_id INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    display_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_active (is_active),
    INDEX idx_display_order (display_order)
) ENGINE=InnoDB;

-- =====================================================
-- MENU ITEMS TABLE (enhanced)
-- =====================================================
CREATE TABLE IF NOT EXISTS menu_items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    item_code VARCHAR(20) UNIQUE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    category_id INT,
    base_price DECIMAL(10,2) NOT NULL CHECK (base_price >= 0),
    image_path VARCHAR(255),
    is_available BOOLEAN DEFAULT TRUE,
    is_taxable BOOLEAN DEFAULT TRUE,
    cost_price DECIMAL(10,2) DEFAULT 0 CHECK (cost_price >= 0),
    prep_time_minutes INT DEFAULT 0,
    calories INT,
    allergens TEXT, -- JSON array of allergens
    dietary_info TEXT, -- JSON array of dietary flags (vegetarian, vegan, etc.)
    location_id INT,
    created_by INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_deleted BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE SET NULL,
    FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_category (category_id),
    INDEX idx_available (is_available),
    INDEX idx_location (location_id),
    INDEX idx_deleted (is_deleted),
    INDEX idx_category_available (category_id, is_available, location_id),
    INDEX idx_name (name),
    INDEX idx_item_code (item_code)
) ENGINE=InnoDB;

-- =====================================================
-- ITEM PRICE HISTORY TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS item_price_history (
    price_history_id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    old_price DECIMAL(10,2),
    new_price DECIMAL(10,2) NOT NULL,
    effective_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    changed_by INT,
    change_reason VARCHAR(255),
    FOREIGN KEY (item_id) REFERENCES menu_items(item_id) ON DELETE CASCADE,
    FOREIGN KEY (changed_by) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_item_date (item_id, effective_date),
    INDEX idx_changed_by (changed_by)
) ENGINE=InnoDB;

-- =====================================================
-- MODIFIERS TABLE (for sizes, flavors, add-ons)
-- =====================================================
CREATE TABLE IF NOT EXISTS modifiers (
    modifier_id INT AUTO_INCREMENT PRIMARY KEY,
    modifier_name VARCHAR(50) NOT NULL,
    modifier_type ENUM('size', 'flavor', 'add_on', 'customization') NOT NULL,
    display_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    location_id INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
    INDEX idx_type (modifier_type),
    INDEX idx_active (is_active),
    INDEX idx_location (location_id),
    UNIQUE KEY unique_modifier_name_type (modifier_name, modifier_type, location_id)
) ENGINE=InnoDB;

-- =====================================================
-- MODIFIER OPTIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS modifier_options (
    option_id INT AUTO_INCREMENT PRIMARY KEY,
    modifier_id INT NOT NULL,
    option_name VARCHAR(50) NOT NULL,
    price_adjustment DECIMAL(10,2) DEFAULT 0,
    is_default BOOLEAN DEFAULT FALSE,
    display_order INT DEFAULT 0,
    is_available BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (modifier_id) REFERENCES modifiers(modifier_id) ON DELETE CASCADE,
    INDEX idx_modifier (modifier_id),
    INDEX idx_available (is_available),
    UNIQUE KEY unique_option_modifier (modifier_id, option_name)
) ENGINE=InnoDB;

-- =====================================================
-- ITEM MODIFIERS ASSIGNMENT TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS item_modifiers (
    item_modifier_id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    modifier_id INT NOT NULL,
    is_required BOOLEAN DEFAULT FALSE,
    min_selections INT DEFAULT 0,
    max_selections INT DEFAULT 1,
    display_order INT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES menu_items(item_id) ON DELETE CASCADE,
    FOREIGN KEY (modifier_id) REFERENCES modifiers(modifier_id) ON DELETE CASCADE,
    UNIQUE KEY unique_item_modifier (item_id, modifier_id),
    INDEX idx_item (item_id),
    INDEX idx_modifier (modifier_id)
) ENGINE=InnoDB;

-- =====================================================
-- TAXES TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS taxes (
    tax_id INT AUTO_INCREMENT PRIMARY KEY,
    tax_name VARCHAR(50) NOT NULL,
    tax_rate DECIMAL(5,4) NOT NULL CHECK (tax_rate >= 0 AND tax_rate <= 1),
    tax_type ENUM('percentage', 'fixed') DEFAULT 'percentage',
    is_active BOOLEAN DEFAULT TRUE,
    location_id INT,
    applies_to ENUM('all', 'food', 'beverage', 'alcohol') DEFAULT 'all',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
    INDEX idx_active (is_active),
    INDEX idx_location (location_id),
    INDEX idx_applies_to (applies_to)
) ENGINE=InnoDB;

-- =====================================================
-- DISCOUNTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS discounts (
    discount_id INT AUTO_INCREMENT PRIMARY KEY,
    discount_code VARCHAR(20) UNIQUE,
    discount_name VARCHAR(100) NOT NULL,
    discount_type ENUM('percentage', 'fixed', 'buy_one_get_one') NOT NULL,
    discount_value DECIMAL(10,2),
    min_order_amount DECIMAL(10,2) DEFAULT 0,
    max_discount_amount DECIMAL(10,2),
    is_active BOOLEAN DEFAULT TRUE,
    valid_from DATETIME,
    valid_until DATETIME,
    usage_limit INT,
    usage_count INT DEFAULT 0,
    location_id INT,
    created_by INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
    FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_code (discount_code),
    INDEX idx_active (is_active),
    INDEX idx_location (location_id),
    INDEX idx_valid_dates (valid_from, valid_until)
) ENGINE=InnoDB;

-- =====================================================
-- CUSTOMERS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS customers (
    customer_id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(50),
    last_name VARCHAR(50),
    email VARCHAR(100),
    phone VARCHAR(20),
    date_of_birth DATE,
    loyalty_points INT DEFAULT 0,
    total_orders INT DEFAULT 0,
    total_spent DECIMAL(10,2) DEFAULT 0,
    last_visit DATETIME,
    is_active BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_phone (phone),
    INDEX idx_active (is_active),
    INDEX idx_last_visit (last_visit)
) ENGINE=InnoDB;

-- =====================================================
-- TABLES TABLE (enhanced)
-- =====================================================
CREATE TABLE IF NOT EXISTS tables (
    table_id INT PRIMARY KEY,
    table_name VARCHAR(20) NOT NULL,
    capacity INT DEFAULT 4,
    section VARCHAR(50),
    is_occupied BOOLEAN DEFAULT FALSE,
    current_order_id INT,
    occupied_at DATETIME,
    location_id INT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
    INDEX idx_occupied (is_occupied),
    INDEX idx_location (location_id),
    INDEX idx_active (is_active)
) ENGINE=InnoDB;

-- =====================================================
-- ORDERS TABLE (enhanced)
-- =====================================================
CREATE TABLE IF NOT EXISTS orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    receipt_id VARCHAR(50) UNIQUE NOT NULL,
    order_number VARCHAR(20), -- Sequential number for the day/location
    customer_id INT,
    user_id INT NOT NULL,
    table_id INT,
    party_size INT DEFAULT 1,
    order_type ENUM('dine_in', 'takeout', 'delivery', 'drive_thru') DEFAULT 'dine_in',
    status ENUM('pending', 'confirmed', 'preparing', 'ready', 'served', 'paid', 'cancelled', 'refunded') DEFAULT 'pending',
    subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
    tax_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    tip_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    total DECIMAL(10,2) NOT NULL DEFAULT 0,
    notes TEXT,
    order_date DATE NOT NULL,
    order_time TIME NOT NULL,
    estimated_ready_time DATETIME,
    actual_ready_time DATETIME,
    location_id INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE SET NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
    FOREIGN KEY (table_id) REFERENCES tables(table_id) ON DELETE SET NULL,
    FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
    INDEX idx_receipt_id (receipt_id),
    INDEX idx_order_number (order_number),
    INDEX idx_customer (customer_id),
    INDEX idx_user (user_id),
    INDEX idx_table (table_id),
    INDEX idx_status (status),
    INDEX idx_order_date (order_date),
    INDEX idx_order_type (order_type),
    INDEX idx_location (location_id),
    INDEX idx_created_at (created_at),
    INDEX idx_date_status (order_date, status),
    INDEX idx_location_date (location_id, order_date)
) ENGINE=InnoDB;

-- =====================================================
-- ORDER ITEMS TABLE (normalized)
-- =====================================================
CREATE TABLE IF NOT EXISTS order_items (
    order_item_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price DECIMAL(10,2) NOT NULL CHECK (unit_price >= 0),
    line_total DECIMAL(10,2) NOT NULL CHECK (line_total >= 0),
    notes TEXT,
    status ENUM('active', 'voided', 'refunded') DEFAULT 'active',
    void_reason VARCHAR(255),
    voided_by INT,
    voided_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE RESTRICT,
    FOREIGN KEY (item_id) REFERENCES menu_items(item_id) ON DELETE RESTRICT,
    FOREIGN KEY (voided_by) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_order (order_id),
    INDEX idx_item (item_id),
    INDEX idx_status (status),
    INDEX idx_voided_by (voided_by)
) ENGINE=InnoDB;

-- =====================================================
-- ORDER ITEM MODIFIERS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS order_item_modifiers (
    order_item_modifier_id INT AUTO_INCREMENT PRIMARY KEY,
    order_item_id INT NOT NULL,
    modifier_id INT NOT NULL,
    option_id INT NOT NULL,
    price_adjustment DECIMAL(10,2) DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_item_id) REFERENCES order_items(order_item_id) ON DELETE CASCADE,
    FOREIGN KEY (modifier_id) REFERENCES modifiers(modifier_id) ON DELETE RESTRICT,
    FOREIGN KEY (option_id) REFERENCES modifier_options(option_id) ON DELETE RESTRICT,
    INDEX idx_order_item (order_item_id),
    INDEX idx_modifier (modifier_id),
    INDEX idx_option (option_id)
) ENGINE=InnoDB;

-- =====================================================
-- ORDER DISCOUNTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS order_discounts (
    order_discount_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    discount_id INT NOT NULL,
    discount_amount DECIMAL(10,2) NOT NULL,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    applied_by INT,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (discount_id) REFERENCES discounts(discount_id) ON DELETE RESTRICT,
    FOREIGN KEY (applied_by) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_order (order_id),
    INDEX idx_discount (discount_id),
    INDEX idx_applied_by (applied_by)
) ENGINE=InnoDB;

-- =====================================================
-- PAYMENTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    payment_method ENUM('cash', 'credit_card', 'debit_card', 'gift_card', 'mobile_payment', 'split') NOT NULL,
    amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
    tip_amount DECIMAL(10,2) DEFAULT 0,
    payment_reference VARCHAR(100), -- Card last 4 digits, transaction ID, etc.
    payment_status ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'completed',
    processed_by INT,
    processed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    refunded_amount DECIMAL(10,2) DEFAULT 0,
    refund_reason VARCHAR(255),
    refunded_by INT,
    refunded_at DATETIME,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE RESTRICT,
    FOREIGN KEY (processed_by) REFERENCES users(user_id) ON DELETE SET NULL,
    FOREIGN KEY (refunded_by) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_order (order_id),
    INDEX idx_method (payment_method),
    INDEX idx_status (payment_status),
    INDEX idx_processed_by (processed_by),
    INDEX idx_processed_at (processed_at)
) ENGINE=InnoDB;

-- =====================================================
-- ORDER SPLITS TABLE (for split bills)
-- =====================================================
CREATE TABLE IF NOT EXISTS order_splits (
    split_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    customer_name VARCHAR(100),
    customer_id INT,
    split_amount DECIMAL(10,2) NOT NULL,
    payment_id INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE SET NULL,
    FOREIGN KEY (payment_id) REFERENCES payments(payment_id) ON DELETE SET NULL,
    INDEX idx_order (order_id),
    INDEX idx_customer (customer_id),
    INDEX idx_payment (payment_id)
) ENGINE=InnoDB;

-- =====================================================
-- INVENTORY TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS inventory (
    inventory_id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    current_stock DECIMAL(10,2) DEFAULT 0,
    min_stock_level DECIMAL(10,2) DEFAULT 0,
    max_stock_level DECIMAL(10,2),
    unit_of_measure VARCHAR(20) DEFAULT 'pieces',
    location_id INT,
    last_updated DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES menu_items(item_id) ON DELETE CASCADE,
    FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
    INDEX idx_item (item_id),
    INDEX idx_location (location_id),
    INDEX idx_stock_level (current_stock, min_stock_level)
) ENGINE=InnoDB;

-- =====================================================
-- INVENTORY TRANSACTIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS inventory_transactions (
    transaction_id INT AUTO_INCREMENT PRIMARY KEY,
    inventory_id INT NOT NULL,
    transaction_type ENUM('purchase', 'sale', 'adjustment', 'waste', 'transfer') NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    previous_stock DECIMAL(10,2),
    new_stock DECIMAL(10,2),
    reference_id INT, -- Order ID, purchase order ID, etc.
    reference_type VARCHAR(50), -- 'order', 'purchase_order', etc.
    notes TEXT,
    created_by INT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inventory_id) REFERENCES inventory(inventory_id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_inventory (inventory_id),
    INDEX idx_type (transaction_type),
    INDEX idx_created_by (created_by),
    INDEX idx_created_at (created_at),
    INDEX idx_reference (reference_id, reference_type)
) ENGINE=InnoDB;

-- =====================================================
-- QUEUE TABLE (enhanced)
-- =====================================================
CREATE TABLE IF NOT EXISTS queue (
    queue_id INT AUTO_INCREMENT PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL,
    party_size INT DEFAULT 1,
    phone VARCHAR(20),
    email VARCHAR(100),
    estimated_wait INT DEFAULT 0,
    status ENUM('waiting', 'notified', 'seated', 'cancelled', 'no_show') DEFAULT 'waiting',
    queued_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    notified_at DATETIME,
    seated_at DATETIME,
    table_id INT,
    user_id INT NOT NULL,
    location_id INT,
    notes TEXT,
    FOREIGN KEY (table_id) REFERENCES tables(table_id) ON DELETE SET NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
    FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
    INDEX idx_status (status),
    INDEX idx_queued_at (queued_at),
    INDEX idx_table (table_id),
    INDEX idx_user (user_id),
    INDEX idx_location (location_id)
) ENGINE=InnoDB;

-- =====================================================
-- DAILY EARNINGS TABLE (enhanced)
-- =====================================================
CREATE TABLE IF NOT EXISTS daily_earnings (
    earnings_id INT AUTO_INCREMENT PRIMARY KEY,
    location_id INT,
    date DATE NOT NULL,
    total_orders INT DEFAULT 0,
    total_customers INT DEFAULT 0,
    gross_sales DECIMAL(12,2) DEFAULT 0.00,
    discounts DECIMAL(12,2) DEFAULT 0.00,
    net_sales DECIMAL(12,2) DEFAULT 0.00,
    tax_collected DECIMAL(12,2) DEFAULT 0.00,
    tips DECIMAL(12,2) DEFAULT 0.00,
    refunds DECIMAL(12,2) DEFAULT 0.00,
    voids DECIMAL(12,2) DEFAULT 0.00,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
    UNIQUE KEY unique_location_date (location_id, date),
    INDEX idx_date (date),
    INDEX idx_location (location_id),
    INDEX idx_location_date (location_id, date)
) ENGINE=InnoDB;

-- =====================================================
-- AUDIT LOG TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS audit_log (
    audit_id INT AUTO_INCREMENT PRIMARY KEY,
    table_name VARCHAR(50) NOT NULL,
    record_id INT NOT NULL,
    action ENUM('INSERT', 'UPDATE', 'DELETE') NOT NULL,
    old_values JSON,
    new_values JSON,
    changed_by INT,
    changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45),
    user_agent TEXT,
    FOREIGN KEY (changed_by) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_table_record (table_name, record_id),
    INDEX idx_action (action),
    INDEX idx_changed_by (changed_by),
    INDEX idx_changed_at (changed_at)
) ENGINE=InnoDB;</content>
<parameter name="filePath">c:\Users\De Angel\Searches\Documents\Jeff\Restaurant Management System-20260428T021333Z-3-001\Restaurant Management System\database\restohub_db_v2.sql