-- =====================================================
-- EXAMPLE SQL STATEMENTS FOR PRODUCTION POS SYSTEM
-- =====================================================

USE restohub_db;

-- =====================================================
-- EXAMPLE INSERT STATEMENTS
-- =====================================================

-- 1. Create a new location
INSERT INTO locations (location_name, address, phone, timezone)
VALUES ('Downtown Branch', '456 Main St, Downtown', '+1-555-0124', 'America/New_York');

-- 2. Create categories
INSERT INTO categories (category_name, description, display_order)
VALUES
('Appetizers', 'Small plates and starters', 1),
('Main Courses', 'Primary meal items', 2),
('Beverages', 'Drinks and refreshments', 3),
('Desserts', 'Sweet treats and desserts', 4);

-- 3. Create menu items
INSERT INTO menu_items (
    item_code, name, description, category_id, base_price,
    is_taxable, cost_price, prep_time_minutes, location_id
) VALUES
('BURG01', 'Classic Burger', 'Beef patty with lettuce, tomato, and special sauce', 2, 120.00,
 TRUE, 45.00, 15, 1),
('FRIES01', 'French Fries', 'Crispy golden fries', 1, 80.00,
 TRUE, 15.00, 5, 1),
('PIZZA01', 'Margherita Pizza', 'Fresh mozzarella, tomato sauce, and basil', 2, 280.00,
 TRUE, 85.00, 20, 1);

-- 4. Create modifiers and options
INSERT INTO modifiers (modifier_name, modifier_type, location_id)
VALUES ('Size', 'size', 1), ('Flavor', 'flavor', 1), ('Add-ons', 'add_on', 1);

INSERT INTO modifier_options (modifier_id, option_name, price_adjustment, display_order)
VALUES
(1, 'Small', -30.00, 1),
(1, 'Medium', 0.00, 2),
(1, 'Large', 70.00, 3),
(2, 'Pepperoni', 50.00, 1),
(2, 'Mushrooms', 30.00, 2),
(2, 'Extra Cheese', 40.00, 3),
(3, 'Bacon', 60.00, 1),
(3, 'Avocado', 45.00, 2);

-- 5. Assign modifiers to items
INSERT INTO item_modifiers (item_id, modifier_id, is_required, min_selections, max_selections)
VALUES
(3, 1, TRUE, 1, 1),  -- Pizza requires size selection
(3, 2, FALSE, 0, 3), -- Pizza can have up to 3 flavors
(1, 3, FALSE, 0, 2); -- Burger can have up to 2 add-ons

-- 6. Create taxes
INSERT INTO taxes (tax_name, tax_rate, applies_to, location_id)
VALUES
('Sales Tax', 0.0825, 'all', 1),
('Alcohol Tax', 0.15, 'alcohol', 1);

-- 7. Create discounts
INSERT INTO discounts (discount_code, discount_name, discount_type, discount_value, min_order_amount, valid_from, valid_until, location_id)
VALUES
('WELCOME10', 'Welcome Discount', 'percentage', 10.00, 100.00, '2024-01-01', '2024-12-31', 1),
('HAPPYHOUR', 'Happy Hour Special', 'percentage', 25.00, 50.00, '2024-01-01', '2024-12-31', 1);

-- 8. Create customer
INSERT INTO customers (first_name, last_name, email, phone, loyalty_points)
VALUES ('John', 'Doe', 'john.doe@email.com', '+1-555-0199', 150);

-- 9. Create inventory records
INSERT INTO inventory (item_id, current_stock, min_stock_level, max_stock_level, unit_of_measure, location_id)
VALUES
(1, 50, 10, 100, 'pieces', 1),
(2, 200, 50, 300, 'servings', 1),
(3, 25, 5, 50, 'pies', 1);

-- =====================================================
-- EXAMPLE ORDER CREATION TRANSACTION
-- =====================================================

START TRANSACTION;

-- Generate order number
SET @order_number = CONCAT(DATE_FORMAT(NOW(), '%Y%m%d'), '-',
    LPAD((SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(order_number, '-', -1) AS UNSIGNED)), 0) + 1
          FROM orders WHERE order_date = CURDATE() AND location_id = 1), 4, '0'));

-- Insert order
INSERT INTO orders (
    receipt_id, order_number, customer_id, user_id, table_id,
    party_size, order_type, status, subtotal, tax_amount,
    discount_amount, total, order_date, order_time, location_id
) VALUES (
    'RCP-1703123456789-ABC12', @order_number, 1, 1, 5,
    2, 'dine_in', 'pending', 480.00, 39.60,
    0.00, 519.60, CURDATE(), CURTIME(), 1
);

