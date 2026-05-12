# RestoHub Backend

Flask REST API server for the Restaurant Management System

## Setup

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Configure database connection in `app.py`:
```python
DB_CONFIG = {
    'host': 'localhost',
    'user': 'root',
    'password': 'password',
    'database': 'restohub'
}
```

3. Run the server:
```bash
python app.py
```

The API will be available at `http://localhost:5000/api`

## Key Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `POST /api/auth/register` - User registration
- `GET /api/auth/check` - Check authentication status

### Orders
- `GET /api/orders` - Get all active orders
- `POST /api/orders` - Create new order
- `GET /api/orders/{id}` - Get order details
- `PUT /api/orders/{id}/status` - Update order status
- `DELETE /api/orders/{id}` - Delete order

### Menu
- `GET /api/menu` - Get menu items
- `POST /api/menu` - Add menu item
- `PUT /api/menu/{id}` - Update menu item
- `DELETE /api/menu/{id}` - Delete menu item

### Dashboard
- `GET /api/dashboard/stats` - Get dashboard statistics
- `GET /api/dashboard/monthly` - Get monthly stats
- `GET /api/dashboard/earnings-by-date` - Get earnings breakdown

### Order History
- `GET /api/order-history` - Get archived orders
