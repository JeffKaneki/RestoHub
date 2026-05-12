# 🚀 InfinityFree + Railway Deployment Guide

## Overview
Since InfinityFree doesn't support Python, we'll deploy:
- **Frontend (HTML/CSS/JS)** → InfinityFree (free static hosting)
- **Backend (Python Flask + PostgreSQL)** → Railway (free Python hosting)

## 📋 Step-by-Step Deployment

### Phase 1: Deploy Backend to Railway (5 min)

1. **Go to Railway**: https://railway.app
2. **Create Account**: Sign up with GitHub
3. **New Project** → **Provision PostgreSQL**
4. **Add Web Service** → **GitHub Repo** → Select `JeffKaneki/RestoHub`
5. **Choose branch**: `master`
6. **Add Environment Variables**:
   ```
   SECRET_KEY = your-secret-key-here
   FLASK_ENV = production
   ```
7. **Initialize Database**:
   - Click PostgreSQL service → Data tab
   - Paste contents of `database/restohub_db_postgresql.sql`
   - Execute
8. **Create Admin User**:
   - Visit `https://your-railway-app.up.railway.app/loginUI.html`
   - Create first admin account
9. **Note your Railway URL**: `https://your-railway-app.up.railway.app`

---

### Phase 2: Deploy Frontend to InfinityFree (10 min)

1. **Go to InfinityFree**: https://infinityfree.net
2. **Create Account**: Sign up for free hosting
3. **Login to Control Panel**
4. **Go to File Manager**
5. **Upload Files**:
   - Upload `frontend-static.zip` (created above)
   - Extract/unzip the files
   - Move files to `htdocs/` directory

6. **Update API URL**:
   - In File Manager, edit `config.js`
   - Change this line:
     ```javascript
     BACKEND_URL: 'https://your-backend-app.up.railway.app', // ← Change this!
     ```
   - Replace with your actual Railway URL

7. **Set Index File**:
   - In InfinityFree control panel → **Settings** → **Index Files**
   - Make sure `index.html` is listed first

---

### Phase 3: Test Everything

1. **Test Frontend**: `https://your-site.infinityfree.app`
   - Should load login page ✅

2. **Test API Connection**:
   - Open browser console (F12)
   - Should see: `[RestoHub Config] Backend URL: https://your-railway-app.up.railway.app`

3. **Test Login**:
   - Try logging in with admin credentials
   - Should connect to Railway backend ✅

---

## 🔧 Files to Upload to InfinityFree

Upload these files to `htdocs/` directory:
- `index.html`
- `loginUI.html`
- `customerMenu.html`
- `style.css`
- `config.js` (edited with your Railway URL)
- `common.js`
- `api-service.js`
- `login.js`
- `register.js`
- `script.js`

---

## 💰 Cost Breakdown

| Service | Cost | Purpose |
|---------|------|---------|
| **InfinityFree** | FREE | Static frontend hosting |
| **Railway** | FREE | Python backend + PostgreSQL |
| **TOTAL** | **$0/month** | ✅ |

---

## 🌟 Advantages of This Setup

✅ **Completely Free**
✅ **No Credit Card Required**
✅ **Reliable Hosting**
✅ **Custom Domain Support**
✅ **Automatic HTTPS**
✅ **Scalable**

---

## 🆘 Troubleshooting

### Problem: "API connection failed"
**Solution**: Check that you updated `config.js` with the correct Railway URL

### Problem: "Login not working"
**Solution**: Make sure Railway backend is running and database is initialized

### Problem: "Files not loading"
**Solution**: Ensure all files are in `htdocs/` directory on InfinityFree

### Problem: "Mixed content error"
**Solution**: Both InfinityFree and Railway use HTTPS, so this shouldn't happen

---

## 📞 Support

- **InfinityFree**: https://infinityfree.net/support
- **Railway**: https://docs.railway.app

---

## ✅ Checklist

- [ ] Railway account created
- [ ] PostgreSQL database provisioned
- [ ] Backend deployed to Railway
- [ ] Database initialized
- [ ] Admin user created
- [ ] InfinityFree account created
- [ ] Frontend files uploaded
- [ ] config.js updated with Railway URL
- [ ] Tested login and dashboard

---

**Ready? Start with Railway deployment, then upload frontend to InfinityFree!** 🚀