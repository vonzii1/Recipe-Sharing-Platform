const http = require('http');

/**
 * Simple Smoke Tests for C1 & C2 Implementation (No Dependencies)
 * Uses built-in Node.js modules only
 */

const BASE_URL = 'http://localhost:5000';
const API_BASE = `${BASE_URL}/api`;

// Test results tracking
const testResults = {
    passed: 0,
    failed: 0,
    tests: []
};

function logTest(testName, passed, message = '') {
    const status = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} - ${testName}: ${message}`);
    
    testResults.tests.push({ name: testName, passed, message });
    if (passed) testResults.passed++;
    else testResults.failed++;
}

function makeRequest(url, options = {}) {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const requestOptions = {
            hostname: urlObj.hostname,
            port: urlObj.port || 80,
            path: urlObj.pathname + urlObj.search,
            method: options.method || 'GET',
            headers: options.headers || {}
        };

        const req = http.request(requestOptions, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                resolve({
                    statusCode: res.statusCode,
                    headers: res.headers,
                    data: data
                });
            });
        });

        req.on('error', reject);
        
        if (options.body) {
            req.write(options.body);
        }
        
        req.end();
    });
}

async function runSmokeTests() {
    console.log('🔥 Starting Simple Smoke Tests for C1 & C2 Implementation\n');
    console.log(`Testing against: ${BASE_URL}\n`);

    try {
        // Test 1: Server Health Check
        console.log('📋 Test 1: Server Health Check');
        try {
            const response = await makeRequest(`${BASE_URL}/`);
            logTest('Server Health', response.statusCode === 200, `Status: ${response.statusCode}`);
        } catch (error) {
            logTest('Server Health', false, `Error: ${error.message}`);
        }

        // Test 2: Recipes API (GET)
        console.log('\n📋 Test 2: Recipes API (GET)');
        try {
            const response = await makeRequest(`${API_BASE}/recipes`);
            logTest('Get Recipes', response.statusCode === 200, `Status: ${response.statusCode}`);
        } catch (error) {
            logTest('Get Recipes', false, `Error: ${error.message}`);
        }

        // Test 3: Login Endpoint (without auth)
        console.log('\n📋 Test 3: Login Endpoint');
        try {
            const response = await makeRequest(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email: 'test@example.com',
                    password: 'wrongpassword'
                })
            });
            // Should return 400 for invalid credentials, not 500
            logTest('Login Endpoint', response.statusCode === 400, `Status: ${response.statusCode} (Expected 400 for invalid credentials)`);
        } catch (error) {
            logTest('Login Endpoint', false, `Error: ${error.message}`);
        }

        // Test 4: CORS Headers
        console.log('\n📋 Test 4: CORS Headers');
        try {
            const response = await makeRequest(`${API_BASE}/recipes`, {
                method: 'OPTIONS'
            });
            const hasCorsHeaders = response.headers['access-control-allow-origin'];
            logTest('CORS Headers', !!hasCorsHeaders, hasCorsHeaders ? 'CORS headers present' : 'No CORS headers');
        } catch (error) {
            logTest('CORS Headers', false, `Error: ${error.message}`);
        }

        // Test 5: Session Configuration
        console.log('\n📋 Test 5: Session Configuration');
        try {
            const response = await makeRequest(`${BASE_URL}/`);
            const setCookieHeader = response.headers['set-cookie'];
            const hasSessionCookie = setCookieHeader && setCookieHeader.some(cookie => 
                cookie.includes('connect.sid') || cookie.includes('session')
            );
            logTest('Session Config', !!hasSessionCookie, hasSessionCookie ? 'Session cookies present' : 'No session cookies');
        } catch (error) {
            logTest('Session Config', false, `Error: ${error.message}`);
        }

        // Test 6: Static File Serving
        console.log('\n📋 Test 6: Static File Serving');
        try {
            const response = await makeRequest(`${BASE_URL}/index.html`);
            logTest('Static Files', response.statusCode === 200, `Status: ${response.statusCode}`);
        } catch (error) {
            logTest('Static Files', false, `Error: ${error.message}`);
        }

    } catch (error) {
        console.error('❌ Smoke test execution failed:', error.message);
    }

    // Print summary
    console.log('\n' + '='.repeat(50));
    console.log('📊 SMOKE TEST SUMMARY');
    console.log('='.repeat(50));
    console.log(`✅ Passed: ${testResults.passed}`);
    console.log(`❌ Failed: ${testResults.failed}`);
    console.log(`📈 Success Rate: ${Math.round((testResults.passed / (testResults.passed + testResults.failed)) * 100)}%`);
    
    if (testResults.failed === 0) {
        console.log('\n🎉 ALL TESTS PASSED! Ready for C1 & C2 implementation.');
    } else {
        console.log('\n⚠️  Some tests failed. Review issues before implementing C1 & C2.');
        console.log('\nFailed tests:');
        testResults.tests.filter(t => !t.passed).forEach(test => {
            console.log(`  - ${test.name}: ${test.message}`);
        });
    }

    return testResults.failed === 0;
}

// Run tests if this script is executed directly
if (require.main === module) {
    runSmokeTests().then(success => {
        process.exit(success ? 0 : 1);
    });
}

module.exports = { runSmokeTests, logTest };