SET @order_id = LAST_INSERT_ID();

-- Insert order items
INSERT INTO order_items (order_id, item_id, quantity, unit_price, line_total, notes)
VALUES
(@order_id, 1, 2, 120.00, 240.00, 'Medium rare'),
(@order_id, 2, 1, 80.00, 80.00, NULL),
(@order_id, 3, 1, 280.00, 280.00, NULL);

-- Insert modifiers for pizza
INSERT INTO order_item_modifiers (order_item_id, modifier_id, option_id, price_adjustment)
SELECT
    (SELECT order_item_id FROM order_items WHERE order_id = @order_id AND item_id = 3),
    1, -- Size modifier
    (SELECT option_id FROM modifier_options WHERE modifier_id = 1 AND option_name = 'Large'),
    70.00;

INSERT INTO order_item_modifiers (order_item_id, modifier_id, option_id, price_adjustment)
SELECT
    (SELECT order_item_id FROM order_items WHERE order_id = @order_id AND item_id = 3),
    2, -- Flavor modifier
    (SELECT option_id FROM modifier_options WHERE modifier_id = 2 AND option_name = 'Pepperoni'),
    50.00;

-- Insert modifiers for burger add-ons
INSERT INTO order_item_modifiers (order_item_id, modifier_id, option_id, price_adjustment)
SELECT
    (SELECT order_item_id FROM order_items WHERE order_id = @order_id AND item_id = 1 LIMIT 1),
    3, -- Add-on modifier
    (SELECT option_id FROM modifier_options WHERE modifier_id = 3 AND option_name = 'Bacon'),
    60.00;

-- Update inventory
UPDATE inventory SET current_stock = current_stock - 2, last_updated = NOW()
WHERE item_id = 1 AND location_id = 1;

UPDATE inventory SET current_stock = current_stock - 1, last_updated = NOW()
WHERE item_id = 2 AND location_id = 1;

UPDATE inventory SET current_stock = current_stock - 1, last_updated = NOW()
WHERE item_id = 3 AND location_id = 1;

-- Log inventory transactions
INSERT INTO inventory_transactions (inventory_id, transaction_type, quantity, reference_id, reference_type, created_by)
SELECT inventory_id, 'sale', -2, @order_id, 'order', 1 FROM inventory WHERE item_id = 1 AND location_id = 1;

INSERT INTO inventory_transactions (inventory_id, transaction_type, quantity, reference_id, reference_type, created_by)
SELECT inventory_id, 'sale', -1, @order_id, 'order', 1 FROM inventory WHERE item_id = 2 AND location_id = 1;

INSERT INTO inventory_transactions (inventory_id, transaction_type, quantity, reference_id, reference_type, created_by)
SELECT inventory_id, 'sale', -1, @order_id, 'order', 1 FROM inventory WHERE item_id = 3 AND location_id = 1;

-- Insert payment
INSERT INTO payments (order_id, payment_method, amount, tip_amount, processed_by)
VALUES (@order_id, 'credit_card', 519.60, 20.00, 1);

-- Update table status
UPDATE tables SET is_occupied = TRUE, current_order_id = @order_id, occupied_at = NOW()
WHERE table_id = 5;

-- Update customer loyalty
UPDATE customers SET
    total_orders = total_orders + 1,
    total_spent = total_spent + 519.60,
    last_visit = NOW(),
    loyalty_points = loyalty_points + 51  -- 1 point per $10 spent
WHERE customer_id = 1;

COMMIT;

-- =====================================================
-- EXAMPLE SELECT QUERIES FOR RECEIPT RECONSTRUCTION
-- =====================================================

-- 1. Complete receipt reconstruction by order_id
SELECT
    o.order_id,
    o.receipt_id,
    o.order_number,
    o.order_date,
    o.order_time,
    CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
    c.email AS customer_email,
    u.username AS server_name,
    t.table_name,
    o.party_size,
    o.order_type,
    o.status,
    o.subtotal,
    o.tax_amount,
    o.discount_amount,
    o.tip_amount,
    o.total,
    o.notes
FROM orders o
LEFT JOIN customers c ON o.customer_id = c.customer_id
JOIN users u ON o.user_id = u.user_id
LEFT JOIN tables t ON o.table_id = t.table_id
WHERE o.order_id = 1;

-- 2. Get all items for a receipt with modifiers
SELECT
    oi.order_item_id,
    mi.name AS item_name,
    oi.quantity,
    oi.unit_price,
    oi.line_total,
    oi.notes,
    GROUP_CONCAT(
        CONCAT(m.modifier_name, ': ', mo.option_name,
               IF(oim.price_adjustment != 0, CONCAT(' (+', oim.price_adjustment, ')'), ''))
        SEPARATOR '; '
    ) AS modifiers
