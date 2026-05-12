# RestoHub Flask Backend
# Python Flask API for Restaurant Management System

from flask import Flask, request, jsonify, session
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from flask_session import Session
from mysql.connector import pooling
from datetime import datetime, date
import uuid
import json
import base64

app = Flask(__name__)

# Configuration
app.config['SECRET_KEY'] = 'restohub-secret-key-2024'
app.config['SESSION_TYPE'] = 'filesystem'
app.config['MYSQL_HOST'] = 'localhost'
app.config['MYSQL_PORT'] = 3306
app.config['MYSQL_USER'] = 'root'
app.config['MYSQL_PASSWORD'] = ''
app.config['MYSQL_DATABASE'] = 'restohub_db'

# Serve static frontend files
import os
from flask import send_from_directory

# Get the project root directory (parent of backend folder)
project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
frontend_root = project_root

@app.route('/')
def serve_frontend():
    return send_from_directory(frontend_root, 'index.html')

@app.route('/api')
def api_index():
    return jsonify({
        'message': 'RestoHub API is running',
        'version': '1.0.0'
    })

# Health check endpoint
@app.route('/api/health')
def health():
    return jsonify({'status': 'healthy', 'database': db_pool is not None})

@app.route('/static/<path:filename>')
def serve_static(filename):
    return send_from_directory(frontend_root, filename)

@app.route('/<path:filename>')
def static_files(filename):
    return send_from_directory(frontend_root, filename)

# Initialize extensions
CORS(app, supports_credentials=True, resources={r"/api/*": {"origins": ["http://localhost:5000", "http://127.0.0.1:5000", "null"]}})
bcrypt = Bcrypt(app)
Session(app)

# MySQL Connection Pool - increased pool size for better concurrency
db_config = {
    'host': 'localhost',
    'port': 3306,
    'user': 'root',
    'password': '',
    'database': 'restohub_db',
    'pool_name': 'restohub_pool',
    'pool_size': 10,  # Increased from 5 to 10 for better concurrency
    'pool_reset_session': True,
    'connect_timeout': 10
}

try:
    db_pool = pooling.MySQLConnectionPool(**db_config)
    print("[OK] Database connection pool created successfully")
except Exception as e:
    print(f"[ERROR] Database connection error: {e}")
    db_pool = None

# In-memory menu cache with TTL
menu_cache = {
    'data': None,
    'timestamp': 0
}
MENU_CACHE_TTL = 30  # Cache menu for 30 seconds

def get_db_connection():
    """Get database connection from pool"""
    if db_pool:
        try:
            return db_pool.get_connection()
        except Exception as e:
            print(f"Connection pool error: {e}")
    return None

def _parse_json_field(json_str):
    """Safely parse JSON string, return None if invalid or empty"""
    if not json_str:
        return None
    try:
        return json.loads(json_str)
    except (json.JSONDecodeError, TypeError):
        return None

def _transform_menu_item(item):
    """Transform a menu item row from database to API response"""
    import base64
    
    result = {
        'item_id': item['item_id'],
        'name': item['name'],
        'price': float(item['base_price']) if item.get('base_price') else 0,
        'category': item['category'],
        'image_path': item.get('image_path'),
        'has_sizes': bool(item.get('has_sizes')),
        'has_flavors': bool(item.get('has_flavors')),
        'sizes': None,
        'flavors': None,
        'image_url': None
    }
    
    # Return stored image as base64 data URL if available
    if item.get('image_data'):
        mime_type = item.get('image_mime_type', 'image/jpeg')
        b64_image = base64.b64encode(item['image_data']).decode('utf-8')
        result['image_url'] = f"data:{mime_type};base64,{b64_image}"
    
    # Only parse JSON when actually present
    if item.get('sizes_json'):
        result['sizes'] = _parse_json_field(item['sizes_json'])
    if item.get('flavors_json'):
        result['flavors'] = _parse_json_field(item['flavors_json'])
    
    return result


def _normalize_order_item(item):
    if not isinstance(item, dict):
        return item

    normalized = dict(item)
    normalized['name'] = normalized.get('name') or normalized.get('item_name') or normalized.get('itemName') or ''
    normalized['qty'] = int(normalized.get('qty') or normalized.get('quantity') or normalized.get('amount') or 1)
    normalized['quantity'] = normalized['qty']
    normalized['unit_price'] = float(normalized.get('unit_price') or normalized.get('price') or 0)
    normalized['price'] = normalized['unit_price']
    normalized['subtotal'] = float(normalized.get('subtotal') or normalized.get('sub_total') or (normalized['unit_price'] * normalized['qty']))
    normalized['item_id'] = normalized.get('item_id') or normalized.get('itemId')
    normalized['size'] = normalized.get('size')
    normalized['flavor'] = normalized.get('flavor')

    return normalized


def _normalize_order_items(items):
    if not isinstance(items, list):
        return []
    return [_normalize_order_item(item) for item in items]


def _get_open_table_session(cursor, table_id):
    cursor.execute(
        "SELECT session_id FROM table_sessions WHERE table_id = %s AND session_status = 'Open' ORDER BY opened_at DESC LIMIT 1",
        (table_id,)
    )
    row = cursor.fetchone()
    return row[0] if row else None


def _create_table_session(cursor, table_id, queue_id=None, user_id=None):
    cursor.execute(
        "INSERT INTO table_sessions (table_id, queue_id, opened_by) VALUES (%s, %s, %s)",
        (table_id, queue_id, user_id)
    )
    return cursor.lastrowid


def _set_table_status(cursor, table_id, status):
    if not table_id:
        return
    cursor.execute(
        "UPDATE restaurant_tables SET status = %s WHERE table_id = %s",
        (status, table_id)
    )


def _ensure_table_session(cursor, table_id, queue_id=None, user_id=None):
    session_id = _get_open_table_session(cursor, table_id)
    if session_id:
        return session_id
    return _create_table_session(cursor, table_id, queue_id, user_id)

# =====================================================
# AUTHENTICATION ROUTES
# =====================================================

