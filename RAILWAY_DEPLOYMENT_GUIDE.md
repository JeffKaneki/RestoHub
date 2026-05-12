# RestoHub Railway Deployment Guide

Complete step-by-step guide to deploy RestoHub on Railway.app

## 🚀 Overview

Railway.app is the easiest way to deploy RestoHub because:
- ✅ Free tier with generous limits
- ✅ PostgreSQL database included
- ✅ Automatic deployments from GitHub
- ✅ Both frontend and backend in one place
- ✅ No credit card required for free tier
- ✅ Custom domains supported
- ✅ Scales easily when needed

## 📋 What's Already Configured

Your project has been prepared with:
- ✅ `Procfile` - Railway build configuration
- ✅ `wsgi.py` - WSGI entry point for gunicorn
- ✅ `requirements.txt` - Updated with PostgreSQL support
- ✅ `backend/app.py` - Updated for environment variables and PostgreSQL
- ✅ `config.js` - Dynamic API URL detection
- ✅ `.env.example` - Environment variables template
- ✅ `.gitignore` - Git configuration

## 🎯 Step 1: Push Code to GitHub

### If you don't have Git/GitHub set up:

```bash
# Initialize Git
git init

# Add all files
git add .

# Create first commit
git commit -m "Initial commit: RestoHub deployment"

# Add remote (create a repo on github.com first!)
git remote add origin https://github.com/YOUR-USERNAME/restohub.git
git branch -M main
git push -u origin main
```

### If you already have code on GitHub:
Just push your latest changes:
```bash
git add .
git commit -m "Update for Railway deployment"
git push
```

---

## 🎯 Step 2: Create Railway Account