FROM order_items oi
JOIN menu_items mi ON oi.item_id = mi.item_id
LEFT JOIN order_item_modifiers oim ON oi.order_item_id = oim.order_item_id
LEFT JOIN modifiers m ON oim.modifier_id = m.modifier_id
LEFT JOIN modifier_options mo ON oim.option_id = mo.option_id
WHERE oi.order_id = 1 AND oi.status = 'active'
GROUP BY oi.order_item_id
ORDER BY oi.order_item_id;

-- 3. Get discounts applied to order
SELECT
    d.discount_name,
    d.discount_type,
    od.discount_amount
FROM order_discounts od
JOIN discounts d ON od.discount_id = d.discount_id
WHERE od.order_id = 1;

-- 4. Get payment information
SELECT
    payment_method,
    amount,
    tip_amount,
    payment_reference,
    payment_status,
    processed_at
FROM payments
WHERE order_id = 1
ORDER BY processed_at;

-- 5. Complete receipt as JSON (for API responses)
SELECT
    JSON_OBJECT(
        'order', JSON_OBJECT(
            'order_id', o.order_id,
            'receipt_id', o.receipt_id,
            'order_number', o.order_number,
            'customer', JSON_OBJECT(
                'name', CONCAT(c.first_name, ' ', c.last_name),
                'email', c.email
            ),
            'server', u.username,
            'table', t.table_name,
            'order_type', o.order_type,
            'status', o.status,
            'totals', JSON_OBJECT(
                'subtotal', o.subtotal,
                'tax_amount', o.tax_amount,
                'discount_amount', o.discount_amount,
                'tip_amount', o.tip_amount,
                'total', o.total
            ),
            'timestamps', JSON_OBJECT(
                'order_date', o.order_date,
                'order_time', o.order_time,
                'created_at', o.created_at
            )
        ),
        'items', (
            SELECT JSON_ARRAYAGG(
                JSON_OBJECT(
                    'item_name', mi.name,
                    'quantity', oi.quantity,
                    'unit_price', oi.unit_price,
                    'line_total', oi.line_total,
                    'modifiers', COALESCE((
                        SELECT JSON_ARRAYAGG(
                            JSON_OBJECT(
                                'modifier', m.modifier_name,
                                'option', mo.option_name,
                                'price_adjustment', oim.price_adjustment
                            )
                        )
                        FROM order_item_modifiers oim
                        JOIN modifiers m ON oim.modifier_id = m.modifier_id
                        JOIN modifier_options mo ON oim.option_id = mo.option_id
                        WHERE oim.order_item_id = oi.order_item_id
                    ), JSON_ARRAY())
                )
            )
            FROM order_items oi
            JOIN menu_items mi ON oi.item_id = mi.item_id
            WHERE oi.order_id = o.order_id AND oi.status = 'active'
        ),
        'discounts', COALESCE((
            SELECT JSON_ARRAYAGG(
                JSON_OBJECT(
                    'name', d.discount_name,
                    'amount', od.discount_amount
                )
            )
            FROM order_discounts od
            JOIN discounts d ON od.discount_id = d.discount_id
            WHERE od.order_id = o.order_id
        ), JSON_ARRAY()),
        'payments', COALESCE((
            SELECT JSON_ARRAYAGG(
                JSON_OBJECT(
                    'method', p.payment_method,
                    'amount', p.amount,
                    'tip', p.tip_amount,
                    'status', p.payment_status
                )
            )
            FROM payments p
            WHERE p.order_id = o.order_id
        ), JSON_ARRAY())
    ) AS complete_receipt
FROM orders o
LEFT JOIN customers c ON o.customer_id = c.customer_id
JOIN users u ON o.user_id = u.user_id
LEFT JOIN tables t ON o.table_id = t.table_id
WHERE o.order_id = 1;

-- =====================================================
-- ANALYTICS QUERIES
-- =====================================================

-- 1. Daily sales summary
SELECT
    date,
    total_orders,
    total_customers,
    gross_sales,
    discounts,
    net_sales,
    tax_collected,
    tips,
    refunds,
    voids,
    ROUND(net_sales / NULLIF(total_orders, 0), 2) AS avg_order_value,
    ROUND(net_sales / NULLIF(total_customers, 0), 2) AS avg_customer_spend
FROM daily_earnings
WHERE location_id = 1 AND date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
ORDER BY date DESC;

