# Database Schema Update & Registration Form Changes

## Summary of Changes

### 1. Database Migration
Added `f_name` and `l_name` columns to the `users` table:

```sql
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS f_name VARCHAR(50) DEFAULT NULL AFTER password_hash,
ADD COLUMN IF NOT EXISTS l_name VARCHAR(50) DEFAULT NULL AFTER f_name;
```

### 2. Backend Changes (app.py)
Updated registration endpoints to include first name and last name validation:
- **`_create_admin_account()`**: Now requires `f_name` and `l_name` parameters
- **`create_staff()`**: Now requires `f_name` and `l_name` parameters for staff creation

### 3. Frontend Changes (script.js)
Updated registration forms and functions:
- **`createStaff()` function**: Now collects and validates first name and last name
- **`createAdmin()` function**: Now collects and validates first name and last name
- **Registration forms**: Added "First name" and "Last name" input fields to both staff and admin creation panels
- **`createStaffAccount()` and `createAdminAccount()` functions**: Now pass f_name and l_name to API

## Steps to Apply Changes

### 1. Run Database Migration
Execute the migration script on your MySQL database:
```bash
mysql -u root -p < database/add_user_names.sql
```

Or manually run in your MySQL client:
```sql
USE restohub_db;
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS f_name VARCHAR(50) DEFAULT NULL AFTER password_hash,
ADD COLUMN IF NOT EXISTS l_name VARCHAR(50) DEFAULT NULL AFTER f_name;
```

### 2. Start the Backend
The backend code is already updated. Simply restart the Flask application:
```bash
cd backend
python app.py
```

### 3. Test the System
1. Log in to the system as an admin
2. Navigate to the Staff Management section
3. Create a new staff account - you'll now see:
   - First name field (required)
   - Last name field (required)
   - Username field (required)
   - Password fields (required)
4. Try creating an admin account - same fields required
5. All fields are now mandatory

## Validation
- First name and last name are **required** fields
- Username and password remain required
- Password must be at least 6 characters
- Cannot create accounts without all required information

## Files Modified
- `database/add_user_names.sql` - New migration script
- `backend/app.py` - Updated registration endpoints
- `script.js` - Updated registration forms and functions
