-- Migration to create the order_history archive and migrate existing orders

USE restohub_db;

-- Drop foreign keys if they exist to allow migration
SET FOREIGN_KEY_CHECKS = 0;
ALTER TABLE order_history DROP FOREIGN KEY IF EXISTS order_history_ibfk_1;
ALTER TABLE order_history DROP FOREIGN KEY IF EXISTS order_history_ibfk_2;
SET FOREIGN_KEY_CHECKS = 1;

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
    UNIQUE INDEX idx_order_history_order_id (order_id),
    UNIQUE INDEX idx_order_history_receipt_id (receipt_id),
    INDEX idx_order_history_user_id (user_id),
    INDEX idx_order_history_table_id (table_id),
    INDEX idx_order_history_order_status (order_status),
    INDEX idx_order_history_created_at (created_at)
) ENGINE=InnoDB;

INSERT INTO order_history (
    order_id,
    receipt_id,
    user_id,
    table_id,
    customer_name,
    payment_method,
    order_status,
    party_size,
    subtotal,
    tax,
    discount,
    total,
    ordered_items,
    item_count,
    created_at,
    paid_at
)
SELECT
    o.order_id,
    o.receipt_id,
    o.user_id,
    o.table_id,
    NULL AS customer_name,
    'cash' AS payment_method,
    o.status AS order_status,
    o.party_size,
    o.subtotal,
    0.00 AS tax,
    0.00 AS discount,
    o.total,
    CONCAT('[', GROUP_CONCAT(
        JSON_OBJECT(
            'item_id', oi.item_id,
            'name', oi.item_name,
            'quantity', oi.quantity,
            'unit_price', oi.unit_price,
            'size', oi.size,
            'flavor', oi.flavor,
            'subtotal', oi.subtotal
        )
    ), ']') AS ordered_items,
    COALESCE(SUM(oi.quantity), 0) AS item_count,
    o.timestamp AS created_at,
    CASE WHEN o.status = 'Paid' THEN o.timestamp ELSE NULL END AS paid_at
FROM orders o
LEFT JOIN order_items oi ON o.order_id = oi.order_id
GROUP BY o.order_id;
