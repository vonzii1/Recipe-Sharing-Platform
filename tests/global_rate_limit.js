const axios = require('axios').default;

// Configuration
const CONFIG = {
  BASE_URL: 'http://localhost:5000',
  MAX_REQUESTS: 30,           // Total requests to make
  CONCURRENT_REQUESTS: 10,    // Number of concurrent requests
  RATE_LIMIT_WINDOW_MS: 60000, // 1 minute window
  RATE_LIMIT_MAX: 10,         // Max 10 requests per window
};

// Global variables
let results = {
  success: 0,
  rateLimited: 0,
  errors: 0,
  responseTimes: []
};

// Make a single test request
async function makeRequest(index) {
  const startTime = Date.now();
  
  try {
    console.log(`[${index}] Making request...`);
    
    const response = await axios.get(
      `${CONFIG.BASE_URL}/api/global-rate-test`,
      {
        headers: {
          'X-Request-ID': `test-${Date.now()}-${index}`,
          'X-Test-Request': 'true',
          'X-Test-Type': 'global-rate-limit'
        },
        validateStatus: () => true,
        timeout: 5000
      }
    );
    
    const responseTime = Date.now() - startTime;
    results.responseTimes.push(responseTime);

    if (response.status === 200) {
      results.success++;
      console.log(`[${index}] ✅ Request successful (${responseTime}ms)`);
      return { 
        status: 'success', 
        index,
        responseTime,
        headers: response.headers
      };
    } else if (response.status === 429) {
      results.rateLimited++;
      console.log(`[${index}] ⚠️  Rate limited (${responseTime}ms)`);
      return { 
        status: 'rate_limited', 
        index,
        responseTime,
        headers: response.headers,
        data: response.data 
      };
    } else {
      results.errors++;
      console.log(`[${index}] ❌ Error (${response.status}):`, response.data?.message || 'Unknown error');
      return { 
        status: 'error', 
        index, 
        statusCode: response.status,
        data: response.data 
      };
    }
  } catch (error) {
    console.error(`[${index}] Request failed:`, error.message);
    results.errors++;
    return { 
      status: 'error',
      index,
      error: error.message 
    };
  }
}

// Initialize session (dummy function for compatibility)
async function initializeSession() {
  console.log('🔑 Checking server status...');
  try {
    const response = await axios.get(`${CONFIG.BASE_URL}/api/health`, {
      validateStatus: () => true
    });
    if (response.status === 200) {
      console.log('✅ Server is running');
      return true;
    }
    throw new Error(`Server returned status ${response.status}`);
  } catch (error) {
    console.error('❌ Could not connect to server:', error.message);
    console.log('\nPlease make sure the server is running and accessible at', CONFIG.BASE_URL);
    return false;
  }
}

// Main test function
async function runRateLimitTest() {
  console.log('🚀 Starting rate limit test...');
  console.log(`📊 Configuration: ${CONFIG.MAX_REQUESTS} total requests, ${CONFIG.CONCURRENT_REQUESTS} concurrent`);
  
  const BATCH_SIZE = CONFIG.CONCURRENT_REQUESTS;
  const totalBatches = Math.ceil(CONFIG.MAX_REQUESTS / BATCH_SIZE);
  let rateLimitInfo = null;
  let rateLimited = false;
  const startTime = Date.now();

  // Process requests in batches
  for (let batch = 0; batch < totalBatches && !rateLimited; batch++) {
    const batchStart = batch * BATCH_SIZE;
    const batchEnd = Math.min(batchStart + BATCH_SIZE, CONFIG.MAX_REQUESTS);
    
    console.log(`\n📦 Processing batch ${batch + 1}/${totalBatches} (requests ${batchStart + 1}-${batchEnd})...`);
    
    // Process batch of requests
    const batchPromises = [];
    for (let i = batchStart; i < batchEnd; i++) {
      batchPromises.push(makeRequest(i + 1));
    }

    // Wait for all requests in the batch to complete
    const batchResults = await Promise.all(batchPromises);
    
    // Check if we hit rate limiting
    const rateLimitedResult = batchResults.find(r => r.status === 'rate_limited');
    if (rateLimitedResult) {
      rateLimited = true;
      rateLimitInfo = {
        headers: rateLimitedResult.headers,
        data: rateLimitedResult.data
      };
      console.log('\n🔒 Rate limit detected!');
      console.log('Response headers:', JSON.stringify(rateLimitInfo.headers, null, 2));
    }
    
    // Small delay between batches if not rate limited yet
    if (!rateLimited && batch < totalBatches - 1) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  // Calculate statistics
  const totalTime = (Date.now() - startTime) / 1000;
  const avgResponseTime = results.responseTimes.length > 0 
    ? Math.round(results.responseTimes.reduce((a, b) => a + b, 0) / results.responseTimes.length) 
    : 0;

  // Print summary
  console.log('\n📊 Test Results:');
  console.log('================');
  console.log(`⏱️  Total time: ${totalTime.toFixed(2)} seconds`);
  console.log(`📈 Average response time: ${avgResponseTime}ms`);
  console.log(`✅ Successful requests: ${results.success}`);
  console.log(`⏳ Rate limited requests: ${results.rateLimited}`);
  console.log(`❌ Errors: ${results.errors}`);
  
  if (rateLimited && rateLimitInfo) {
    console.log('\n✅ Global rate limiting is working as expected!');
    console.log('🔒 Rate Limit Details:');
    console.log('-------------------');
    console.log(`- Status: 429 Too Many Requests`);
    console.log(`- RateLimit-Limit: ${rateLimitInfo.headers?.['ratelimit-limit'] || 'Not set'}`);
    console.log(`- RateLimit-Remaining: ${rateLimitInfo.headers?.['ratelimit-remaining'] || 'Not set'}`);
    console.log(`- Retry-After: ${rateLimitInfo.headers?.['retry-after'] || 'N/A'} seconds`);
  } else {
    console.log('\n⚠️  No rate limiting detected. Check your server configuration.');
    console.log('1. Is the rate limiter properly configured in server.js?');
    console.log('2. Is the global-rate-test endpoint properly protected?');
    console.log('3. Are the rate limit headers being set in the response?');
  }
}

// Main function to run the test
async function main() {
  try {
    // Initialize session first
    const isServerReady = await initializeSession();
    if (!isServerReady) {
      console.error('❌ Cannot run tests - server is not available');
      process.exit(1);
    }

    // Run the rate limit test
    await runRateLimitTest();
    
    console.log('\n✨ Test completed!');
  } catch (error) {
    console.error('\n❌ Test failed with error:', error);
    process.exit(1);
  }
}

// Run the test
main().catch(console.error);
