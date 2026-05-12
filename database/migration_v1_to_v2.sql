-- =====================================================
-- MIGRATION SCRIPT: Upgrade from v1.0 to v2.0
-- Safe migration that preserves existing data
-- =====================================================

USE restohub_db;

-- =====================================================
-- STEP 1: CREATE NEW TABLES (safe, no data conflicts)
-- =====================================================

-- Locations table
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

-- Categories table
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

-- Item price history table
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

-- Modifiers table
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

-- Modifier options table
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

-- Item modifiers assignment table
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

-- Taxes table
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

-- Discounts table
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

-- Customers table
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
-- STEP 2: ALTER EXISTING TABLES (safe column additions)
-- =====================================================

-- Add new columns to users table
ALTER TABLE users
ADD COLUMN location_id INT AFTER role,
ADD COLUMN first_name VARCHAR(50) AFTER location_id,
ADD COLUMN last_name VARCHAR(50) AFTER first_name,
ADD COLUMN email VARCHAR(100) AFTER last_name,
ADD COLUMN phone VARCHAR(20) AFTER email,
ADD COLUMN hire_date DATE AFTER phone,
ADD COLUMN created_by INT AFTER hire_date,
ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at,
ADD FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
ADD FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL,
ADD INDEX idx_location (location_id),
ADD INDEX idx_created_at (created_at);

-- Add new columns to menu_items table
ALTER TABLE menu_items
ADD COLUMN item_code VARCHAR(20) AFTER item_id,
ADD COLUMN description TEXT AFTER name,
ADD COLUMN category_id INT AFTER description,
ADD COLUMN cost_price DECIMAL(10,2) DEFAULT 0 CHECK (cost_price >= 0) AFTER base_price,
ADD COLUMN prep_time_minutes INT DEFAULT 0 AFTER cost_price,
ADD COLUMN calories INT AFTER prep_time_minutes,
ADD COLUMN allergens TEXT AFTER calories,
ADD COLUMN dietary_info TEXT AFTER allergens,
ADD COLUMN location_id INT AFTER dietary_info,
ADD COLUMN created_by INT AFTER location_id,
ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at,
ADD COLUMN is_deleted BOOLEAN DEFAULT FALSE AFTER updated_at,
ADD FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE SET NULL,
ADD FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
ADD FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL,
ADD INDEX idx_location (location_id),
ADD INDEX idx_deleted (is_deleted),
ADD INDEX idx_item_code (item_code);

-- Rename price to base_price in menu_items
ALTER TABLE menu_items CHANGE price base_price DECIMAL(10,2) NOT NULL;

-- Add new columns to tables table
ALTER TABLE tables
ADD COLUMN section VARCHAR(50) AFTER capacity,
ADD COLUMN location_id INT AFTER occupied_at,
ADD COLUMN is_active BOOLEAN DEFAULT TRUE AFTER location_id,
ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP AFTER is_active,
ADD FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
ADD INDEX idx_location (location_id),
ADD INDEX idx_active (is_active);

-- Add new columns to orders table
ALTER TABLE orders
ADD COLUMN order_number VARCHAR(20) AFTER receipt_id,
ADD COLUMN customer_id INT AFTER order_number,
ADD COLUMN order_type ENUM('dine_in', 'takeout', 'delivery', 'drive_thru') DEFAULT 'dine_in' AFTER party_size,
ADD COLUMN tax_amount DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER subtotal,
ADD COLUMN discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER tax_amount,
ADD COLUMN tip_amount DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER discount_amount,
ADD COLUMN notes TEXT AFTER tip_amount,
ADD COLUMN estimated_ready_time DATETIME AFTER order_time,
ADD COLUMN actual_ready_time DATETIME AFTER estimated_ready_time,
ADD COLUMN location_id INT AFTER actual_ready_time,
ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at,
ADD FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE SET NULL,
ADD FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
ADD INDEX idx_order_number (order_number),
ADD INDEX idx_customer (customer_id),
ADD INDEX idx_order_type (order_type),
ADD INDEX idx_location (location_id),
ADD INDEX idx_location_date (location_id, order_date);

-- Add new columns to order_items table
ALTER TABLE order_items
ADD COLUMN notes TEXT AFTER line_total,
ADD COLUMN status ENUM('active', 'voided', 'refunded') DEFAULT 'active' AFTER notes,
ADD COLUMN void_reason VARCHAR(255) AFTER status,
ADD COLUMN voided_by INT AFTER void_reason,
ADD COLUMN voided_at DATETIME AFTER voided_by,
ADD FOREIGN KEY (voided_by) REFERENCES users(user_id) ON DELETE SET NULL,
ADD INDEX idx_status (status),
ADD INDEX idx_voided_by (voided_by);

-- Change foreign key from CASCADE to RESTRICT for data preservation
ALTER TABLE order_items DROP FOREIGN KEY order_items_ibfk_1;
ALTER TABLE order_items ADD CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE RESTRICT;

