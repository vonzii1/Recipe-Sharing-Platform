const express = require('express');
const router = express.Router();
const axios = require('axios');

require('dotenv').config();
const SPOONACULAR_API_KEY = process.env.SPOONACULAR_API_KEY || 'd9e9ad16df8d4e959c8d5b35432f4592';
const SPOONACULAR_BASE_URL = 'https://api.spoonacular.com';

if (!SPOONACULAR_API_KEY) {
    console.error('❌ ERROR: SPOONACULAR_API_KEY is not set in environment variables!');
}

// Get random recipes
router.get('/random', async (req, res) => {
    try {
        const { number = 5 } = req.query;
        const response = await axios.get(`${SPOONACULAR_BASE_URL}/recipes/random`, {
            params: {
                apiKey: SPOONACULAR_API_KEY,
                number: parseInt(number, 10)
            }
        });
        res.json(response.data);
    } catch (error) {
        console.error('Spoonacular API error:', error.message);
        res.status(500).json({ 
            error: 'Failed to fetch recipes',
            details: error.response?.data || error.message
        });
    }
});

// Search recipes
router.get('/search', async (req, res) => {
    try {
        const { query, number = 10 } = req.query;
        if (!query) {
            return res.status(400).json({ error: 'Search query is required' });
        }
        const response = await axios.get(`${SPOONACULAR_BASE_URL}/recipes/complexSearch`, {
            params: {
                apiKey: SPOONACULAR_API_KEY,
                query,
                number: parseInt(number, 10)
            }
        });
        res.json(response.data);
    } catch (error) {
        console.error('Spoonacular search error:', error.message);
        res.status(500).json({ 
            error: 'Failed to search recipes',
            details: error.response?.data || error.message
        });
    }
});

// Get recipe details
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const response = await axios.get(`${SPOONACULAR_BASE_URL}/recipes/${id}/information`, {
            params: {
                apiKey: SPOONACULAR_API_KEY,
                includeNutrition: false
            }
        });
        res.json(response.data);
    } catch (error) {
        console.error('Spoonacular recipe details error:', error.message);
        res.status(500).json({ 
            error: 'Failed to fetch recipe details',
            details: error.response?.data || error.message 
        });
    }
});

module.exports = router;
