#!/usr/bin/env python3
"""Initialize RestoHub database with schema and sample data"""

import mysql.connector
from mysql.connector import Error
import os

# Database connection config
config = {
    'host': 'localhost',
    'port': 3306,
    'user': 'root',
    'password': ''
}

def run_sql_file(connection, file_path):
    """Execute SQL file"""
    try:
        with open(file_path, 'r') as sql_file:
            sql_content = sql_file.read()
        
        # Split by semicolon and execute each statement
        statements = sql_content.split(';')
        cursor = connection.cursor()
        
        for statement in statements:
            statement = statement.strip()
            if statement:
                try:
                    cursor.execute(statement)
                except Error as e:
                    print(f"Error executing statement: {e}")
                    # Continue with next statement
        
        connection.commit()
        print(f"[OK] Database initialized successfully from {file_path}")
        cursor.close()
        return True
    except Exception as e:
        print(f"[ERROR] Failed to run SQL file: {e}")
        return False

try:
    # Connect to MySQL
    connection = mysql.connector.connect(**config)
    
    if connection.is_connected():
        print("[OK] Connected to MySQL server")
        
        # Run the main database schema file
        db_file = os.path.join(
            os.path.dirname(__file__),
            'database',
            'restohub_db.sql'
        )
        
        if os.path.exists(db_file):
            run_sql_file(connection, db_file)
        else:
            print(f"[ERROR] Database file not found: {db_file}")
        
        connection.close()
        print("[OK] Database initialization complete")
    else:
        print("[ERROR] Failed to connect to MySQL")
        
except Error as e:
    print(f"[ERROR] MySQL connection error: {e}")
