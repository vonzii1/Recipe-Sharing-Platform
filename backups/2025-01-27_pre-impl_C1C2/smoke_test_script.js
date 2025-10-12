const axios = require('axios');

/**
 * Baseline Smoke Tests for C1 & C2 Implementation
 * Run this before implementing security controls to verify current functionality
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

async function runSmokeTests() {
    console.log('🔥 Starting Baseline Smoke Tests for C1 & C2 Implementation\n');
    console.log(`Testing against: ${BASE_URL}\n`);

    try {
        // Test 1: Server Health Check
        console.log('📋 Test 1: Server Health Check');
        try {
            const response = await axios.get(`${BASE_URL}/`);
            logTest('Server Health', response.status === 200, `Status: ${response.status}`);
        } catch (error) {
            logTest('Server Health', false, `Error: ${error.message}`);
        }

        // Test 2: API Health Check
        console.log('\n📋 Test 2: API Health Check');
        try {
            const response = await axios.get(`${API_BASE}/health`);
            logTest('API Health', response.status === 200, `Status: ${response.status}`);
        } catch (error) {
            logTest('API Health', false, `Error: ${error.message}`);
        }

        // Test 3: Recipes API (GET)
        console.log('\n📋 Test 3: Recipes API (GET)');
        try {
            const response = await axios.get(`${API_BASE}/recipes`);
            logTest('Get Recipes', response.status === 200, `Status: ${response.status}, Count: ${response.data.length}`);
        } catch (error) {
            logTest('Get Recipes', false, `Error: ${error.message}`);
        }

        // Test 4: Login Endpoint (without auth)
        console.log('\n📋 Test 4: Login Endpoint');
        try {
            const response = await axios.post(`${API_BASE}/auth/login`, {
                email: 'test@example.com',
                password: 'wrongpassword'
            });
            // Should return 400 for invalid credentials, not 500
            logTest('Login Endpoint', response.status === 400, `Status: ${response.status} (Expected 400 for invalid credentials)`);
        } catch (error) {
            if (error.response && error.response.status === 400) {
                logTest('Login Endpoint', true, `Status: ${error.response.status} (Expected 400 for invalid credentials)`);
            } else {
                logTest('Login Endpoint', false, `Error: ${error.message}`);
            }
        }

        // Test 5: Register Endpoint (without auth)
        console.log('\n📋 Test 5: Register Endpoint');
        try {
            const response = await axios.post(`${API_BASE}/auth/register`, {
                name: 'Test User',
                email: 'testuser@example.com',
                password: 'testpass123'
            });
            // Could be 201 (created) or 400 (already exists)
            const isSuccess = response.status === 201 || response.status === 400;
            logTest('Register Endpoint', isSuccess, `Status: ${response.status}`);
        } catch (error) {
            if (error.response && error.response.status === 400) {
                logTest('Register Endpoint', true, `Status: ${error.response.status} (User might already exist)`);
            } else {
                logTest('Register Endpoint', false, `Error: ${error.message}`);
            }
        }

        // Test 6: CORS Headers
        console.log('\n📋 Test 6: CORS Headers');
        try {
            const response = await axios.options(`${API_BASE}/recipes`);
            const hasCorsHeaders = response.headers['access-control-allow-origin'];
            logTest('CORS Headers', !!hasCorsHeaders, hasCorsHeaders ? 'CORS headers present' : 'No CORS headers');
        } catch (error) {
            logTest('CORS Headers', false, `Error: ${error.message}`);
        }

        // Test 7: Session Configuration
        console.log('\n📋 Test 7: Session Configuration');
        try {
            const response = await axios.get(`${BASE_URL}/`);
            const setCookieHeader = response.headers['set-cookie'];
            const hasSessionCookie = setCookieHeader && setCookieHeader.some(cookie => 
                cookie.includes('connect.sid') || cookie.includes('session')
            );
            logTest('Session Config', !!hasSessionCookie, hasSessionCookie ? 'Session cookies present' : 'No session cookies');
        } catch (error) {
            logTest('Session Config', false, `Error: ${error.message}`);
        }

        // Test 8: Static File Serving
        console.log('\n📋 Test 8: Static File Serving');
        try {
            const response = await axios.get(`${BASE_URL}/index.html`);
            logTest('Static Files', response.status === 200, `Status: ${response.status}`);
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
