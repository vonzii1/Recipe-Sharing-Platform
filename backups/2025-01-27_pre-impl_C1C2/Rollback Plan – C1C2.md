# Rollback Plan – C1 & C2 Security Controls

**Date:** 2025-01-27  
**Purpose:** Emergency rollback procedures if C1 or C2 implementation causes issues

## 🚨 Emergency Rollback Procedures

### 4.1 Code Rollback

#### If new middleware breaks login or sessions:

**Option 1: Git Revert (Recommended)**
```bash
# Revert the last commit
git revert HEAD

# Or revert to specific commit
git revert <commit-hash>
```

**Option 2: Hard Reset (Use with caution)**
```bash
# Reset to baseline commit
git reset --hard <baseline-hash>

# Force push to update remote (if needed)
git push --force-with-lease origin feat/security-C1C2
```

**Option 3: Switch Back to Main**
```bash
# Switch to main branch
git switch main

# Pull latest changes
git pull origin main
```

### 4.2 Database Rollback

#### If lockout or login counter causes DB errors:

**MongoDB Restore Command:**
```bash
# Restore from backup
mongorestore --uri="mongodb+srv://<user>:<pass>@<cluster>/appdb" \
  --db appdb \
  backups/2025-01-27_pre-impl_C1C2/mongo_dump/appdb
```

**Alternative Restore:**
```bash
# If using MongoDB Atlas
# 1. Go to Atlas dashboard
# 2. Navigate to Collections
# 3. Use "Import Data" to restore from backup files
```

### 4.3 Package Rollback

#### If new packages cause conflicts:

```bash
# Remove problematic packages
npm uninstall cookie-parser csurf express-rate-limit express-slow-down

# Reinstall from package.json.backup
cp backups/2025-01-27_pre-impl_C1C2/package.json.backup package.json
npm install
```

### 4.4 Environment Rollback

#### If environment variables cause issues:

```bash
# Restore .env from backup
cp backups/2025-01-27_pre-impl_C1C2/.env.backup .env

# Restart server
npm start
```

## 🔍 Rollback Triggers

**Immediate rollback required if:**
- Users cannot log in
- Sessions are not working
- API endpoints return 500 errors
- Database connection issues
- Application crashes on startup
- Rate limiting blocks legitimate users

## 📋 Rollback Checklist

- [ ] Stop the application server
- [ ] Identify the specific issue (C1 or C2 related)
- [ ] Choose appropriate rollback method
- [ ] Execute rollback procedure
- [ ] Restart application
- [ ] Verify functionality is restored
- [ ] Test critical user flows (login, registration, API calls)
- [ ] Document the issue for future reference
- [ ] Notify team/users if production was affected

## 🚀 Post-Rollback Actions

1. **Analyze the Issue:**
   - Review logs for error messages
   - Identify which security control caused the problem
   - Document the failure mode

2. **Plan Fix:**
   - Adjust implementation approach
   - Test in isolated environment
   - Consider gradual rollout

3. **Communicate:**
   - Update team on rollback status
   - Document lessons learned
   - Plan next implementation attempt

## 📞 Emergency Contacts

- **Development Team:** [Your team contact]
- **Database Admin:** [Your DB admin contact]
- **DevOps/Infrastructure:** [Your infrastructure contact]

---

**⚠️ IMPORTANT:** Always test rollback procedures in a staging environment before implementing C1 & C2 controls in production.
