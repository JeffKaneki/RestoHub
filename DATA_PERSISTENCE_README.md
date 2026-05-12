# Data Persistence in RestoHub

## Overview
RestoHub uses a hybrid approach for data persistence:
- **Backend Database**: MySQL for permanent storage
- **Frontend Cache**: localStorage for session data
- **Flask Sessions**: Server-side session management

## Key Data Structures

### Orders
- Active orders stored in `orders` table
- Archived orders stored in `order_history` table
- Daily aggregates in `daily_earnings` table

### Users & Authentication
- User credentials stored in `users` table with bcrypt hashing
- Session management via Flask sessions
- Current user stored in sessionStorage as `currentSession` (cleared when tab closes)

### Menu Items
- Menu items stored in `menu` table
- Cached in frontend for quick access

### Order History
- Complete order history persists via API
- localStorage stores `orderHistory` for session reference
- order_history table maintains permanent record

## Data Flow

1. **Creating an Order**
   - Order created in `orders` table with status "Seated"
   - When paid, updates to "Paid" and updates daily_earnings
   - On session end, moved to order_history

2. **Dashboard Stats**
   - Today's earnings from daily_earnings table
   - Historical data from order_history table
   - Monthly aggregates from daily_earnings

3. **Customer History**
   - Displayed from orderHistory array (localStorage)
   - Most recent receipts shown first
   - Full history available via API
