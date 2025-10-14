# Change Plan – Milestone 2 (C1 & C2 Security Controls)

**Date:** 2025-01-27  
**Purpose:** Detailed implementation plan for secure cookies + CSRF protection and rate limiting + lockout controls

## 📋 Implementation Overview

| Step | Control | Target File | Action | Test Expected |
|------|---------|-------------|--------|---------------|
| 1 | C1: Secure Cookies + CSRF | server.js, /routes/auth.js | Add cookie options (HttpOnly, Secure, SameSite); add csurf middleware to POST routes | Cookie flags visible in DevTools; invalid CSRF returns 403 |
| 2 | C2: Rate Limiting + Lockout | server.js, /routes/auth.js | Add global limiter (1000 req/15 min), login limiter (5 fails → 15-min lock) | 429 "Too Many Requests" shown during stress test; locked account denied login |

---

## 🔐 Control C1: Secure Cookies + CSRF Protection

### Files to Modify:
- `server.js` - Main application file
- `routes/authRoutes.js` - Authentication routes

### Implementation Steps:

#### Step 1.1: Install Dependencies
```bash
npm install cookie-parser@1.4.6 csurf@1.11.0
```

#### Step 1.2: Update server.js
```javascript
// Add imports
const cookieParser = require('cookie-parser');
const csrf = require('csurf');

// Add middleware after express.json()
app.use(cookieParser());

// Configure CSRF protection
const csrfProtection = csrf({
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict'
    }
});

// Apply CSRF to POST routes
app.use('/api/auth/login', csrfProtection);
app.use('/api/auth/register', csrfProtection);
app.use('/api/recipes', csrfProtection);
```

#### Step 1.3: Update Session Configuration
```javascript
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        sameSite: 'strict',
        maxAge: 24 * 60 * 60 * 1000 // 1 day
    }
}));
```

#### Step 1.4: Update Cookie Settings in authRoutes.js
```javascript
// Update login route cookie
res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 24 * 60 * 60 * 1000
});

// Add CSRF token to response
res.json({
    success: true,
    token,
    user: userData,
    csrfToken: req.csrfToken() // Add this
});
```

### Testing C1:
1. **Cookie Security Test:**
   - Open DevTools → Application → Cookies
   - Verify HttpOnly, Secure, SameSite flags are set

2. **CSRF Protection Test:**
   - Try POST request without CSRF token
   - Should return 403 Forbidden

3. **Valid CSRF Test:**
   - Include CSRF token in request headers
   - Should work normally

---

## 🛡️ Control C2: Rate Limiting + Lockout

### Files to Modify:
- `server.js` - Main application file
- `routes/authRoutes.js` - Authentication routes
- Create new middleware file for lockout logic

### Implementation Steps:

#### Step 2.1: Install Dependencies
```bash
npm install express-rate-limit@7.4.1 express-slow-down@2.0.3
```

#### Step 2.2: Create Rate Limiting Middleware
```javascript
// In server.js
const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');

// Global rate limiter
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // Limit each IP to 1000 requests per windowMs
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
});

// Apply to all routes
app.use(globalLimiter);
```

#### Step 2.3: Create Login-Specific Rate Limiter
```javascript
// Login rate limiter
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit each IP to 5 login attempts per windowMs
    message: 'Too many login attempts, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true, // Don't count successful logins
});

// Apply to login route
app.use('/api/auth/login', loginLimiter);
```

#### Step 2.4: Create Account Lockout Logic
```javascript
// In authRoutes.js - add lockout tracking
const loginAttempts = new Map(); // In-memory store (use Redis in production)

router.post('/login', [
    // ... existing validation
], async (req, res) => {
    const { email, password } = req.body;
    const clientIP = req.ip;
    const lockoutKey = `${email}-${clientIP}`;
    
    // Check if account is locked
    const attempts = loginAttempts.get(lockoutKey) || { count: 0, lastAttempt: 0 };
    const lockoutDuration = 15 * 60 * 1000; // 15 minutes
    
    if (attempts.count >= 5 && (Date.now() - attempts.lastAttempt) < lockoutDuration) {
        return res.status(429).json({
            success: false,
            message: 'Account temporarily locked due to too many failed attempts. Try again later.',
            retryAfter: Math.ceil((lockoutDuration - (Date.now() - attempts.lastAttempt)) / 1000)
        });
    }
    
    try {
        // ... existing login logic
        
        // Reset attempts on successful login
        loginAttempts.delete(lockoutKey);
        
    } catch (err) {
        // Increment failed attempts
        attempts.count += 1;
        attempts.lastAttempt = Date.now();
        loginAttempts.set(lockoutKey, attempts);
        
        // ... existing error handling
    }
});
```

### Testing C2:
1. **Rate Limiting Test:**
   - Make 1000+ requests to any endpoint
   - Should receive 429 "Too Many Requests" after limit

2. **Login Lockout Test:**
   - Attempt login with wrong password 5 times
   - 6th attempt should be blocked for 15 minutes

3. **Successful Login Reset Test:**
   - After failed attempts, successful login should reset counter

---

## 🔄 Implementation Order

1. **Phase 1: C1 Implementation**
   - Install cookie-parser and csurf
   - Update session configuration
   - Add CSRF middleware
   - Test cookie security and CSRF protection

2. **Phase 2: C2 Implementation**
   - Install rate limiting packages
   - Add global rate limiter
   - Add login-specific limiter
   - Implement account lockout logic
   - Test rate limiting and lockout

3. **Phase 3: Integration Testing**
   - Test C1 and C2 together
   - Verify no conflicts between controls
   - Test all authentication flows
   - Performance testing

## 🧪 Testing Checklist

### C1 Testing:
- [ ] Cookies have HttpOnly flag
- [ ] Cookies have Secure flag (in production)
- [ ] Cookies have SameSite=strict
- [ ] CSRF token required for POST requests
- [ ] Invalid CSRF token returns 403
- [ ] Valid CSRF token allows requests

### C2 Testing:
- [ ] Global rate limit works (1000 req/15min)
- [ ] Login rate limit works (5 attempts/15min)
- [ ] Account lockout after 5 failed attempts
- [ ] Lockout duration is 15 minutes
- [ ] Successful login resets attempt counter
- [ ] Rate limit headers are present

### Integration Testing:
- [ ] C1 and C2 work together
- [ ] No performance degradation
- [ ] All existing functionality works
- [ ] Error handling is proper
- [ ] Logs are informative

## 🚨 Rollback Triggers

Immediate rollback if:
- Users cannot log in
- CSRF blocks legitimate requests
- Rate limiting blocks normal usage
- Performance significantly degraded
- Application crashes

## 📊 Success Metrics

- Zero authentication failures for legitimate users
- 100% CSRF protection coverage for POST routes
- Rate limiting prevents abuse without blocking normal usage
- No performance degradation > 10%
- All existing tests pass

This change plan ensures systematic and safe implementation of C1 & C2 security controls.
