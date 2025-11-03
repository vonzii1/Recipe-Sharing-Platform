import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { CircularProgress, Box, Typography } from '@mui/material';

const GoogleCallback = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { loginWithGoogle } = useAuth();

  useEffect(() => {
    const handleGoogleCallback = async () => {
      try {
        // Extract token from URL
        const params = new URLSearchParams(location.search);
        const token = params.get('token');
        
        if (!token) {
          throw new Error('No token found in URL');
        }

        // Store the token
        localStorage.setItem('token', token);
        
        // Get user data
        const response = await fetch('http://localhost:5000/api/auth/me', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        if (!response.ok) {
          throw new Error('Failed to fetch user data');
        }
        
        const userData = await response.json();
        
        // Redirect to home page
        navigate('/');
        
      } catch (error) {
        console.error('Google callback error:', error);
        navigate('/login', { state: { error: 'Google login failed. Please try again.' } });
      }
    };

    handleGoogleCallback();
  }, [location, navigate]);

  return (
    <Box
      display="flex"
      flexDirection="column"
      justifyContent="center"
      alignItems="center"
      minHeight="100vh"
      bgcolor="#35407a"
      color="white"
    >
      <CircularProgress color="inherit" />
      <Typography variant="h6" mt={2}>
        Signing in with Google...
      </Typography>
    </Box>
  );
};

export default GoogleCallback;