1. Go to [railway.app](https://railway.app)
2. Click **"Start Free"**
3. Sign up with GitHub (recommended for easy deployment)
4. Grant Railway access to your repositories

---

## 🎯 Step 3: Create PostgreSQL Database

1. In Railway Dashboard, click **"New Project"**
2. Select **"Provision PostgreSQL"**
3. Wait 1-2 minutes for database to spin up
4. Click on the PostgreSQL service to see credentials
5. **Note the DATABASE_URL** (you'll need it later)

---

## 🎯 Step 4: Create Web Service (Backend + Frontend)

1. In the same project, click **"New"** → **"GitHub Repo"**
2. Select your RestoHub repository
3. Choose the `main` branch

### Configure Build Settings:

- **Environment Variable**: Add these variables by clicking **"Add Variable"**:

```
SECRET_KEY=restohub-secret-key-2024-change-me
FLASK_ENV=production
```

**DO NOT add DATABASE_URL** - Railway automatically creates it from PostgreSQL service!

4. Railway will detect `Procfile` and start building

---

## 🎯 Step 5: Initialize Database

Once your web service is deployed:

1. Click on your **Web Service** in Railway
2. Go to the **"Logs"** tab and find your deployed URL
3. You should see: `Your app is running at: https://your-app.up.railway.app`

### Connect to PostgreSQL from your local machine:

```bash
# Using psql (PostgreSQL client)
# Get DATABASE_URL from your Railway PostgreSQL service

psql "YOUR_DATABASE_URL"
```

Or use Railway's **PostgreSQL Editor** in the dashboard:

1. Click your **PostgreSQL** service
2. Go to **"Data"** tab
3. Paste contents of `database/restohub_db_postgresql.sql`
4. Execute the SQL

### Alternative: Use Python script to initialize:

```bash
# In your local RestoHub directory
python3 << 'EOF'
import psycopg2
import os
from urllib.parse import urlparse

# Get DATABASE_URL from Railway
url = os.getenv('DATABASE_URL')  # Set this in your terminal first

if not url:
    print("ERROR: DATABASE_URL not set")
    exit(1)

conn = psycopg2.connect(url)
cursor = conn.cursor()

# Read and execute SQL
with open('database/restohub_db_postgresql.sql', 'r') as f:
    sql = f.read()
    cursor.execute(sql)

conn.commit()
cursor.close()
conn.close()
print("✅ Database initialized successfully!")
EOF
```

---

## 🎯 Step 6: Create First Admin User

Once database is initialized:

1. Go to your deployed app: `https://your-app.up.railway.app/loginUI.html`
2. You should see a registration/admin creation screen
3. Create your first admin account with:
   - Username: (your choice)
   - Password: (strong password)
   - Name: Your Name

---

## 🎯 Step 7: Get Custom Domain (Optional)

1. In Railway dashboard, click your **Web Service**
2. Go to **"Settings"** tab
3. Under **"Domains"**, click **"Add Domain"**
4. Options:
   - **Free Railway subdomain**: `your-name.up.railway.app`
   - **Custom domain**: Connect your own domain (DNS configuration required)

---

## 📝 Environment Variables Explained

| Variable | Value | Notes |
|----------|-------|-------|
| `SECRET_KEY` | Any random string | Used for Flask session encryption. Change this! |
| `FLASK_ENV` | `production` | Must be production for Railway |
| `DATABASE_URL` | Automatic | Railway creates this from PostgreSQL service |
| `ALLOWED_ORIGINS` | `https://your-app.up.railway.app` | CORS origins (auto-detected in code) |

---

## 🧪 Testing Your Deployment

### 1. Test Frontend:
```
https://your-app.up.railway.app/
```
Should redirect to login page

### 2. Test API:
```
https://your-app.up.railway.app/api/health
```
Should return:
```json
{"status": "healthy", "database": true}
```

### 3. Test Login:
Go to `https://your-app.up.railway.app/loginUI.html` and try to login

### 4. View Logs:
In Railway dashboard → Web Service → Logs
Check for any errors

---

## 🚨 Troubleshooting

### Problem: "502 Bad Gateway"
- **Solution**: Check logs in Railway dashboard. Usually database connection issue.
- Verify DATABASE_URL is set correctly
- Check if SQL schema was initialized

### Problem: "Cannot connect to database"
- **Solution**: Go to PostgreSQL service in Railway, verify it's running
- Check DATABASE_URL matches the PostgreSQL service

### Problem: "API returns 404"
- **Solution**: Check if wsgi.py exists and is readable
- Verify backend/app.py has proper imports for psycopg2

### Problem: "Login not working"
- **Solution**: Check if admin user was created
- Verify you can connect to PostgreSQL database
- Check CORS settings in Railway environment

### Problem: "Changes not deploying"
- **Solution**: 
  - Make sure you pushed to GitHub: `git push`
  - Railway should auto-deploy within 1-2 minutes
  - Check Railway dashboard for build logs

---

## 📊 Free Tier Limits (Updated May 2026)

| Feature | Limit |
|---------|-------|
| Compute (Web Service) | 750 hrs/month (enough for 24/7 on one project) |
| PostgreSQL Storage | 1 GB |
| Bandwidth | Unlimited |
| Projects | Unlimited |
| Team Members | 1 (free tier) |

**For higher usage, upgrade anytime to paid tier ($5/month minimum)**

---

## 🔄 Continuous Deployment

After initial setup:

1. Make changes locally
2. Commit and push to GitHub:
   ```bash
   git add .
   git commit -m "Your changes"
   git push
   ```
3. Railway automatically deploys within 1-2 minutes
4. Check deployment status in Railway dashboard

---

## 🔐 Security Tips

1. **Change SECRET_KEY** after deployment
   - In Railway → Web Service → Variables
   - Set to a random string

2. **Change Admin Password**
   - Log in and update in Settings

3. **Enable HTTPS**
   - Railway enables this by default

4. **Regular Backups**
   - Export PostgreSQL data weekly
   - Store in secure location

5. **Monitor Logs**
   - Check Railway logs for errors
   - Set up email alerts (premium feature)

---

## 📞 Support

### Railroad-specific Issues:
- [Railway Documentation](https://docs.railway.app)
- [Railway Discord Community](https://discord.gg/railway)

### RestoHub-specific Issues:
- Check the `backend/README.md` for API documentation
- Check database schema in `database/restohub_db_postgresql.sql`

---

## ✅ Checklist Before Going Live

- [ ] Code pushed to GitHub
- [ ] Railway account created
- [ ] PostgreSQL database provisioned
- [ ] Web service deployed
- [ ] Database schema initialized
- [ ] Admin user created
- [ ] Tested login functionality
- [ ] Tested API endpoints
- [ ] Custom domain configured (if using)
- [ ] SECRET_KEY changed
- [ ] Admin password changed

---

**You're all set! 🎉 Your RestoHub is now live on Railway!**

For questions or issues, check the Railway dashboard logs first.
