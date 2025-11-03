const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { authenticate, isAdmin } = require('../middleware/validation');

// Mock database
const recipes = [];

const router = express.Router();

// Create a new recipe (simplified for CSRF testing)
router.post('/', (req, res) => {
    try {
        const { title, ingredients, instructions, author_id } = req.body;
        
        if (!title || !ingredients || !instructions || !author_id) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        // Create a new recipe object
        const newRecipe = {
            recipe_id: uuidv4(),
            title,
            ingredients: Array.isArray(ingredients) ? ingredients : [ingredients],
            instructions,
            author_id,
            createdAt: new Date().toISOString()
        };

        // Add to our mock database
        recipes.push(newRecipe);
        
        res.status(201).json({ 
            message: 'Recipe created successfully', 
            recipe: newRecipe 
        });
    } catch (error) {
        console.error('Error creating recipe:', error);
        res.status(500).json({ error: 'Failed to create recipe' });
    }
});

// Fetch a recipe by ID
router.get('/:id', (req, res) => {
    try {
        const recipe = recipes.find(r => r.recipe_id === req.params.id);
        if (!recipe) {
            return res.status(404).json({ message: 'Recipe not found' });
        }
        res.json(recipe);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch recipe' });
    }
});

// List all recipes (for testing)
router.get('/', (req, res) => {
    res.json(recipes);
});

module.exports = router;