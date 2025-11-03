const axios = require('axios').default;

const BASE = 'http://localhost:5000';
const EMAIL = 'test.user@example.com';

// Store cookies manually
let cookies = {};

// Function to extract cookies from response headers
function extractCookies(headers) {
  const setCookieHeaders = headers['set-cookie'] || [];
  setCookieHeaders.forEach(cookie => {
    const parts = cookie.split(';')[0].split('=');
    if (parts.length === 2) {
      cookies[parts[0]] = parts[1];
    }
  });
}

// Function to get cookie string
function getCookieString() {
  return Object.entries(cookies)
    .map(([key, value]) => `${key}=${value}`)
    .join('; ');
}

async function getCsrfToken() {
  try {
    const response = await axios.get(`${BASE}/api/csrf-token`, {
      headers: {
        'Accept': 'application/json'
      }
    });
    extractCookies(response.headers);
    return response.data.csrfToken;
  } catch (error) {
    console.error('❌ Failed to get CSRF token:', error.message);
    if (error.response) {
      console.log('Response status:', error.response.status);
      console.log('Response data:', error.response.data);
      console.log('Response headers:', error.response.headers);
    }
    process.exit(1);
  }
}

async function testLoginRateLimit() {
  console.log('🚀 Starting login rate limit test...\n');
  
  // First get CSRF token
  const csrfToken = await getCsrfToken();
  console.log('🔑 Obtained CSRF token');
  console.log('Current cookies:', cookies);
  
  for (let i = 1; i <= 7; i++) {
    try {
      console.log(`\n🔑 Attempt #${i}: Trying to login...`);
      const startTime = Date.now();
      
      const response = await axios.post(
        `${BASE}/api/auth/login`,
        {
          email: EMAIL,
          password: 'WrongPass!'
        },
        {
          validateStatus: () => true,
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': csrfToken,
            'Cookie': getCookieString()
          }
        }
      );
      
      // Update cookies from response
      extractCookies(response.headers);
      
      const responseTime = Date.now() - startTime;
      
      console.log(`   Status: ${response.status} ${response.statusText}`);
      console.log(`   Response Time: ${responseTime}ms`);
      console.log('   Response Headers:', JSON.stringify(response.headers, null, 2));
      console.log('   Response Data:', JSON.stringify(response.data, null, 2));
      
      if (response.status === 429) {
        console.log('\n⛔ Rate limit hit!');
        console.log(`⏳ Please wait ${response.headers['retry-after']} seconds before trying again.`);
      }
      
    } catch (error) {
      console.error(`❌ Error on attempt #${i}:`, error.message);
      if (error.response) {
        console.log('   Response Status:', error.response.status);
        console.log('   Response Data:', error.response.data);
        console.log('   Response Headers:', error.response.headers);
      }
    }
    
    // Small delay between attempts
    if (i < 7) await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  console.log('\n✅ Test completed!');
}

// Run the test
testLoginRateLimit().catch(console.error);