# RestoHub Database Setup Script
# This script initializes the MySQL database for the Restaurant Management System

# Configuration
$MySQLUser = "root"
$MySQLPassword = "password"  # Change this to your MySQL password
$DatabaseName = "restohub"
$SQLFile = ".\database\restohub_db.sql"

# Colors for output
$Green = "Green"
$Red = "Red"
$Yellow = "Yellow"

Write-Host "RestoHub Database Setup Script" -ForegroundColor $Yellow
Write-Host "================================" -ForegroundColor $Yellow

# Check if MySQL is installed
Write-Host "Checking for MySQL installation..." -ForegroundColor $Yellow
$MySQLPath = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"

if (-not (Test-Path $MySQLPath)) {
    Write-Host "MySQL not found at expected location. Please install MySQL." -ForegroundColor $Red
    exit 1
}

Write-Host "MySQL found!" -ForegroundColor $Green

# Check if SQL file exists
if (-not (Test-Path $SQLFile)) {
    Write-Host "SQL file not found: $SQLFile" -ForegroundColor $Red
    exit 1
}

Write-Host "SQL file found!" -ForegroundColor $Green

# Create database and import schema
Write-Host "`nCreating database and importing schema..." -ForegroundColor $Yellow

try {
    & $MySQLPath -u $MySQLUser -p$MySQLPassword < $SQLFile
    Write-Host "Database setup completed successfully!" -ForegroundColor $Green
} catch {
    Write-Host "Error setting up database: $_" -ForegroundColor $Red
    exit 1
}

Write-Host "`nSetup complete! You can now run the application." -ForegroundColor $Green
