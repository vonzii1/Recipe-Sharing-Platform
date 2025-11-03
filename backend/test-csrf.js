const axios = require('axios');
const { wrapper } = require('axios-cookiejar-support');
const { CookieJar } = require('tough-cookie');

// Enable cookie support for axios
const cookieJar = new CookieJar();
const client = wrapper(axios.create({
  withCredentials: true,
  jar: cookieJar
}));

async function testCsrfProtection() {
  try {
    console.log('1. Getting CSRF token...');
    const tokenResponse = await client.get('http://localhost:5000/api/csrf-token');
    const csrfToken = tokenResponse.data.csrfToken;
    console.log('✅ Got CSRF token:', csrfToken);

    // Test protected route without token (should fail)
    console.log('\n2. Testing without CSRF token (should fail):');
    try {
      await client.post('http://localhost:5000/api/protected-action', { test: 'data' });
    } catch (error) {
      console.log('✅ Expected error (no token):', error.response?.status, error.response?.data?.message);
    }

    // Test with invalid token (should fail)
    console.log('\n3. Testing with invalid CSRF token (should fail):');
    try {
      await client.post('http://localhost:5000/api/protected-action', 
        { test: 'data' },
        { headers: { 'X-CSRF-Token': 'invalid-token' } }
      );
    } catch (error) {
      console.log('✅ Expected error (invalid token):', error.response?.status, error.response?.data?.message);
    }

    // Test with valid token (should succeed)
    console.log('\n4. Testing with valid CSRF token (should succeed):');
    const response = await client.post('http://localhost:5000/api/protected-action',
      { test: 'data' },
      { headers: { 'X-CSRF-Token': csrfToken } }
    );
    console.log('✅ Success:', response.status, response.data.message);

    // Test rate limiting
    console.log('\n5. Testing rate limiting (first 10 should succeed, then get rate limited):');
    const requests = [];
    for (let i = 1; i <= 15; i++) {
      requests.push(
        client.get('http://localhost:5000/api/global-rate-test')
          .then(res => `Request ${i}: ✅ ${res.status} - ${res.data.message}`)
          .catch(err => `Request ${i}: ❌ ${err.response?.status || 'Error'}`)
      );
      // Small delay between requests
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    const results = await Promise.all(requests);
    console.log(results.join('\n'));

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testCsrfProtection();