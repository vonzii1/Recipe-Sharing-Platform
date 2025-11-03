require('dotenv').config();
const fs = require('fs');
const { s3Upload } = require('./s3');
const express = require('express');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const helmet = require('helmet');
const { body, validationResult } = require('express-validator');
const winston = require('winston');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const jwt = require('jsonwebtoken');
const session = require('express-session');
const csrf = require('csurf');
const cookieParser = require('cookie-parser');
const User = require('./models/User');
const Recipe = require('./models/Recipe');
const { v4: uuidv4 } = require('uuid');
const Notification = require('./models/Notification');
const slowDown = require('express-slow-down');

// Create logs directory if it doesn't exist
if (!fs.existsSync('logs')) {
  fs.mkdirSync('logs');
}

// Configure Winston logger (if not already configured)
if (!global.logger) {
  global.logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    ),
    transports: [
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.colorize(),
          winston.format.simple()
        )
      }),
      new winston.transports.File({ 
        filename: 'logs/security.log',
        level: 'info'
      })
    ]
  });
}

// Rate limiting for general API endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: { 
    success: false,
    message: 'Too many requests, please try again later.' 
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next, options) => {
    logger.warn({
      event: 'api_rate_limit_hit',
      ip: req.ip,
      path: req.path,
      method: req.method,
      timestamp: new Date().toISOString()
    });
    res.status(options.statusCode).json(options.message);
  }
});

// Login rate limiter
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP + email to 5 login attempts per windowMs
  message: {
    success: false,
    message: 'Too many login attempts, please try again after 15 minutes',
    retryAfter: 15 * 60 // in seconds
  },
  standardHeaders: true,
  legacyHeaders: true, // Enable legacy headers for better compatibility
  keyGenerator: (req) => {
    // Get the IP address from various possible headers
    const ip = req.ip || 
              req.headers['x-forwarded-for'] || 
              req.connection?.remoteAddress || 
              req.socket?.remoteAddress ||
              'unknown-ip';
    
    // Get email from request body or use a default value
    const email = (req.body && req.body.email) ? 
                 req.body.email.toString().toLowerCase().trim() : 
                 'no-email';
    
    // Create a consistent key and sanitize it
    const key = `login_${ip}_${email}`.replace(/[^a-z0-9_]/gi, '_');
    
    // Log the generated key for debugging
    console.log(`[RATE_LIMIT] Generated key: ${key}`);
    return key;
  },
  handler: (req, res, next, options) => {
    const ip = req.ip || 'unknown-ip';
    const email = (req.body && req.body.email) ? req.body.email : 'no-email';
    
    console.log(`[RATE_LIMIT] Rate limit exceeded for IP: ${ip}, Email: ${email}`);
    
    // Log the rate limit event
    logger.warn({
      event: 'login_rate_limit_hit',
      ip: ip,
      email: email,
      path: req.path,
      method: req.method,
      timestamp: new Date().toISOString()
    });
    
    res.status(429).json({
      success: false,
      message: 'Too many login attempts, please try again after 15 minutes',
      retryAfter: Math.ceil(options.windowMs / 1000) // in seconds
    });
  },
  onLimitReached: (req, res, options) => {
    const ip = req.ip || 'unknown-ip';
    const email = (req.body && req.body.email) ? req.body.email : 'no-email';
    console.log(`[RATE_LIMIT] Rate limit reached for IP: ${ip}, Email: ${email}`);
  },
  skipFailedRequests: false,
  skipSuccessfulRequests: false,
  // Use the default in-memory store that comes with express-rate-limit
  store: new (require('express-rate-limit').MemoryStore)({
    // 1 hour expiration for rate limit counters
    expiration: 60 * 60 * 1000,
    // Optional: Prefix for all keys in the store
    prefix: 'rl:'
  })
});

// Create Express app
const app = express();

// Request logger middleware
app.use((req, res, next) => {
  console.log(`➡️  ${req.method} ${req.url}`);
  next();
});

// Initialize middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Configure CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

// Configure session
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Configure Passport for Google OAuth
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: "/api/auth/google/callback"
}, async (accessToken, refreshToken, profile, done) => {
  try {
    let user = await User.findOne({ googleId: profile.id });
    
    if (!user) {
      user = new User({
        googleId: profile.id,
        email: profile.emails[0].value,
        name: profile.displayName,
        avatar: profile.photos[0].value
      });
      await user.save();
    }
    
    return done(null, user);
  } catch (error) {
    return done(error, null);
  }
}));

// Serialize/deserialize user
passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// CSRF protection
const csrfProtection = csrf({
  cookie: {
    key: '_csrf',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'strict',
    maxAge: 60 * 60 * 24 // 24 hours
  }
});

// Apply rate limiting
app.use('/api/', apiLimiter);
app.use('/api/auth/login', loginLimiter);

// Routes
app.get('/api/csrf-token', csrfProtection, (req, res) => {
  const token = req.csrfToken();
  res.cookie('XSRF-TOKEN', token, {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'strict',
    maxAge: 60 * 60 * 24 * 1000 // 24 hours
  });
  res.json({ csrfToken: token });
});

// Import and use route files
const authRoutes = require('./routes/authRoutes');
const recipeRoutes = require('./routes/recipeRoutes');
const userRoutes = require('./routes/userRoutes');

app.use('/api/auth', authRoutes);
app.use('/api/recipes', recipeRoutes);
app.use('/api/users', userRoutes);

// Error handling middleware
const errorHandler = (err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : {}
  });
};

app.use(errorHandler);

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../client/build')));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/build/index.html'));
  });
}

// Start the server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});

// Export the app for testing
module.exports = {
  app,
  loginLimiter,
  apiLimiter
};