ALTER TABLE order_items DROP FOREIGN KEY order_items_ibfk_2;
ALTER TABLE order_items ADD CONSTRAINT fk_order_items_item FOREIGN KEY (item_id) REFERENCES menu_items(item_id) ON DELETE RESTRICT;

-- Add new columns to queue table
ALTER TABLE queue
ADD COLUMN email VARCHAR(100) AFTER phone,
ADD COLUMN notified_at DATETIME AFTER queued_at,
ADD COLUMN location_id INT AFTER user_id,
ADD COLUMN notes TEXT AFTER location_id,
ADD FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
ADD INDEX idx_location (location_id);

-- Enhance daily_earnings table
ALTER TABLE daily_earnings
ADD COLUMN location_id INT AFTER earnings_id,
ADD COLUMN gross_sales DECIMAL(12,2) DEFAULT 0.00 AFTER total_customers,
ADD COLUMN discounts DECIMAL(12,2) DEFAULT 0.00 AFTER gross_sales,
ADD COLUMN tax_collected DECIMAL(12,2) DEFAULT 0.00 AFTER discounts,
ADD COLUMN refunds DECIMAL(12,2) DEFAULT 0.00 AFTER tips,
ADD COLUMN voids DECIMAL(12,2) DEFAULT 0.00 AFTER refunds,
ADD FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL,
DROP INDEX idx_date,
ADD UNIQUE KEY unique_location_date (location_id, date),
ADD INDEX idx_location (location_id),
ADD INDEX idx_location_date (location_id, date);

-- =====================================================
-- STEP 3: CREATE NEW TABLES FOR ENHANCED FEATURES
-- =====================================================

-- Order item modifiers table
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

-- Order discounts table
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

-- Payments table
CREATE TABLE IF NOT EXISTS payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    payment_method ENUM('cash', 'credit_card', 'debit_card', 'gift_card', 'mobile_payment', 'split') NOT NULL,
    amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
    tip_amount DECIMAL(10,2) DEFAULT 0,
    payment_reference VARCHAR(100),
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

-- Order splits table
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

-- Inventory table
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

-- Inventory transactions table
CREATE TABLE IF NOT EXISTS inventory_transactions (
    transaction_id INT AUTO_INCREMENT PRIMARY KEY,
    inventory_id INT NOT NULL,
    transaction_type ENUM('purchase', 'sale', 'adjustment', 'waste', 'transfer') NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    previous_stock DECIMAL(10,2),
    new_stock DECIMAL(10,2),
    reference_id INT,
    reference_type VARCHAR(50),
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

-- Audit log table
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
) ENGINE=InnoDB;

-- =====================================================
-- STEP 4: DATA MIGRATION (populate new tables with existing data)
-- =====================================================

-- Insert default location
INSERT INTO locations (location_name, address, phone) VALUES
('Main Restaurant', '123 Main St, City, State', '+1-555-0123');

-- Migrate existing categories from menu_items to categories table
INSERT INTO categories (category_name, is_active)
SELECT DISTINCT category, TRUE FROM menu_items WHERE category IS NOT NULL AND category != ''
ON DUPLICATE KEY UPDATE category_name = category_name;

-- Update menu_items to use category_id
UPDATE menu_items mi
JOIN categories c ON mi.category = c.category_name
SET mi.category_id = c.category_id;

-- Migrate existing sizes and flavors to new modifier system
-- This is complex, so we'll create basic modifiers for existing data

-- Insert size modifier
INSERT INTO modifiers (modifier_name, modifier_type, location_id) VALUES
('Size', 'size', 1);

-- Insert flavor modifier
INSERT INTO modifiers (modifier_name, modifier_type, location_id) VALUES
('Flavor', 'flavor', 1);

-- Migrate existing JSON sizes to modifier options
INSERT INTO modifier_options (modifier_id, option_name, price_adjustment)
SELECT 1, JSON_UNQUOTE(JSON_KEYS(sizes_json)), JSON_EXTRACT(sizes_json, CONCAT('$."', JSON_UNQUOTE(JSON_KEYS(sizes_json)), '"')))
FROM menu_items
WHERE sizes_json IS NOT NULL AND sizes_json != 'null'
GROUP BY item_id;

-- Migrate existing JSON flavors to modifier options
INSERT INTO modifier_options (modifier_id, option_name, price_adjustment)
SELECT 2, flavor, 0
FROM (
    SELECT item_id, JSON_UNQUOTE(JSON_EXTRACT(flavors_json, CONCAT('$[', nums.n, ']'))) as flavor
    FROM menu_items
    CROSS JOIN (
        SELECT 0 as n UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5
    ) nums
    WHERE flavors_json IS NOT NULL AND flavors_json != 'null'
      AND JSON_EXTRACT(flavors_json, CONCAT('$[', nums.n, ']')) IS NOT NULL
) as flavors;

