const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
require('dotenv').config();

const TEST_USER = {
  name: 'Test User',
  email: 'test.user@example.com',
  password: 'CorrectPass!23'
};

async function createTestUser() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/recipe-app', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('Connected to MongoDB');

    // Check if user already exists
    const existingUser = await User.findOne({ email: TEST_USER.email });
    
    if (existingUser) {
      console.log('Test user already exists. Updating password...');
      existingUser.password = await bcrypt.hash(TEST_USER.password, 10);
      await existingUser.save();
      console.log('Test user password updated');
    } else {
      // Create new user
      const user = await User.create({
        name: TEST_USER.name,
        email: TEST_USER.email,
        password: TEST_USER.password,
        role: 'user'
      });
      console.log('Test user created:', user.email);
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Error creating test user:', error);
    process.exit(1);
  }
}

createTestUser();
