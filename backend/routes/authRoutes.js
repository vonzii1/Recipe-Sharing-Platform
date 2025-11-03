const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
// Import the loginLimiter from server
const { loginLimiter } = require('../server');

if (typeof loginLimiter !== 'function') {
  console.error('loginLimiter is not a function. Check the import in authRoutes.js');
}
const bcrypt = require('bcryptjs');
const passport = require('passport');
const { check, validationResult } = require('express-validator');
const User = require('../models/User');
const csrf = require('csurf');

// CSRF Protection
const csrfProtection = csrf({ cookie: true });

// @route   GET /api/csrf-token
// @desc    Get CSRF token
// @access  Public
router.get('/csrf-token', (req, res) => {
  try {
    // The csrf token is automatically set in the response cookie by csrfProtection middleware
    // We don't need to generate it here as it's already available in req.csrfToken()
    res.status(200).json({ 
      success: true,
      csrfToken: req.csrfToken()
    });
  } catch (error) {
    console.error('CSRF token error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to generate CSRF token',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Initialize passport
require('../config/passport')(passport);


// @route   POST /api/auth/login
// @desc    Authenticate user & get token
// @access  Public
router.post('/login', 
  // Log the incoming request and add better error handling
  (req, res, next) => {
    try {
      console.log('Login request received:', {
        body: req.body,
        headers: req.headers,
        cookies: req.cookies,
        csrfToken: req.csrfToken ? req.csrfToken() : 'No CSRF token available',
        originalUrl: req.originalUrl,
        method: req.method,
        path: req.path,
        query: req.query,
        params: req.params
      });
      
      // Verify required fields
      if (!req.body.email || !req.body.password) {
        return res.status(400).json({
          success: false,
          message: 'Email and password are required',
          received: {
            email: !!req.body.email,
            password: !!req.body.password
          }
        });
      }
      
      next();
    } catch (error) {
      console.error('Error in login middleware:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? error.message : {}
      });
    }
  },
  // Rate limiter middleware
  (req, res, next) => {
    console.log('[AUTH] Applying rate limiter to login request');
    // Clone the request body to avoid mutating the original
    req.rateLimitKey = `login_${req.ip}_${req.body.email || 'no-email'}`.replace(/[^a-z0-9_]/gi, '_');
    console.log(`[AUTH] Rate limit key: ${req.rateLimitKey}`);
    return loginLimiter(req, res, next);
  },
  // Input validation
  [
    check('email', 'Please include a valid email').isEmail().normalizeEmail(),
    check('password', 'Password is required').exists().notEmpty()
  ],
  // Route handler
  async (req, res) => {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            success: false,
            message: 'Validation error',
            errors: errors.array()
        });
    }

    const { email, password } = req.body;

    try {
        // Check if user exists
        const user = await User.findOne({ email }).select('+password');
        if (!user) {
            return res.status(400).json({ 
                success: false,
                message: 'Invalid email or password' 
            });
        }

        // Check if password matches
        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            return res.status(400).json({ 
                success: false,
                message: 'Invalid email or password' 
            });
        }

        // Create token
        const token = user.getSignedJwtToken();

        // Get user data (without password)
        const userData = {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role || 'user',
            avatar: user.fileUrl
        };

        // Set token in HTTP-only cookie
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 24 * 60 * 60 * 1000 // 1 day
        });

        res.status(200).json({
            success: true,
            token,
            user: userData
        });

    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({
            success: false,
            message: 'Server error during login',
            error: process.env.NODE_ENV === 'development' ? err.message : undefined
        });
    }
});

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', [
    check('name', 'Name is required').trim().notEmpty(),
    check('email', 'Please include a valid email').isEmail().normalizeEmail(),
    check('password', 'Password must be at least 6 characters long').isLength({ min: 6 })
], async (req, res) => {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            success: false,
            message: 'Validation error',
            errors: errors.array()
        });
    }

    const { name, email, password } = req.body;

    try {
        // Check if user exists
        let user = await User.findOne({ email });
        if (user) {
            return res.status(400).json({ 
                success: false,
                message: 'User already exists with this email' 
            });
        }

        // Create new user
        user = new User({
            name,
            email,
            password // Will be hashed by pre-save hook
        });

        // Save user to database
        await user.save();

        // Create token
        const token = user.getSignedJwtToken();

        // Get user data (without password)
        const userData = {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role || 'user'
        };

        // Set token in HTTP-only cookie
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 24 * 60 * 60 * 1000 // 1 day
        });

        res.status(201).json({
            success: true,
            token,
            user: userData
        });

    } catch (err) {
        console.error('Registration error:', err);
        res.status(500).json({
            success: false,
            message: 'Server error during registration',
            error: process.env.NODE_ENV === 'development' ? err.message : undefined
        });
    }
});

// @route   GET /api/auth/google
// @desc    Authenticate with Google
// @access  Public
router.get('/google',
  passport.authenticate('google', { 
    scope: ['profile', 'email'],
    session: false
  })
);

// @route   GET /api/auth/google/callback
// @desc    Google auth callback
// @access  Public
router.get('/google/callback',
  passport.authenticate('google', { 
    failureRedirect: '/login',
    session: false 
  }),
  async (req, res) => {
    try {
      // Generate JWT token
      const token = req.user.getSignedJwtToken();
      
      // Redirect to frontend with token
      res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/google/callback?token=${token}`);
    } catch (err) {
      console.error('Google auth error:', err);
      res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/login?error=Google login failed`);
    }
  }
);

// @route   GET /api/auth/me
// @desc    Get current user
// @access  Private
router.get('/me', 
  passport.authenticate('jwt', { session: false }),
  (req, res) => {
    res.json({
      success: true,
      user: req.user
    });
  }
);

module.exports = router;