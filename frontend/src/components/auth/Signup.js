import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGoogle } from '@fortawesome/free-brands-svg-icons';
import axios from 'axios';

const Signup = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Check for success message from login page
  useEffect(() => {
    if (location.state?.message) {
      setSuccess(location.state.message);
      // Clear the state to avoid showing the message again on refresh
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  const { name, email, password, confirmPassword } = formData;

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    // Basic validation
    if (password !== confirmPassword) {
      return setError("Passwords don't match");
    }
    
    if (password.length < 6) {
      return setError("Password must be at least 6 characters long");
    }
    
    if (!name.trim()) {
      return setError("Name is required");
    }
    
    setLoading(true);
    
    try {
      // Register the user
      const response = await axios.post('http://localhost:5000/api/auth/register', {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password
      });
      
      if (response.data.success) {
        // Auto-login after successful registration
        const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
          email: email.trim().toLowerCase(),
          password
        });
        
        // Always redirect to login page with success message
        navigate('/login', { 
          state: { 
            message: 'Registration successful! Please log in with your new account.' 
          } 
        });
      } else {
        throw new Error(response.data.message || 'Registration failed');
      }
    } catch (error) {
      console.error('Signup error:', error);
      
      // Handle validation errors from the backend
      if (error.response?.data?.errors) {
        // Format the validation errors into a more readable format
        const errorMessages = error.response.data.errors.map(err => 
          `${err.msg || 'Validation error'} (${err.param})`
        );
        setError(errorMessages.join('. '));
      } else {
        setError(error.response?.data?.message || error.message || 'An error occurred during signup');
      }
      
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <img 
          src="/images/logo2.png" 
          alt="Anonymous Recipe Logo" 
          className="logo" 
          onError={(e) => {
            e.target.onerror = null;
            e.target.src = 'https://via.placeholder.com/150x50?text=Logo';
          }}
        />
        <h2>Create Your Account</h2>
        
        {success && (
          <div className="success-message">
            {success}
          </div>
        )}
        
        <form id="signup-form" onSubmit={handleSubmit}>
          {error && (
            <div id="error-message" className="error-message" style={{ whiteSpace: 'pre-line' }}>
              {error}
            </div>
          )}
          
          <input
            type="text"
            id="name"
            name="name"
            className="form-control"
            placeholder="Full Name"
            required
            value={name}
            onChange={handleChange}
          />
          
          <input
            type="email"
            id="email"
            name="email"
            className="form-control"
            placeholder="Email"
            required
            value={email}
            onChange={handleChange}
          />
          
          <input
            type="password"
            id="password"
            name="password"
            className="form-control"
            placeholder="Password"
            required
            minLength="6"
            value={password}
            onChange={handleChange}
          />
          
          <input
            type="password"
            id="confirmPassword"
            name="confirmPassword"
            className="form-control"
            placeholder="Confirm Password"
            required
            minLength="6"
            value={confirmPassword}
            onChange={handleChange}
          />
          
          <button 
            type="submit" 
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? 'Creating Account...' : 'Sign Up'}
          </button>
        </form>
        
        <div className="divider"><span>OR</span></div>
        
        <a href="https://anonymous-recipe-sharing.onrender.com/auth/google" className="google-login-btn">
          <FontAwesomeIcon icon={faGoogle} style={{ marginRight: '10px' }} />
          Sign up with Google
        </a>
        
        <div className="signup-link">
          Already have an account? <Link to="/login">Log in</Link>
        </div>
      </div>
      
      <style jsx>{`
        .login-container {
          margin: 0;
          padding: 0;
          font-family: 'Roboto', sans-serif;
          height: 100vh;
          background-color: #35407a;
          display: flex;
          justify-content: center;
          align-items: center;
        }
        
        .login-card {
          background-color: white;
          padding: 50px;
          border-radius: 15px;
          box-shadow: 0 0 30px rgba(0, 0, 0, 0.2);
          width: 100%;
          max-width: 450px;
        }
        
        .logo {
          display: block;
          margin: 0 auto 20px auto;
          height: auto;
          width: auto;
          max-width: 150px;
        }
        
        h2 {
          text-align: center;
          color: #333;
          font-size: 2rem;
          margin-bottom: 25px;
        }
        
        .form-control, .btn-primary {
          width: 100%;
          padding: 14px;
          font-size: 16px;
          border-radius: 8px;
          margin-bottom: 20px;
          box-sizing: border-box;
        }
        
        .form-control {
          border: 1px solid #ccc;
        }
        
        .btn-primary {
          background-color: #35407a;
          border: none;
          font-weight: bold;
          color: white;
          cursor: pointer;
        }
        
        .btn-primary:hover:not(:disabled) {
          background-color: #2a3266;
        }
        
        .btn-primary:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
        
        .divider {
          text-align: center;
          margin: 20px 0;
          position: relative;
        }
        
        .divider::before,
        .divider::after {
          content: "";
          position: absolute;
          top: 50%;
          width: 40%;
          height: 1px;
          background-color: #ccc;
        }
        
        .divider::before {
          left: 0;
        }
        
        .divider::after {
          right: 0;
        }
        
        .divider span {
          background-color: white;
          padding: 0 10px;
          color: #999;
        }
        
        .google-login-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: white;
          border: 1px solid #ccc;
          border-radius: 8px;
          padding: 12px;
          font-size: 16px;
          font-weight: 500;
          color: #333;
          text-decoration: none;
          transition: all 0.3s ease;
          margin-bottom: 20px;
        }
        
        .google-login-btn:hover {
          background-color: #f5f5f5;
        }
        
        .signup-link {
          text-align: center;
          color: #666;
        }
        
        .signup-link a {
          color: #35407a;
          text-decoration: none;
          font-weight: 500;
        }
        
        .signup-link a:hover {
          text-decoration: underline;
        }
        
        .error-message, .success-message {
          padding: 10px;
          margin-bottom: 15px;
          border-radius: 4px;
          text-align: center;
        }

        .error-message {
          color: #e74c3c;
          background-color: #fde8e8;
          border: 1px solid #f5c6cb;
          display: ${error ? 'block' : 'none'};
        }

        .success-message {
          color: #0f5132;
          background-color: #d1e7dd;
          border: 1px solid #badbcc;
          display: ${success ? 'block' : 'none'};
        }
      `}</style>
    </div>
  );
};

export default Signup;
