// Recipe Service - Handles all recipe-related API calls
class RecipeService {
    static async fetchRandomRecipes(limit = 6) {
        try {
            const response = await fetch(`/api/recipes/random?number=${limit}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            return data.recipes || [];
        } catch (error) {
            console.error('Error fetching random recipes:', error);
            throw error;
        }
    }

    static async searchRecipes(query, limit = 10) {
        try {
            const response = await fetch(`/api/recipes/search?query=${encodeURIComponent(query)}&number=${limit}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            return data.results || [];
        } catch (error) {
            console.error('Error searching recipes:', error);
            throw error;
        }
    }

    static async getRecipeDetails(recipeId) {
        try {
            const response = await fetch(`/api/recipes/${recipeId}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error(`Error fetching recipe ${recipeId}:`, error);
            throw error;
        }
    }
}

// Recipe UI Component
class RecipeUI {
    static showLoading(container) {
        if (!container) return;
        container.innerHTML = `
            <div class="text-center my-5">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading delicious recipes...</p>
            </div>`;
    }

    static showError(message, container) {
        if (!container) return;
        container.innerHTML = `
            <div class="alert alert-warning">
                <div class="d-flex justify-content-between align-items-center">
                    <div>${message}</div>
                    <button class="btn btn-sm btn-outline-secondary" onclick="window.location.reload()">
                        <i class="fas fa-sync-alt"></i> Try Again
                    </button>
                </div>
            </div>`;
    }

    static renderRecipeCard(recipe) {
        return `
            <div class="col-md-6 col-lg-4 mb-4">
                <div class="card h-100 recipe-card">
                    ${recipe.image ? 
                        `<img src="${recipe.image}" class="card-img-top" alt="${recipe.title}" 
                             style="height: 200px; object-fit: cover; cursor: pointer;"
                             onclick="viewRecipe('${recipe.id}')">` : 
                        `<div class="bg-light d-flex align-items-center justify-content-center" 
                              style="height: 200px; cursor: pointer;"
                              onclick="viewRecipe('${recipe.id}')">
                            <i class="fas fa-utensils fa-3x text-muted"></i>
                        </div>`
                    }
                    <div class="card-body">
                        <h5 class="card-title" style="cursor: pointer;" 
                            onclick="viewRecipe('${recipe.id}')">
                            ${recipe.title || 'Untitled Recipe'}
                        </h5>
                        <div class="d-flex justify-content-between mb-2 text-muted small">
                            <span><i class="far fa-clock"></i> ${recipe.readyInMinutes || 'N/A'} min</span>
                            <span><i class="fas fa-utensils"></i> ${recipe.servings || 'N/A'} servings</span>
                        </div>
                        <p class="card-text">
                            ${recipe.summary ? 
                                recipe.summary.replace(/<[^>]*>?/gm, '').substring(0, 120) + '...' : 
                                'No description available.'
                            }
                        </p>
                    </div>
                    <div class="card-footer bg-transparent border-top-0">
                        <div class="d-flex justify-content-between align-items-center">
                            <button class="btn btn-sm btn-primary" 
                                    onclick="viewRecipe('${recipe.id}')">
                                View Recipe
                            </button>
                            <div class="btn-group" role="group">
                                <button type="button" class="btn btn-sm btn-outline-secondary" 
                                        onclick="likeRecipe('${recipe.id}', this)">
                                    <i class="far fa-thumbs-up"></i> 
                                    <span class="like-count">${recipe.aggregateLikes || 0}</span>
                                </button>
                                <button type="button" class="btn btn-sm btn-outline-danger" 
                                        onclick="favoriteRecipe('${recipe.id}', this)">
                                    <i class="far fa-heart"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>`;
    }

    static renderRecipes(recipes, container) {
        if (!container) return;
        
        if (!recipes || recipes.length === 0) {
            container.innerHTML = `
                <div class="col-12">
                    <div class="alert alert-info">
                        No recipes found. Try a different search or check back later.
                    </div>
                </div>`;
            return;
        }

        container.innerHTML = recipes.map(recipe => this.renderRecipeCard(recipe)).join('');
    }
}

// Initialize recipes when the page loads
document.addEventListener('DOMContentLoaded', async () => {
    const postsContainer = document.getElementById('posts-container');
    if (!postsContainer) return;

    try {
        RecipeUI.showLoading(postsContainer);
        const recipes = await RecipeService.fetchRandomRecipes(6);
        RecipeUI.renderRecipes(recipes, postsContainer);
    } catch (error) {
        RecipeUI.showError('Failed to load recipes. Please try again later.', postsContainer);
    }
});

// Global function to view recipe details in modal
async function viewRecipe(recipeId) {
    try {
        const modal = new bootstrap.Modal(document.getElementById('recipeModal'));
        const modalBody = document.getElementById('recipeModalBody');
        
        // Show loading state
        modalBody.innerHTML = `
            <div class="text-center">
                <div class="spinner-border" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
            </div>`;
        
        // Show modal
        modal.show();
        
        // Fetch recipe details from your API
        const response = await fetch(`/api/recipes/${recipeId}`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        
        if (!response.ok) throw new Error('Failed to fetch recipe details');
        
        const recipe = await response.json();
        
        // Format ingredients (adjust based on your recipe structure)
        const ingredients = recipe.ingredients?.map(ing => 
            `<li>${ing.name} - ${ing.amount} ${ing.unit || ''}`.trim() + '</li>'
        ).join('') || '<li>No ingredients listed</li>';
        
        // Format instructions
        const instructions = recipe.instructions || 'No instructions available';
        
        // Update modal content
        modalBody.innerHTML = `
            <div class="container-fluid">
                <div class="row">
                    <div class="col-md-6">
                        <img src="${recipe.image || 'images/placeholder-recipe.jpg'}" 
                             alt="${recipe.title}" 
                             class="img-fluid rounded mb-3">
                        <h3>${recipe.title || 'Untitled Recipe'}</h3>
                        <p class="text-muted">${recipe.description || ''}</p>
                        <div class="d-flex gap-2 mb-3">
                            <button class="btn btn-outline-primary" onclick="likeRecipe('${recipeId}', this)">
                                <i class="far fa-thumbs-up"></i> Like
                            </button>
                            <button class="btn btn-outline-danger" onclick="favoriteRecipe('${recipeId}', this)">
                                <i class="far fa-heart"></i> Save
                            </button>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <h4>Ingredients</h4>
                        <ul class="mb-4">${ingredients}</ul>
                        
                        <h4>Instructions</h4>
                        <div class="instructions">${instructions}</div>
                    </div>
                </div>
            </div>`;
            
    } catch (error) {
        console.error('Error loading recipe:', error);
        const modalBody = document.getElementById('recipeModalBody');
        modalBody.innerHTML = `
            <div class="alert alert-danger">
                Failed to load recipe details. Please try again later.
            </div>
            <button class="btn btn-secondary" data-bs-dismiss="modal">Close</button>`;
    }
}

// Global function to like a recipe
function likeRecipe(recipeId, button) {
    // Implement like functionality
    const likeCount = button.querySelector('.like-count');
    const currentLikes = parseInt(likeCount.textContent) || 0;
    likeCount.textContent = currentLikes + 1;
    button.disabled = true;
    // TODO: Send like to server
}

// Global function to favorite a recipe
function favoriteRecipe(recipeId, button) {
    // Toggle favorite state
    const icon = button.querySelector('i');
    const isFavorite = icon.classList.contains('fas');
    
    if (isFavorite) {
        icon.classList.remove('fas', 'text-danger');
        icon.classList.add('far');
    } else {
        icon.classList.remove('far');
        icon.classList.add('fas', 'text-danger');
    }
    
    // TODO: Send favorite to server
}
