# Test CSRF Protection with curl

# Set the base URL
$baseUrl = "http://localhost:5000"

# Test 1: Missing CSRF Token
Write-Host "`n=== Test 1: Missing CSRF Token ===" -ForegroundColor Cyan
curl.exe -i -X POST "$baseUrl/api/auth/login" `
  -H "Content-Type: application/json" `
  -d '{"email":"test@example.com","password":"testpassword"}'

# Test 2: Invalid CSRF Token
Write-Host "`n=== Test 2: Invalid CSRF Token ===" -ForegroundColor Cyan
# First get a valid CSRF token
Write-Host "Getting CSRF token..."
$tokenResponse = curl.exe -i -s -c "cookies.txt" "$baseUrl/api/csrf-token"
Write-Host "Response:"
$tokenResponse

# Test with invalid token
Write-Host "`nTesting with invalid token..."
curl.exe -i -b "cookies.txt" `
  -H "Content-Type: application/json" `
  -H "x-csrf-token: INVALID-TOKEN-12345" `
  -X POST "$baseUrl/api/auth/login" `
  -d '{"email":"test@example.com","password":"testpassword"}'

# Test 3: Valid CSRF Token
Write-Host "`n=== Test 3: Valid CSRF Token ===" -ForegroundColor Cyan
# Extract the CSRF token from the response
$csrfToken = $tokenResponse | Select-String -Pattern '"csrfToken":"([^"]+)"' | ForEach-Object { $_.Matches.Groups[1].Value }

if ($csrfToken) {
    Write-Host "Extracted CSRF Token: $csrfToken"
    
    # Test with valid token
    Write-Host "`nTesting with valid token..."
    curl.exe -i -b "cookies.txt" `
      -H "Content-Type: application/json" `
      -H "x-csrf-token: $csrfToken" `
      -X POST "$baseUrl/api/auth/login" `
      -d '{"email":"test@example.com","password":"testpassword"}'
} else {
    Write-Host "Failed to extract CSRF token from response" -ForegroundColor Red
}

# Cleanup
if (Test-Path "cookies.txt") {
    Remove-Item "cookies.txt"
}

Write-Host "`nCSRF testing completed!" -ForegroundColor Green