@app.route('/api/auth/login', methods=['POST'])
def login():
    """User login endpoint"""
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    if not username or not password:
        return jsonify({'success': False, 'message': 'Username and password required'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users WHERE username = %s AND is_active = TRUE", (username,))
        user = cursor.fetchone()
        
        if user and bcrypt.check_password_hash(user['password_hash'], password):
            session['user_id'] = user['user_id']
            session['username'] = user['username']
            session['role'] = user['role']
            
            return jsonify({
                'success': True,
                'user': {
                    'user_id': user['user_id'],
                    'username': user['username'],
                    'role': user['role']
                }
            })
        else:
            return jsonify({'success': False, 'message': 'Invalid credentials'}), 401
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/auth/logout', methods=['POST'])
def logout():
    """User logout endpoint"""
    session.clear()
    return jsonify({'success': True, 'message': 'Logged out successfully'})

@app.route('/api/auth/register', methods=['POST'])
def register():
    """Register a new admin account"""
    data = request.get_json(silent=True) or {}
    return _create_admin_account(data)

def _create_admin_account(data):
    username = (data.get('username') or '').strip()
    password = data.get('password')
    f_name = (data.get('f_name') or '').strip()
    l_name = (data.get('l_name') or '').strip()
    
    if not username or not password:
        return jsonify({'success': False, 'message': 'Username and password required'}), 400
    
    if not f_name or not l_name:
        return jsonify({'success': False, 'message': 'First name and last name are required'}), 400
    
    if len(password) < 6:
        return jsonify({'success': False, 'message': 'Password must be at least 6 characters'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT user_id FROM users WHERE username = %s", (username,))
        if cursor.fetchone():
            return jsonify({'success': False, 'message': 'Username already exists'}), 409
        
        password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
        cursor.execute("""
            INSERT INTO users (username, password_hash, f_name, l_name, role, created_by)
            VALUES (%s, %s, %s, %s, 'admin', NULL)
        """, (username, password_hash, f_name, l_name))
        conn.commit()
        
        return jsonify({'success': True, 'message': 'Admin account created successfully'}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/auth/check', methods=['GET'])
def check_auth():
    """Check if user is authenticated"""
    if 'user_id' in session:
        return jsonify({
            'authenticated': True,
            'user': {
                'user_id': session['user_id'],
                'username': session['username'],
                'role': session['role']
            }
        })
    return jsonify({'authenticated': False}), 401

# =====================================================
# MENU ROUTES
# =====================================================

@app.route('/api/menu', methods=['GET'])
def get_menu():
    """Get all menu items with caching"""
    import time
    
    # Check cache first
    current_time = time.time()
    if menu_cache['data'] and (current_time - menu_cache['timestamp']) < MENU_CACHE_TTL:
        return jsonify({'success': True, 'menu': menu_cache['data'], 'cached': True})
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        # Optimized query - only fetch needed columns
        cursor.execute("""
            SELECT item_id, name, base_price, category, image_path, image_data, image_mime_type,
                   has_sizes, sizes_json, has_flavors, flavors_json
            FROM menu_items 
            WHERE is_available = TRUE 
            ORDER BY category, name
        """)
        items = cursor.fetchall()
        
        # Transform items using optimized function
        menu_data = [_transform_menu_item(item) for item in items]
        
        # Update cache
        menu_cache['data'] = menu_data
        menu_cache['timestamp'] = current_time
        
        return jsonify({'success': True, 'menu': menu_data})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/menu/invalidate', methods=['POST'])
def invalidate_menu_cache():
    """Invalidate menu cache (call after menu modifications)"""
    menu_cache['data'] = None
    menu_cache['timestamp'] = 0
    return jsonify({'success': True, 'message': 'Cache invalidated'})

@app.route('/api/menu', methods=['POST'])
def add_menu_item():
    """Add new menu item with optional image upload"""
    try:
        data = request.get_json(silent=True) or {}
        name = data.get('name') if data else None
        price = data.get('price') if data else None
        category = data.get('category') if data else None
        image_path = data.get('image_path') if data else None
        has_sizes = str(data.get('has_sizes', request.form.get('has_sizes', 'false'))).lower() == 'true'
        has_flavors = str(data.get('has_flavors', request.form.get('has_flavors', 'false'))).lower() == 'true'
        sizes_raw = data.get('sizes') if data and data.get('sizes') is not None else request.form.get('sizes')
        flavors_raw = data.get('flavors') if data and data.get('flavors') is not None else request.form.get('flavors')
        
        if isinstance(sizes_raw, str):
            sizes_json = json.loads(sizes_raw) if sizes_raw else None
        else:
            sizes_json = sizes_raw
        
        if isinstance(flavors_raw, str):
            flavors_json = json.loads(flavors_raw) if flavors_raw else None
        else:
            flavors_json = flavors_raw
        
        if not name or not str(name).strip():
            return jsonify({'success': False, 'message': 'Menu item name is required'}), 400
        
        # Handle image data URL
        if image_path and image_path.startswith('data:image/'):
            # Extract mime type and base64 data
            header, encoded = image_path.split(',', 1)
            mime_type = header.split(':')[1].split(';')[0]
            image_bytes = base64.b64decode(encoded)
            
            # Generate filename
            safe_name = str(name).strip().lower().replace(' ', '_').replace('/', '_').replace('\\', '_')
            ext = mime_type.split('/')[-1] if '/' in mime_type else 'jpg'
            filename = f"{safe_name}.{ext}"
            image_file_path = f"images/menu/{filename}"
            
            # Ensure directory exists
            os.makedirs(os.path.join(project_root, 'images', 'menu'), exist_ok=True)
            
            # Save image file
            full_path = os.path.join(project_root, image_file_path)
            with open(full_path, 'wb') as f:
                f.write(image_bytes)
            
            # Update image_path to file path
            image_path = image_file_path
            image_data = image_bytes
            image_mime_type = mime_type
        
        # Handle image upload
        image_data = None
        image_mime_type = None
        if 'image_file' in request.files:
            file = request.files['image_file']
            if file and file.filename:
                image_data = file.read()
                image_mime_type = file.content_type or 'image/jpeg'
        
        conn = get_db_connection()
        if not conn:
            return jsonify({'success': False, 'message': 'Database connection failed'}), 500
        
        cursor = conn.cursor()
        
        cursor.execute("""
            INSERT INTO menu_items (name, base_price, category, image_path, image_data, image_mime_type, has_sizes, sizes_json, has_flavors, flavors_json)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (
            name,
            float(price) if price else 0,
            category,
            image_path,
            image_data,
            image_mime_type,
            has_sizes,
            json.dumps(sizes_json) if sizes_json else None,
            has_flavors,
            json.dumps(flavors_json) if flavors_json else None
        ))
        
        conn.commit()
        item_id = cursor.lastrowid
        cursor.close()
        conn.close()
        
        # Invalidate cache after modification
        menu_cache['data'] = None
        menu_cache['timestamp'] = 0
        
        return jsonify({'success': True, 'message': 'Menu item added successfully', 'item_id': item_id})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500

@app.route('/api/menu/<int:item_id>', methods=['PUT'])
def update_menu_item(item_id):
    """Update menu item with optional image upload"""
    if not session.get('role') == 'admin':
        return jsonify({'success': False, 'message': 'Admin access required'}), 403
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        # Handle both form data and JSON
        if request.is_json:
            data = request.get_json()
            image_data = None
            image_mime_type = None
        else:
            # Form data with optional file upload
            data = request.form.to_dict()
            image_data = None
            image_mime_type = None
            
            if 'image_file' in request.files:
                image_file = request.files['image_file']
                if image_file and image_file.filename:
                    image_bytes = image_file.read()
                    image_data = image_bytes
                    image_mime_type = image_file.content_type or 'application/octet-stream'
        
        # Handle image data URL in JSON
        if data.get('image_path') and str(data.get('image_path')).startswith('data:image/'):
            # Extract mime type and base64 data
            header, encoded = data['image_path'].split(',', 1)
            mime_type = header.split(':')[1].split(';')[0]
            image_bytes = base64.b64decode(encoded)
            
            # Generate filename
            name = data.get('name') or 'unknown'
            safe_name = str(name).strip().lower().replace(' ', '_').replace('/', '_').replace('\\', '_')
            ext = mime_type.split('/')[-1] if '/' in mime_type else 'jpg'
            filename = f"{safe_name}.{ext}"
            image_file_path = f"images/menu/{filename}"
            
            # Ensure directory exists
            os.makedirs(os.path.join(project_root, 'images', 'menu'), exist_ok=True)
            
            # Save image file
            full_path = os.path.join(project_root, image_file_path)
            with open(full_path, 'wb') as f:
                f.write(image_bytes)
            
            # Update data
            data['image_path'] = image_file_path
            image_data = image_bytes
            image_mime_type = mime_type
        
        cursor = conn.cursor()
        
        sizes_json = json.dumps(data.get('sizes')) if data.get('sizes') else None
        flavors_json = json.dumps(data.get('flavors')) if data.get('flavors') else None
        
        # Build dynamic UPDATE query
        update_fields = [
            "name = %s",
            "base_price = %s",
            "category = %s",
            "has_sizes = %s",
            "sizes_json = %s",
            "has_flavors = %s",
            "flavors_json = %s",
            "is_available = %s"
        ]
        
        params = [
            data.get('name'),
            data.get('base_price') or data.get('price'),  # Support both field names
            data.get('category'),
            data.get('has_sizes', False),
            sizes_json,
            data.get('has_flavors', False),
            flavors_json,
            data.get('is_available', True)
        ]
        
        # Add image fields only if image was provided
        if image_data is not None:
            update_fields.extend(["image_data = %s", "image_mime_type = %s"])
            params.extend([image_data, image_mime_type])
        
        # Keep image_path if provided, for backwards compatibility
        if data.get('image_path'):
            update_fields.append("image_path = %s")
            params.append(data.get('image_path'))
        
        params.append(item_id)
        
        update_query = "UPDATE menu_items SET " + ", ".join(update_fields) + " WHERE item_id = %s"
        cursor.execute(update_query, params)
        
        conn.commit()
        
        # Invalidate cache after modification
        menu_cache['data'] = None
        menu_cache['timestamp'] = 0
        
        return jsonify({'success': True, 'message': 'Menu item updated successfully'})
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/menu/<int:item_id>', methods=['DELETE'])
def delete_menu_item(item_id):
    """Delete menu item"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM menu_items WHERE item_id = %s", (item_id,))
        conn.commit()
        
        # Invalidate cache after modification
        menu_cache['data'] = None
        menu_cache['timestamp'] = 0
        
        return jsonify({'success': True, 'message': 'Menu item deleted successfully'})
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/menu/restore-default', methods=['POST'])
def restore_default_menu():
    """Restore menu to default items"""
    if not session.get('role') == 'admin':
        return jsonify({'success': False, 'message': 'Admin access required'}), 403
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor()
        
        # First, soft-delete all existing menu items
        cursor.execute("UPDATE menu_items SET is_available = FALSE")
        
        # Default menu items to restore
        default_items = [
            ('Classic Burger', 120, 'Main Course', 'images/menu/classic burger.jpg', False, None, False, None),
            ('Cheese Burger', 150, 'Main Course', 'images/menu/cheese burger.jpg', False, None, False, None),
            ('Double Burger', 200, 'Main Course', 'images/menu/double burger.jpg', False, None, False, None),
            ('Bacon Burger', 180, 'Main Course', 'images/menu/bacon burger.jpg', False, None, False, None),
            ('Chicken Burger', 140, 'Main Course', 'images/menu/chicken burger.jpg', False, None, False, None),
            ('Fish Burger', 160, 'Main Course', 'images/menu/fish burger.jpg', False, None, False, None),
            ('Veggie Burger', 130, 'Main Course', 'images/menu/veggie burger.jpg', False, None, False, None),
            ('BBQ Ribs', 350, 'Main Course', 'images/menu/bbq ribs.jpg', False, None, False, None),
            ('Grilled Chicken', 280, 'Main Course', 'images/menu/grilled chicken.jpg', False, None, False, None),
            ('Steak', 450, 'Main Course', 'images/menu/steak.jpg', False, None, False, None),
            ('Pasta Carbonara', 220, 'Main Course', 'images/menu/pasta carbonara.jpg', False, None, False, None),
            ('Chicken Alfredo', 240, 'Main Course', 'images/menu/chicken alfredo.jpg', False, None, False, None),
            ('French Fries', 80, 'Side Dishes', 'images/menu/french fries.jpg', True, json.dumps({'small': 60, 'medium': 80, 'large': 100}), False, None),
            ('Onion Rings', 90, 'Side Dishes', 'images/menu/onion rings.jpg', True, json.dumps({'small': 70, 'medium': 90, 'large': 110}), False, None),
            ('Coleslaw', 60, 'Side Dishes', 'images/menu/coleslaw.jpg', False, None, False, None),
            ('Garden Salad', 100, 'Side Dishes', 'images/menu/garden salad.jpg', False, None, True, json.dumps(['Caesar', 'Ranch', 'Italian'])),
            ('Caesar Salad', 120, 'Side Dishes', 'images/menu/caesar salad.jpg', False, None, True, json.dumps(['Caesar', 'Ranch'])),
            ('Chocolate Cake', 80, 'Desserts', 'images/menu/chocolate cake.jpg', False, None, False, None),
            ('Cheesecake', 90, 'Desserts', 'images/menu/cheesecake.jpg', False, None, False, None),
            ('Ice Cream', 60, 'Desserts', 'images/menu/ice cream.jpg', True, json.dumps({'small': 40, 'medium': 60, 'large': 80}), True, json.dumps(['Vanilla', 'Chocolate', 'Strawberry'])),
            ('Apple Pie', 70, 'Desserts', 'images/menu/apple pie.jpg', False, None, False, None),
            ('Coke', 40, 'Beverages', 'images/menu/coke.jpg', True, json.dumps({'small': 30, 'medium': 40, 'large': 55}), False, None),
            ('Sprite', 40, 'Beverages', 'images/menu/sprite.jpg', True, json.dumps({'small': 30, 'medium': 40, 'large': 55}), False, None),
            ('Iced Tea', 45, 'Beverages', 'images/menu/iced tea.jpg', True, json.dumps({'small': 35, 'medium': 45, 'large': 60}), False, None),
            ('Coffee', 50, 'Beverages', 'images/menu/coffee.jpg', False, None, False, None),
            ('Milk Shake', 100, 'Beverages', 'images/menu/milk shake.jpg', True, json.dumps({'small': 80, 'medium': 100, 'large': 130}), True, json.dumps(['Chocolate', 'Vanilla', 'Strawberry'])),
            ('Fresh Lemonade', 60, 'Beverages', 'images/menu/fresh lemonade.jpg', True, json.dumps({'small': 45, 'medium': 60, 'large': 80}), False, None),
            ('Fruit Soda', 45, 'Beverages', 'images/menu/fruit soda.jpg', True, json.dumps({'small': 30, 'medium': 45, 'large': 65}), True, json.dumps(['Orange', 'Grape', 'Apple', 'Strawberry'])),
            ('Glass of Wine', 150, 'Beverages', 'images/menu/glass of wine.jpeg', False, None, False, None)
        ]
        
        # Insert default items
        cursor.executemany("""
            INSERT INTO menu_items (name, base_price, category, image_path, has_sizes, sizes_json, has_flavors, flavors_json)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """, default_items)
        
        conn.commit()
        return jsonify({'success': True, 'message': 'Menu restored to defaults'})
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# =====================================================
# ORDERS ROUTES
# =====================================================

@app.route('/api/orders', methods=['GET'])
def get_orders():
    """Get all orders from the order_history archive (with optional date filter)"""
    date_filter = request.args.get('date')
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        if date_filter:
            cursor.execute("""
                SELECT oh.*, u.username as staff_username
                FROM order_history oh
                LEFT JOIN users u ON oh.user_id = u.user_id
                WHERE DATE(oh.created_at) = %s
                ORDER BY oh.created_at DESC
            """, (date_filter,))
        else:
            cursor.execute("""
                SELECT oh.*, u.username as staff_username
                FROM order_history oh
                LEFT JOIN users u ON oh.user_id = u.user_id
                ORDER BY oh.created_at DESC
            """)
        
        orders = cursor.fetchall()

        for order in orders:
            ordered_items = order.get('ordered_items')
            if ordered_items is None:
                order['items'] = []
            elif isinstance(ordered_items, str):
                try:
                    order['items'] = _normalize_order_items(json.loads(ordered_items))
                except (json.JSONDecodeError, TypeError):
                    order['items'] = []
            else:
                order['items'] = _normalize_order_items(ordered_items)

            order['receiptId'] = order.get('receipt_id')
            order['partySize'] = order.get('party_size')
            order['tableId'] = order.get('table_id')
            order['customerName'] = order.get('customer_name')
            order['paymentMethod'] = order.get('payment_method')
            order['orderStatus'] = order.get('order_status')
            order['status'] = order.get('order_status') or order.get('status')

            created_at = order.get('created_at')
            order['createdAt'] = str(created_at) if created_at else None
            if order['createdAt']:
                parts = order['createdAt'].split(' ')
                order['date'] = parts[0]
                order['time'] = parts[1] if len(parts) > 1 else None
            else:
                order['date'] = None
                order['time'] = None

            order['paidAt'] = str(order['paid_at']) if order.get('paid_at') else None
            order['subtotal'] = float(order['subtotal']) if order.get('subtotal') is not None else 0
            order['tax'] = float(order['tax']) if order.get('tax') is not None else 0
            order['discount'] = float(order['discount']) if order.get('discount') is not None else 0
            order['total'] = float(order['total']) if order.get('total') is not None else 0
        
        return jsonify({'success': True, 'orders': orders})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/orders', methods=['POST'])
def create_order():
    """Create new order"""
    data = request.get_json()
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor()
        conn.start_transaction()
        
        receipt_id = data.get('receipt_id') or f"RCP-{int(datetime.now().timestamp() * 1000)}-{uuid.uuid4().hex[:5].upper()}"
        user_id = session.get('user_id', 1)
        order_status = data.get('status', 'Seated')
        payment_method = data.get('payment_method') or 'cash'
        customer_name = data.get('customer_name')
        tax = float(data.get('tax', 0) or 0)
        discount = float(data.get('discount', 0) or 0)
        paid_at = datetime.now() if order_status == 'Paid' else None

        print('DEBUG create_order payload:', json.dumps(data, default=str))

        table_id = data.get('table_id')
        queue_id = data.get('queue_id')
        session_id = None

        if table_id:
            cursor.execute("SELECT table_id FROM restaurant_tables WHERE table_id = %s", (table_id,))
            if not cursor.fetchone():
                raise ValueError('Invalid table_id')
            session_id = _ensure_table_session(cursor, table_id, queue_id, user_id)
            _set_table_status(cursor, table_id, 'Occupied')

        cursor.execute("""
            INSERT INTO orders (receipt_id, user_id, table_id, session_id, party_size, subtotal, total, status, order_date, order_time, timestamp)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, CURDATE(), CURTIME(), NOW())
        """, (
            receipt_id,
            user_id,
            table_id,
            session_id,
            data.get('party_size', 1),
            data.get('subtotal', 0),
            data.get('total', 0),
            order_status
        ))
        
        order_id = cursor.lastrowid
        if not order_id:
            raise ValueError('Failed to insert order and capture order_id')

        if session_id:
            cursor.execute(
                "UPDATE table_sessions SET current_order_id = %s WHERE session_id = %s",
                (order_id, session_id)
            )

        if queue_id and table_id:
            cursor.execute(
                "UPDATE queue SET status = 'Seated', seated_at = NOW() WHERE queue_id = %s",
                (queue_id,)
            )

        items = data.get('items', []) or []
        if len(items) == 0:
            print(f'DEBUG create_order: order {receipt_id} created with no items')

        order_items_data = []
        item_count = 0
        for item in items:
            quantity = item.get('quantity', item.get('qty', 1)) or 1
            unit_price = float(item.get('price', 0) or 0)
            item_subtotal = unit_price * quantity
            item_id = item.get('item_id')
            if not item_id or int(item_id) <= 0:
                item_id = None

            cursor.execute("""
                INSERT INTO order_items (order_id, item_id, item_name, quantity, unit_price, size, flavor, subtotal)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """, (
                order_id,
                item_id,
                item.get('name'),
                quantity,
                unit_price,
                item.get('size'),
                item.get('flavor'),
                item_subtotal
            ))

            order_items_data.append({
                'item_id': item_id,
                'name': item.get('name'),
                'quantity': quantity,
                'qty': quantity,
                'unit_price': unit_price,
                'price': unit_price,
                'size': item.get('size'),
                'flavor': item.get('flavor'),
                'subtotal': item_subtotal
            })
            item_count += quantity
            print(f'DEBUG create_order insert item: order_id={order_id}, item_id={item_id}, name={item.get("name")}, qty={quantity}, unit_price={unit_price}, subtotal={item_subtotal}')

        cursor.execute("""
            INSERT INTO order_history (
                order_id, receipt_id, table_id, user_id, customer_name,
                payment_method, order_status, subtotal, tax, discount, total,
                party_size, ordered_items, item_count, created_at, paid_at
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW(), %s)
        """, (
            order_id,
            receipt_id,
            table_id,
            user_id,
            customer_name,
            payment_method,
            order_status,
            data.get('subtotal', 0),
            tax,
            discount,
            data.get('total', 0),
            data.get('party_size', 1),
            json.dumps(order_items_data, default=str),
            item_count,
            paid_at
        ))

        # Only update daily_earnings if order is marked as Paid on creation
        # Normal flow: order created as 'Seated', then payment updates it to 'Paid' which triggers daily_earnings update
        if order_status == 'Paid':
            today = date.today()
            cursor.execute("""
                INSERT INTO daily_earnings (date, total_orders, total_revenue, total_customers)
                VALUES (%s, 1, %s, %s)
                ON DUPLICATE KEY UPDATE 
                    total_orders = total_orders + 1,
                    total_revenue = total_revenue + %s,
                    total_customers = total_customers + %s
            """, (today, data.get('total', 0), data.get('party_size', 1), data.get('total', 0), data.get('party_size', 1)))
        
        conn.commit()
        
        return jsonify({
            'success': True,
            'message': 'Order created successfully',
            'order_id': order_id,
            'receipt_id': receipt_id
        })
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/orders/<int:order_id>', methods=['GET'])
def get_order(order_id):
    """Get specific order details from the permanent archive"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT oh.*, u.username as staff_username
            FROM order_history oh
            LEFT JOIN users u ON oh.user_id = u.user_id
            WHERE oh.order_id = %s
        """, (order_id,))
        order = cursor.fetchone()

        if order:
            ordered_items = order.get('ordered_items')
            if ordered_items is None:
                order['items'] = []
            elif isinstance(ordered_items, str):
                try:
                    order['items'] = _normalize_order_items(json.loads(ordered_items))
                except (json.JSONDecodeError, TypeError):
                    order['items'] = []
            else:
                order['items'] = _normalize_order_items(ordered_items)

            order['receiptId'] = order.get('receipt_id')
            order['partySize'] = order.get('party_size')
            order['tableId'] = order.get('table_id')
            order['customerName'] = order.get('customer_name')
            order['paymentMethod'] = order.get('payment_method')
            order['status'] = order.get('order_status')
            created_at = order.get('created_at')
            order['createdAt'] = str(created_at) if created_at else None
            if order['createdAt']:
                parts = order['createdAt'].split(' ')
                order['date'] = parts[0]
                order['time'] = parts[1] if len(parts) > 1 else None
            else:
                order['date'] = None
                order['time'] = None
            order['paidAt'] = str(order['paid_at']) if order.get('paid_at') else None
            order['subtotal'] = float(order['subtotal']) if order.get('subtotal') is not None else 0
            order['tax'] = float(order['tax']) if order.get('tax') is not None else 0
            order['discount'] = float(order['discount']) if order.get('discount') is not None else 0
            order['total'] = float(order['total']) if order.get('total') is not None else 0

            return jsonify({'success': True, 'order': order})

        cursor.execute("""
            SELECT o.*, u.username as staff_username
            FROM orders o
            JOIN users u ON o.user_id = u.user_id
            WHERE o.order_id = %s
        """, (order_id,))
        order = cursor.fetchone()

        if not order:
            return jsonify({'success': False, 'message': 'Order not found'}), 404

        cursor.execute("SELECT * FROM order_items WHERE order_id = %s", (order_id,))
        items = cursor.fetchall()

        order['subtotal'] = float(order['subtotal']) if order.get('subtotal') else 0
        order['total'] = float(order['total']) if order.get('total') else 0
        for item in items:
            if item.get('unit_price'):
                item['unit_price'] = float(item['unit_price'])
            if item.get('subtotal'):
                item['subtotal'] = float(item['subtotal'])

        order['items'] = items
        
        return jsonify({'success': True, 'order': order})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/orders/<int:order_id>/status', methods=['PUT'])
def update_order_status(order_id):
    """Update order status"""
    data = request.get_json()
    new_status = data.get('status')
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # Get current order to check table/session assignments AND get order details for daily_earnings
        cursor.execute("SELECT table_id, session_id, total, party_size, order_date FROM orders WHERE order_id = %s", (order_id,))
        order = cursor.fetchone()
        
        if not order:
            return jsonify({'success': False, 'message': 'Order not found'}), 404

        if new_status in ['Paid', 'Canceled']:
            cursor.execute("UPDATE orders SET status = %s WHERE order_id = %s", (new_status, order_id))
            cursor.execute(
                "UPDATE order_history SET order_status = %s, paid_at = CASE WHEN %s = 'Paid' THEN NOW() ELSE paid_at END WHERE order_id = %s",
                (new_status, new_status, order_id)
            )

            # Update daily_earnings when order is marked as Paid
            if new_status == 'Paid':
                order_date = order['order_date'] if order.get('order_date') else date.today()
                order_total = order['total'] if order.get('total') else 0
                party_size = order['party_size'] if order.get('party_size') else 1
                
                cursor.execute("""
                    INSERT INTO daily_earnings (date, total_orders, total_revenue, total_customers)
                    VALUES (%s, 1, %s, %s)
                    ON DUPLICATE KEY UPDATE 
                        total_orders = total_orders + 1,
                        total_revenue = total_revenue + %s,
                        total_customers = total_customers + %s
                """, (order_date, order_total, party_size, order_total, party_size))

            table_id, session_id = order['table_id'], order['session_id']
            if session_id:
                cursor.execute(
                    "SELECT COUNT(*) as count FROM orders WHERE session_id = %s AND status NOT IN ('Paid', 'Canceled')",
                    (session_id,)
                )
                count_result = cursor.fetchone()
                active_orders = count_result['count'] if count_result else 0

                close_session = data.get('close_session', False) or active_orders == 0
                if close_session:
                    cursor.execute(
                        "UPDATE table_sessions SET session_status = 'Closed', closed_at = NOW(), current_order_id = NULL WHERE session_id = %s",
                        (session_id,)
                    )
                    if table_id:
                        cursor.execute(
                            "UPDATE restaurant_tables SET status = 'Available' WHERE table_id = %s",
                            (table_id,)
                        )
        else:
            cursor.execute("UPDATE orders SET status = %s WHERE order_id = %s", (new_status, order_id))
            cursor.execute(
                "UPDATE order_history SET order_status = %s WHERE order_id = %s",
                (new_status, order_id)
            )

        conn.commit()
        
        return jsonify({'success': True, 'message': f'Order status updated to {new_status}'})
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# =====================================================
# TABLES ROUTES
# =====================================================

@app.route('/api/tables', methods=['GET'])
def get_tables():
    """Get all restaurant tables"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT *, status = 'Occupied' AS is_occupied FROM restaurant_tables ORDER BY table_id")
        tables = cursor.fetchall()
        
        return jsonify({'success': True, 'tables': tables})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/tables/<int:table_id>', methods=['PUT'])
def update_table(table_id):
    """Update restaurant table metadata and occupancy state"""
    data = request.get_json()
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor()
        
        table_name = data.get('table_name')
        capacity = data.get('capacity')
        status = data.get('status')

        if status is None:
            status = 'Occupied' if data.get('is_occupied') else 'Available'

        cursor.execute("""
            UPDATE restaurant_tables
            SET table_name = COALESCE(%s, table_name),
                capacity = COALESCE(%s, capacity),
                status = %s
            WHERE table_id = %s
        """, (table_name, capacity, status, table_id))

        if status == 'Available':
            cursor.execute(
                "UPDATE table_sessions SET session_status = 'Closed', closed_at = NOW(), current_order_id = NULL WHERE table_id = %s AND session_status = 'Open'",
                (table_id,)
            )

        conn.commit()
        return jsonify({'success': True, 'message': 'Table updated successfully'})
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# =====================================================
# QUEUE ROUTES
# =====================================================

@app.route('/api/queue', methods=['GET'])
def get_queue():
    """Get all queue entries"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM queue WHERE status = 'Waiting' ORDER BY queued_at")
        queue = cursor.fetchall()
        
        return jsonify({'success': True, 'queue': queue})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/queue', methods=['POST'])
def add_to_queue():
    """Add customer to queue"""
    if 'user_id' not in session:
        return jsonify({'success': False, 'message': 'Authentication required'}), 401
    
    data = request.get_json()
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor()
        
        cursor.execute("""
            INSERT INTO queue (customer_name, party_size, phone, estimated_wait, status, user_id)
            VALUES (%s, %s, %s, %s, 'Waiting', %s)
        """, (
            data.get('customer_name'),
            data.get('party_size', 1),
            data.get('phone'),
            data.get('estimated_wait', 0),
            session['user_id']
        ))
        
        conn.commit()
        return jsonify({'success': True, 'message': 'Customer added to queue', 'queue_id': cursor.lastrowid})
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/queue/<int:queue_id>', methods=['PUT'])
def update_queue_entry(queue_id):
    """Update queue entry status"""
    data = request.get_json()
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor()
        
        status = data.get('status')
        if status == 'Seated':
            cursor.execute("UPDATE queue SET status = 'Seated', seated_at = NOW() WHERE queue_id = %s", (queue_id,))
        else:
            cursor.execute("UPDATE queue SET status = %s WHERE queue_id = %s", (status, queue_id))
        
        conn.commit()
        return jsonify({'success': True, 'message': 'Queue entry updated'})
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/queue/<int:queue_id>', methods=['DELETE'])
def remove_from_queue(queue_id):
    """Remove customer from queue"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor()
        cursor.execute("UPDATE queue SET status = 'Canceled' WHERE queue_id = %s", (queue_id,))
        conn.commit()
        return jsonify({'success': True, 'message': 'Customer removed from queue'})
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# =====================================================
# DASHBOARD STATS ROUTES
# =====================================================

@app.route('/api/dashboard/stats', methods=['GET'])
def get_dashboard_stats():
    """Get dashboard statistics"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        today = date.today()
        
        # Today's earnings - use daily_earnings table for efficiency
        cursor.execute("""
            SELECT COALESCE(total_revenue, 0) as today_earnings, 
                   COALESCE(total_orders, 0) as order_count
            FROM daily_earnings WHERE date = %s
        """, (today,))
        today_stats = cursor.fetchone()
        
        # Total customers - use daily_earnings table
        cursor.execute("""
            SELECT COALESCE(total_customers, 0) as total_customers
            FROM daily_earnings WHERE date = %s
        """, (today,))
        customers = cursor.fetchone()
        
        # Orders served - count only paid orders
        cursor.execute("""
            SELECT COUNT(*) as orders_served
            FROM orders WHERE order_date = %s AND status = 'Paid'
        """, (today,))
        served = cursor.fetchone()
        
        # Table status
        cursor.execute("""
            SELECT 
                SUM(CASE WHEN status = 'Occupied' THEN 1 ELSE 0 END) as occupied,
                SUM(CASE WHEN status = 'Available' THEN 1 ELSE 0 END) as available
            FROM restaurant_tables
        """)
        tables = cursor.fetchone()
        
        return jsonify({
            'success': True,
            'stats': {
                'todayEarnings': float(today_stats['today_earnings']) if today_stats else 0,
                'totalCustomers': int(customers['total_customers']) if customers else 0,
                'ordersServed': int(served['orders_served']) if served else 0,
                'occupiedTables': int(tables['occupied']) if tables and tables['occupied'] else 0,
                'availableTables': int(tables['available']) if tables and tables['available'] else 0
            }
        })
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/dashboard/monthly', methods=['GET'])
def get_monthly_stats():
    """Get monthly statistics for the year from both daily_earnings and order_history"""
    year = request.args.get('year', datetime.now().year, type=int)
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # Get data from daily_earnings (recent data)
        cursor.execute("""
            SELECT 
                MONTH(date) as month_num,
                MONTHNAME(date) as month_name,
                COALESCE(SUM(total_revenue), 0) as earnings,
                COALESCE(SUM(total_orders), 0) as order_count,
                COALESCE(SUM(total_customers), 0) as customers
            FROM daily_earnings
            WHERE YEAR(date) = %s
            GROUP BY MONTH(date)
            ORDER BY month_num
        """, (year,))
        
        daily_earnings_data = cursor.fetchall()
        
        # Also get data from order_history for historical data
        cursor.execute("""
            SELECT 
                MONTH(oh.created_at) as month_num,
                MONTHNAME(oh.created_at) as month_name,
                COALESCE(SUM(oh.total), 0) as earnings,
                COUNT(*) as order_count,
                COALESCE(SUM(oh.party_size), 0) as customers
            FROM order_history oh
            WHERE YEAR(oh.created_at) = %s AND (oh.order_status = 'Paid' OR LOWER(oh.order_status) = 'paid')
            GROUP BY MONTH(oh.created_at)
            ORDER BY MONTH(oh.created_at)
        """, (year,))
        
        history_data = cursor.fetchall()
        
        # Combine data: daily_earnings takes precedence, history fills gaps
        monthly_dict = {}
        
        # First add history data
        for month in history_data:
            month_num = month.get('month_num', 0)
            if month_num:
                monthly_dict[month_num] = {
                    'month_num': month_num,
                    'month_name': month.get('month_name', ''),
                    'earnings': float(month.get('earnings', 0)),
                    'order_count': int(month.get('order_count', 0)),
                    'customers': int(month.get('customers', 0))
                }
        
        # Then override with daily_earnings data (more accurate for recent data)
        for month in daily_earnings_data:
            month_num = month.get('month_num', 0)
            if month_num:
                monthly_dict[month_num] = {
                    'month_num': month_num,
                    'month_name': month.get('month_name', ''),
                    'earnings': float(month.get('earnings', 0)),
                    'order_count': int(month.get('order_count', 0)),
                    'customers': int(month.get('customers', 0))
                }
        
        # Convert to sorted list
        result = sorted(monthly_dict.values(), key=lambda x: x['month_num'])
        
        return jsonify({'success': True, 'monthly': result})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/dashboard/earnings-by-date', methods=['GET'])
def get_earnings_by_date():
    """Get earnings breakdown by date from order_history (complete historical data)"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # Query order_history for accurate historical data, fallback to orders table for recent data
        cursor.execute("""
            SELECT DATE(oh.created_at) as order_date, 
                   SUM(oh.total) as daily_earnings, 
                   COUNT(*) as order_count
            FROM order_history oh
            WHERE oh.order_status = 'Paid' OR LOWER(oh.order_status) = 'paid'
            GROUP BY DATE(oh.created_at)
            ORDER BY order_date DESC
            LIMIT 30
        """)
        
        data = cursor.fetchall()
        
        for row in data:
            row['daily_earnings'] = float(row['daily_earnings']) if row.get('daily_earnings') else 0
            row['order_count'] = int(row['order_count']) if row.get('order_count') else 0
        
        return jsonify({'success': True, 'earnings': data})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# =====================================================
# STAFF MANAGEMENT ROUTES
# =====================================================

@app.route('/api/staff', methods=['GET'])
def get_staff():
    """Get all user accounts for account management"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT user_id, username, f_name, l_name, role, created_by, created_at, is_active
            FROM users
            ORDER BY created_at DESC, user_id DESC
        """)
        
        accounts = cursor.fetchall()
        return jsonify({'success': True, 'staff': accounts, 'accounts': accounts})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/staff', methods=['POST'])
def create_staff():
    """Create new staff member"""
    # Get user_id - try session first, then fallback to header
    user_id = session.get('user_id')
    username = session.get('username')
    
    if not user_id:
        # Try fallback headers
        user_id = request.headers.get('X-User-ID')
        username = request.headers.get('X-Username')
    
    if not user_id or not username:
        return jsonify({'success': False, 'message': 'Authentication required'}), 401
    
    data = request.get_json()
    
    # Validate required fields
    staff_username = (data.get('username') or '').strip()
    password = data.get('password')
    f_name = (data.get('f_name') or '').strip()
    l_name = (data.get('l_name') or '').strip()
    
    if not staff_username or not password:
        return jsonify({'success': False, 'message': 'Username and password required'}), 400
    
    if not f_name or not l_name:
        return jsonify({'success': False, 'message': 'First name and last name are required'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # Get current user's role from database
        cursor.execute("SELECT role FROM users WHERE user_id = %s", (user_id,))
        user = cursor.fetchone()
        
        if not user or user['role'] != 'admin':
            return jsonify({'success': False, 'message': 'Admin access required'}), 403
        
        cursor = conn.cursor()
        
        password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
        
        cursor.execute("""
            INSERT INTO users (username, password_hash, f_name, l_name, role, created_by)
            VALUES (%s, %s, %s, %s, 'staff', %s)
        """, (staff_username, password_hash, f_name, l_name, username))
        
        conn.commit()
        return jsonify({'success': True, 'message': 'Staff member created successfully'})
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/staff/<username>', methods=['DELETE'])
def delete_staff_by_username(username):
    """Delete a staff member account by username"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # Check if staff member exists
        cursor.execute("SELECT user_id FROM users WHERE username = %s", (username,))
        user_result = cursor.fetchone()
        if not user_result:
            return jsonify({'success': False, 'message': 'Staff member not found'}), 404
        
        # Delete the user from database
        cursor.execute("DELETE FROM users WHERE username = %s", (username,))
        conn.commit()
        
        return jsonify({'success': True, 'message': f'Staff account "{username}" deleted successfully'})
    except Exception as e:
        conn.rollback()
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/staff/<username>/stats', methods=['GET'])
def get_staff_stats(username):
    """Get statistics for a specific staff member"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'success': False, 'message': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # Get staff member's user_id and details
        cursor.execute("SELECT user_id, f_name, l_name, role, created_at FROM users WHERE username = %s", (username,))
        user_result = cursor.fetchone()
        if not user_result:
            return jsonify({
                'success': True,
                'username': username,
                'f_name': '',
                'l_name': '',
                'role': '',
                'created_at': '',
                'total_earnings': 0,
                'total_customers': 0
            })
        
        staff_user_id = user_result['user_id']
        
        # Get total earnings for this staff member from their paid orders
        cursor.execute("""
            SELECT COALESCE(SUM(total), 0) as total_earnings
            FROM orders
            WHERE user_id = %s AND DATE(created_at) = CURDATE() AND status = 'Paid'
        """, (staff_user_id,))
        earnings_data = cursor.fetchone()
        total_earnings = earnings_data['total_earnings'] if earnings_data else 0
        
        # Get count of paid orders for this staff member
        cursor.execute("""
            SELECT COUNT(*) as total_customers
            FROM orders
            WHERE user_id = %s AND DATE(created_at) = CURDATE() AND status = 'Paid'
        """, (staff_user_id,))
        customers_data = cursor.fetchone()
        total_customers = customers_data['total_customers'] if customers_data else 0
        
        return jsonify({
            'success': True,
            'username': username,
            'f_name': user_result['f_name'] or '',
            'l_name': user_result['l_name'] or '',
            'role': user_result['role'] or '',
            'created_at': user_result['created_at'].isoformat() if user_result['created_at'] else '',
            'total_earnings': float(total_earnings),
            'total_customers': int(total_customers)
        })
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/admins', methods=['POST'])
def create_admin():
    """Create a new admin account."""
    data = request.get_json(silent=True) or {}
    return _create_admin_account(data)

# =====================================================
# ERROR HANDLERS
# =====================================================

@app.errorhandler(404)
def not_found(error):
    return jsonify({'success': False, 'message': 'Endpoint not found'}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({'success': False, 'message': 'Internal server error'}), 500

# =====================================================
# MAIN
# =====================================================

if __name__ == '__main__':
    print("\n" + "="*50)
    print("Restaurant Hub Flask Backend Starting...")
    print("="*50)
    print("Server running at: http://localhost:5000")
    print("API Base URL: http://localhost:5000/api")
    print("="*50 + "\n")
    
    app.run(debug=True, host='0.0.0.0', port=5000)
