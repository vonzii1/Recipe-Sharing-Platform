# Quick Setup Guide - C1 & C2 Implementation

**Current Status:** ✅ Git branch created (`feat/security-C1C2`)

## 🚀 Next Steps (Run these commands):

### 1. Start Your Server (if not running)
```powershell
cd backend
npm start
```
*Keep this running in a separate terminal*

### 2. Run Simple Smoke Tests
```powershell
node backups/2025-01-27_pre-impl_C1C2/simple_smoke_test.js
```

### 3. Install Security Packages
```powershell
# Run the PowerShell script
.\backups/2025-01-27_pre-impl_C1C2/package_versions_script.ps1

# Or manually:
cd backend
npm install cookie-parser@1.4.6 csurf@1.11.0 express-rate-limit@7.4.1 express-slow-down@2.0.3
```

### 4. Create Git Baseline
```powershell
git add -A
git commit -m "Pre-Implementation Baseline – C1 & C2 Security Controls

This commit establishes the working baseline before implementing:
- C1: Secure Cookies + CSRF Protection  
- C2: API Rate Limiting + Lockout / CAPTCHA

Files included:
- server.js (main application)
- routes/authRoutes.js (authentication routes)
- All configuration and deployment files"
```

## 📋 What Each Test Checks:

1. **Server Health** - Server responds on localhost:5000
2. **Recipes API** - GET /api/recipes returns data
3. **Login Endpoint** - POST /api/auth/login handles requests
4. **CORS Headers** - Cross-origin requests work
5. **Session Config** - Session cookies are set
6. **Static Files** - Frontend files serve correctly

## ⚠️ Troubleshooting:

**If smoke tests fail:**
- Make sure your server is running (`npm start` in backend/)
- Check MongoDB connection
- Verify PORT=5000 in your .env file

**If package installation fails:**
- Run `npm cache clean --force`
- Delete `node_modules` folder and run `npm install` again

## 🎯 Expected Results:

- ✅ All smoke tests should pass
- ✅ Security packages should install without errors
- ✅ Git baseline commit should complete successfully

Once these steps complete successfully, you're ready to begin implementing C1 & C2 security controls following the detailed Change Plan document!
