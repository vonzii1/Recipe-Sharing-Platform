require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const csrf = require('csurf');
const csrfProtection = csrf({ cookie: true });

// Initialize Express app
const app = express();

// Basic middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(helmet());

// Session middleware
app.use(session({
  secret: process.env.SESSION_SECRET || '231068faa0dabc7d0154fad74b54f642d2ba0f4c22d2bf9b16384c42f67245b232068b3f40181ab2f7a6c858470f5312e091a5204b62cd326e6ea0c362a2d6cb',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'strict',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// CSRF protection
app.use(csrfProtection);

// Add CSRF token to all responses
app.use((req, res, next) => {
  res.cookie('XSRF-TOKEN', req.csrfToken(), {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: false,
    sameSite: 'strict'
  });
  next();
});

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  console.log('Headers:', JSON.stringify(req.headers, null, 2));
  console.log('Cookies:', req.cookies);
  console.log('---');
  next();
});

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

// Global rate limiting for all API routes
const globalRateLimit = rateLimit({
  windowMs: 60 * 1000,       // 1 minute window
  max: 10,                   // limit each IP to 10 requests per window
  message: { 
    success: false,
    message: 'Global rate limit exceeded. Please try again later.',
    code: 429
  },
  standardHeaders: true,     // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false,      // Disable the `X-RateLimit-*` headers
  keyGenerator: (req) => {
    // For testing, we can use a custom key generator
    const testType = req.headers['x-test-type'] || 'regular';
    return `${req.ip}:${testType}`;
  },
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many requests, please try again later.',
      timestamp: new Date().toISOString(),
      retryAfter: 60 // seconds
    });
  }
});

// Export the rate limiter for use in auth routes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 login attempts per windowMs
  message: {
    success: false,
    message: 'Too many login attempts from this IP, please try again after 15 minutes',
    code: 429
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Apply global rate limiting to all API routes
app.use('/api/', globalRateLimit);

// Make loginLimiter available for import in other files
module.exports = { loginLimiter };

// CSRF token endpoint
app.get('/api/csrf-token', (req, res) => {
  res.json({ 
    success: true,
    csrfToken: req.csrfToken(),
    message: 'CSRF token generated successfully'
  });
});

// Protected test endpoint
app.post('/api/protected-action', (req, res) => {
  res.json({
    success: true,
    message: 'This action is protected by CSRF',
    data: req.body
  });
});

// Test endpoint for global rate limiting
app.get('/api/global-rate-test', (req, res) => {
  res.json({
    success: true,
    message: 'This is a globally rate-limited test endpoint',
    timestamp: new Date().toISOString()
  });
});

// Keep the original rate-test endpoint for backward compatibility
app.get('/api/rate-test', (req, res) => {
  res.json({
    success: true,
    message: 'This is a rate-limited test endpoint',
    timestamp: new Date().toISOString(),
    headers: req.headers
  });
});

// Import routes
console.log('Loading routes...');

// Import and log auth routes
const authRoutes = require('./routes/authRoutes');
console.log('Auth routes loaded');

// Import recipes routes
const recipesRoutes = require('./routes/recipes');
console.log('Recipes routes loaded');

// Use auth routes
console.log('Mounting auth routes at /api/auth');
app.use('/api/auth', (req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} (auth routes)`);
  next();
}, authRoutes);

// Use recipes routes at /api/recipes
console.log('Mounting recipes routes at /api/recipes');
app.use('/api/recipes', (req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} (recipes routes)`);
  next();
}, recipesRoutes);

// Log all routes for debugging
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} (no route matched)`);
  next();
});

// Database connection
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/recipe-app', {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => console.log('✅ Connected to MongoDB'))
.catch(err => console.error('❌ MongoDB connection error:', err));

// Simple test route
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error stack:', err.stack);
  console.error('Error details:', {
    message: err.message,
    name: err.name,
    code: err.code,
    status: err.status,
    statusCode: err.statusCode,
    headers: req.headers,
    url: req.originalUrl,
    method: req.method,
    body: req.body
  });

  if (err.code === 'EBADCSRFTOKEN') {
    return res.status(403).json({
      success: false,
      message: 'Invalid CSRF token',
      error: process.env.NODE_ENV === 'development' ? err.message : {}
    });
  }
  
  // Default error response
  res.status(err.status || 500).json({
    success: false,
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? {
      message: err.message,
      stack: err.stack
    } : {}
  });
});

// Start the server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});

module.exports = app;
