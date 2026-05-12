# RestoHub - Railway Deployment Ready ✅

Your RestoHub system is now configured for easy deployment on **Railway.app** - all-in-one cloud platform!

## 🎯 What Was Done

✅ **Backend Updated for Production**
- Converted from MySQL to PostgreSQL (Railway's default database)
- Added environment variable support
- Updated to use `psycopg2` driver
- Added proper connection pooling for Railway

✅ **Production Server Configuration**
- Created `wsgi.py` for Gunicorn web server
- Created `Procfile` for Railway to know how to run your app
- Updated `requirements.txt` with production-ready packages

✅ **Frontend Made Dynamic**
- Created `config.js` that auto-detects API URL
- Works in development (localhost) and production (Railway)
- Updated all HTML files to use dynamic API detection

✅ **Database Schema Ready**
- Created PostgreSQL schema (`database/restohub_db_postgresql.sql`)
- Compatible with Railway's PostgreSQL service
- Includes sample menu and tables

✅ **Environment Ready**
- Created `.env.example` template
- Created `.gitignore` for safe deployment
- All configuration is environment-variable based

---

## 🚀 Quick Start: Deploy in 10 Minutes

### Step 1: Push to GitHub
```bash
git init
git add .
git commit -m "RestoHub ready for Railway deployment"
git remote add origin https://github.com/YOUR-USERNAME/restohub.git
git push -u origin main
```

### Step 2: Create Railway Account
- Go to [railway.app](https://railway.app)
- Sign up with GitHub
- No credit card needed for free tier

### Step 3: Create Project on Railway
1. Click "New Project"
2. Select "Provision PostgreSQL"
3. Click "New" → "GitHub Repo" → Select your RestoHub repo
4. Railway will automatically detect settings and deploy!

### Step 4: Initialize Database
1. Go to Railway PostgreSQL service settings
2. Copy `database/restohub_db_postgresql.sql` contents
3. Paste into Railway's PostgreSQL editor and execute
4. Done! 🎉

### Step 5: Access Your App
```
https://your-app.up.railway.app
```

---

## 📋 Files Ready for Deployment

| File | Purpose |
|------|---------|
| `Procfile` | Tells Railway how to run the app |
| `wsgi.py` | WSGI application entry point |
| `requirements.txt` | Updated with PostgreSQL & gunicorn |
| `backend/app.py` | Updated for PostgreSQL & environment variables |
| `config.js` | Dynamic API URL detection |
| `database/restohub_db_postgresql.sql` | PostgreSQL schema |
| `.env.example` | Environment variable template |
| `.gitignore` | Safe git configuration |

---

## 📖 Full Guide

For detailed step-by-step instructions, see:
👉 [RAILWAY_DEPLOYMENT_GUIDE.md](./RAILWAY_DEPLOYMENT_GUIDE.md)

---

## 🔑 What You Do on Railway Dashboard

**Only 3 things:**

1. **Add Environment Variables**
   ```
   SECRET_KEY = (anything secure)
   FLASK_ENV = production
   ```

2. **Initialize Database**
   - Copy SQL from `database/restohub_db_postgresql.sql`
   - Run in Railway PostgreSQL editor

3. **Create Admin User**
   - Visit your deployed URL
   - Create first admin account

**That's it!** The rest is automatic. ✅

---

## 💡 Key Features

- ✅ **No Configuration Hell** - Works out of the box
- ✅ **Database Included** - PostgreSQL auto-provisioned
- ✅ **SSL/HTTPS** - Automatic from Railway
- ✅ **Auto-Scaling** - Handles traffic spikes
- ✅ **Free to Start** - $5/month when you need more
- ✅ **Easy Updates** - Just push to GitHub, Railway deploys automatically

---

## 🧪 Testing Locally First (Optional)

If you want to test locally before deploying:

```bash
# Install dependencies
pip install -r backend/requirements.txt

# Set environment variables
$env:DATABASE_URL = "postgresql://user:pass@localhost/restohub_db"
$env:FLASK_ENV = "development"

# Run Flask
cd backend
python app.py
```

Then visit: `http://localhost:5000`

---

## 🆘 Need Help?

1. **Check Railway Dashboard**
   - Click your Web Service → Logs → Read error messages

2. **Check Deployment Guide**
   - [RAILWAY_DEPLOYMENT_GUIDE.md](./RAILWAY_DEPLOYMENT_GUIDE.md) has troubleshooting

3. **Database Issues?**
   - Check `database/restohub_db_postgresql.sql` was executed
   - Verify admin user exists

4. **API Not Responding?**
   - Check `/api/health` endpoint
   - Check `backend/app.py` imported correctly

---

## ✅ Before You Deploy

- [ ] Push code to GitHub
- [ ] Create Railway account
- [ ] Read RAILWAY_DEPLOYMENT_GUIDE.md
- [ ] Follow all 5 steps in Quick Start above
- [ ] Test login and dashboard

---

**Ready? Let's go! Deploy now on Railway.app →**

Questions? Check the detailed guide: [RAILWAY_DEPLOYMENT_GUIDE.md](./RAILWAY_DEPLOYMENT_GUIDE.md)
