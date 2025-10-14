const express = require('express');
const app = express();

// Simple test route
app.get('/api/test', (req, res) => {
    res.json({ message: 'Server is working!' });
});

// Start the test server
const PORT = 3001;
app.listen(PORT, () => {
    console.log(`✅ Test server running on http://localhost:${PORT}`);
    console.log(`Test endpoint: http://localhost:${PORT}/api/test`);
});
