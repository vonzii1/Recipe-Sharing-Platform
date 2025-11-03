const fetch = require('node-fetch');
const { CookieJar } = require('tough-cookie');

class CSRFTest {
  constructor() {
    this.baseUrl = 'http://localhost:5000';
    this.jar = new CookieJar();
    this.cookies = [];
  }

  async getCookies() {
    const response = await fetch(`${this.baseUrl}/api/csrf-token`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Get cookies from response
    const cookies = response.headers.raw()['set-cookie'];
    if (cookies) {
      this.cookies = cookies.map(cookie => cookie.split(';')[0]);
    }
    
    const data = await response.json();
    return data.csrfToken;
  }

  async testValidCSRF() {
    const csrfToken = await this.getCookies();
    
    const response = await fetch(`${this.baseUrl}/api/recipes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': csrfToken,
        'Cookie': this.cookies.join('; ')
      },
      body: JSON.stringify({ title: 'Test Recipe' })
    });

    console.log('Valid CSRF Test:');
    console.log(`Status: ${response.status} ${response.statusText}`);
    console.log('Response:', await response.json().catch(() => 'No JSON response'));
    console.log('---');
  }

  async testMissingCSRF() {
    await this.getCookies();
    
    const response = await fetch(`${this.baseUrl}/api/recipes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': this.cookies.join('; ')
        // Missing CSRF token
      },
      body: JSON.stringify({ title: 'Hacked Recipe' })
    });

    console.log('Missing CSRF Test:');
    console.log(`Status: ${response.status} ${response.statusText}`);
    console.log('Response:', await response.json().catch(() => 'No JSON response'));
    console.log('---');
  }

  async testInvalidCSRF() {
    await this.getCookies();
    
    const response = await fetch(`${this.baseUrl}/api/recipes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': 'invalid_token_here',
        'Cookie': this.cookies.join('; ')
      },
      body: JSON.stringify({ title: 'Hacked Recipe' })
    });

    console.log('Invalid CSRF Test:');
    console.log(`Status: ${response.status} ${response.statusText}`);
    console.log('Response:', await response.json().catch(() => 'No JSON response'));
  }

  async runTests() {
    try {
      console.log('🚀 Starting CSRF Protection Tests\n');
      
      console.log('1. Testing with valid CSRF token...');
      await this.testValidCSRF();
      
      console.log('2. Testing with missing CSRF token...');
      await this.testMissingCSRF();
      
      console.log('3. Testing with invalid CSRF token...');
      await this.testInvalidCSRF();
      
    } catch (error) {
      console.error('Test failed:', error);
    }
  }
}

// Run the tests
const tester = new CSRFTest();
tester.runTests();