-- Assign modifiers to items that had sizes/flavors
INSERT INTO item_modifiers (item_id, modifier_id, min_selections, max_selections)
SELECT DISTINCT mi.item_id, 1, 1, 1
FROM menu_items mi
WHERE mi.sizes_json IS NOT NULL AND mi.sizes_json != 'null';

INSERT INTO item_modifiers (item_id, modifier_id, min_selections, max_selections)
SELECT DISTINCT mi.item_id, 2, 1, 1
FROM menu_items mi
WHERE mi.flavors_json IS NOT NULL AND mi.flavors_json != 'null';

-- Insert default tax
INSERT INTO taxes (tax_name, tax_rate, applies_to, location_id) VALUES
('Sales Tax', 0.08, 'all', 1);

-- Update existing tables with location_id = 1
UPDATE users SET location_id = 1 WHERE location_id IS NULL;
UPDATE menu_items SET location_id = 1 WHERE location_id IS NULL;
UPDATE tables SET location_id = 1 WHERE location_id IS NULL;
UPDATE orders SET location_id = 1 WHERE location_id IS NULL;
UPDATE queue SET location_id = 1 WHERE location_id IS NULL;

-- =====================================================
-- STEP 5: CREATE TRIGGERS AND PROCEDURES
-- =====================================================

DELIMITER //

-- Trigger to update item price history
CREATE TRIGGER trg_item_price_update AFTER UPDATE ON menu_items
FOR EACH ROW
BEGIN
    IF OLD.base_price != NEW.base_price THEN
        INSERT INTO item_price_history (item_id, old_price, new_price, changed_by, change_reason)
        VALUES (NEW.item_id, OLD.base_price, NEW.base_price, NEW.updated_by, 'Menu item price update');
    END IF;
END //

-- Trigger to update daily earnings when orders are inserted/updated
CREATE TRIGGER trg_order_earnings_insert AFTER INSERT ON orders
FOR EACH ROW
BEGIN
    INSERT INTO daily_earnings (location_id, date, total_orders, total_customers, gross_sales, net_sales, tax_collected, tips)
    VALUES (NEW.location_id, NEW.order_date, 1, NEW.party_size, NEW.subtotal + NEW.tax_amount, NEW.total, NEW.tax_amount, NEW.tip_amount)
    ON DUPLICATE KEY UPDATE
        total_orders = total_orders + 1,
        total_customers = total_customers + NEW.party_size,
        gross_sales = gross_sales + (NEW.subtotal + NEW.tax_amount),
        net_sales = net_sales + NEW.total,
        tax_collected = tax_collected + NEW.tax_amount,
        tips = tips + NEW.tip_amount;
END //

-- Trigger to update daily earnings when orders are updated
CREATE TRIGGER trg_order_earnings_update AFTER UPDATE ON orders
FOR EACH ROW
BEGIN
    IF OLD.status != NEW.status AND NEW.status IN ('paid', 'cancelled', 'refunded') THEN
        CASE NEW.status
            WHEN 'cancelled' THEN
                UPDATE daily_earnings SET
                    total_orders = total_orders - 1,
                    total_customers = total_customers - OLD.party_size,
                    gross_sales = gross_sales - (OLD.subtotal + OLD.tax_amount),
                    net_sales = net_sales - OLD.total,
                    tax_collected = tax_collected - OLD.tax_amount,
                    tips = tips - OLD.tip_amount,
                    voids = voids + OLD.total
                WHERE location_id = OLD.location_id AND date = OLD.order_date;
            WHEN 'refunded' THEN
                UPDATE daily_earnings SET
                    refunds = refunds + OLD.total
                WHERE location_id = OLD.location_id AND date = OLD.order_date;
        END CASE;
    END IF;
END //

-- Trigger for audit logging
CREATE TRIGGER trg_audit_orders AFTER UPDATE ON orders
FOR EACH ROW
BEGIN
    INSERT INTO audit_log (table_name, record_id, action, old_values, new_values, changed_by)
    VALUES ('orders', NEW.order_id, 'UPDATE',
            JSON_OBJECT('status', OLD.status, 'total', OLD.total),
            JSON_OBJECT('status', NEW.status, 'total', NEW.total),
            NEW.updated_by);
END //

DELIMITER ;

-- =====================================================
-- STEP 6: UPDATE EXISTING DATA (optional cleanup)
-- =====================================================

-- Mark all existing orders as 'paid' if they were 'Seated' (assuming migration from old system)
UPDATE orders SET status = 'paid' WHERE status = 'Seated';

-- Update order_items line_total if not set (for existing data)
UPDATE order_items SET line_total = unit_price * quantity WHERE line_total = 0 OR line_total IS NULL;

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================

-- Note: After running this migration, you should:
-- 1. Test all existing functionality
-- 2. Update your Flask application code to use the new schema
-- 3. Remove or deprecate old JSON columns (sizes_json, flavors_json) once new system is working
-- 4. Update frontend to use new modifier system
-- 5. Implement inventory management features