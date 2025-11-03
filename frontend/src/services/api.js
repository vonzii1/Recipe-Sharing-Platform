import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add a request interceptor to add the auth token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: (email, password) => 
    api.post('/auth/login', { email, password }),
  
  getMe: () => 
    api.get('/auth/me'),
  
  register: (userData) => 
    api.post('/auth/register', userData),
};

// Recipe API
export const recipeApi = {
  getAllRecipes: () => 
    api.get('/recipes'),
    
  getRecipe: (id) => 
    api.get(`/recipes/${id}`),
    
  createRecipe: (recipeData) => 
    api.post('/recipes', recipeData),
    
  updateRecipe: (id, recipeData) => 
    api.put(`/recipes/${id}`, recipeData),
    
  deleteRecipe: (id) => 
    api.delete(`/recipes/${id}`),
};

export default api;