-- 2. Popular items this month
SELECT
    mi.name AS item_name,
    cat.category_name,
    SUM(oi.quantity) AS total_quantity,
    SUM(oi.line_total) AS total_revenue,
    COUNT(DISTINCT oi.order_id) AS order_count,
    ROUND(AVG(oi.unit_price), 2) AS avg_price
FROM order_items oi
JOIN orders o ON oi.order_id = o.order_id
JOIN menu_items mi ON oi.item_id = mi.item_id
LEFT JOIN categories cat ON mi.category_id = cat.category_id
WHERE o.status = 'paid'
  AND o.order_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
  AND oi.status = 'active'
GROUP BY mi.item_id, mi.name, cat.category_name
ORDER BY total_quantity DESC
LIMIT 20;

-- 3. Revenue by hour
SELECT
    HOUR(order_time) AS hour,
    COUNT(*) AS order_count,
    SUM(total) AS total_revenue,
    ROUND(AVG(total), 2) AS avg_order_value
FROM orders
WHERE status = 'paid'
  AND order_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
GROUP BY HOUR(order_time)
ORDER BY hour;

-- 4. Customer frequency analysis
SELECT
    CASE
        WHEN total_orders >= 10 THEN 'VIP (10+)'
        WHEN total_orders >= 5 THEN 'Regular (5-9)'
        WHEN total_orders >= 2 THEN 'Occasional (2-4)'
        ELSE 'New (1)'
    END AS customer_segment,
    COUNT(*) AS customer_count,
    SUM(total_spent) AS total_revenue,
    ROUND(AVG(total_spent), 2) AS avg_spent,
    ROUND(AVG(total_orders), 2) AS avg_orders
FROM customers
WHERE is_active = TRUE
GROUP BY customer_segment
ORDER BY total_revenue DESC;

-- 5. Inventory turnover
SELECT
    mi.name AS item_name,
    i.current_stock,
    i.min_stock_level,
    ABS(SUM(it.quantity)) AS sold_last_30_days,
    ROUND(ABS(SUM(it.quantity)) / NULLIF(i.current_stock, 0), 2) AS turnover_ratio,
    CASE
        WHEN i.current_stock <= i.min_stock_level THEN 'Low Stock'
        WHEN i.current_stock <= i.min_stock_level * 1.5 THEN 'Medium Stock'
        ELSE 'Good Stock'
    END AS stock_status
FROM inventory i
JOIN menu_items mi ON i.item_id = mi.item_id
LEFT JOIN inventory_transactions it ON i.inventory_id = it.inventory_id
    AND it.transaction_type = 'sale'
    AND it.created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
WHERE i.location_id = 1
GROUP BY i.inventory_id, mi.name, i.current_stock, i.min_stock_level
ORDER BY turnover_ratio DESC;

-- =====================================================
-- MAINTENANCE QUERIES
-- =====================================================

-- 1. Clean up old audit logs (keep last 90 days)
DELETE FROM audit_log
WHERE changed_at < DATE_SUB(CURDATE(), INTERVAL 90 DAY);

-- 2. Archive old orders (move to archive table - not implemented)
-- This would require creating archive tables and moving data

-- 3. Update daily earnings for missing dates
INSERT INTO daily_earnings (location_id, date, total_orders, total_customers, gross_sales, net_sales, tax_collected, tips)
SELECT
    1,
    order_date,
    COUNT(*),
    SUM(party_size),
    SUM(subtotal + tax_amount),
    SUM(total),
    SUM(tax_amount),
    SUM(COALESCE(tip_amount, 0))
FROM orders
WHERE location_id = 1
  AND status = 'paid'
  AND order_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
  AND order_date NOT IN (SELECT date FROM daily_earnings WHERE location_id = 1)
GROUP BY order_date
ON DUPLICATE KEY UPDATE
    total_orders = VALUES(total_orders),
    total_customers = VALUES(total_customers),
    gross_sales = VALUES(gross_sales),
    net_sales = VALUES(net_sales),
    tax_collected = VALUES(tax_collected),
    tips = VALUES(tips);

-- 4. Check for data consistency
SELECT 'Order totals mismatch' AS issue,
       COUNT(*) AS count
FROM orders
WHERE ROUND(subtotal + tax_amount - discount_amount + tip_amount, 2) != ROUND(total, 2)

UNION ALL

SELECT 'Order item totals mismatch',
       COUNT(*)
FROM (
    SELECT o.order_id
    FROM orders o
    JOIN order_items oi ON o.order_id = oi.order_id
    WHERE oi.status = 'active'
    GROUP BY o.order_id
    HAVING ROUND(SUM(oi.line_total), 2) != ROUND(o.subtotal, 2)
) t;