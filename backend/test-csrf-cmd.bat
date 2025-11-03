@echo off
setlocal enabledelayedexpansion

REM Set the base URL of your API
set BASE_URL=http://localhost:5000
set COOKIE_FILE=cookies.txt

REM Clean up any existing cookie file
if exist "%COOKIE_FILE%" del /F /Q "%COOKIE_FILE%"

echo ===== CSRF Protection Testing =====
echo.

REM Test 1: Missing CSRF Token
echo [TEST 1] Testing without CSRF token (should fail):
curl -i -X POST "%BASE_URL%/api/auth/login" ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"test@example.com\",\"password\":\"testpassword\"}"

echo.
pause
echo.

REM Test 2: Get CSRF Token
echo [TEST 2] Getting CSRF token...
curl -i -s -c "%COOKIE_FILE%" "%BASE_URL%/api/csrf-token" > csrf_response.txt
type csrf_response.txt
del csrf_response.txt

echo.
pause
echo.

REM Test 3: Invalid CSRF Token
echo [TEST 3] Testing with invalid CSRF token (should fail):
curl -i -b "%COOKIE_FILE%" ^
  -H "Content-Type: application/json" ^
  -H "x-csrf-token: INVALID-TOKEN-12345" ^
  -X POST "%BASE_URL%/api/auth/login" ^
  -d "{\"email\":\"test@example.com\",\"password\":\"testpassword\"}"

echo.
pause
echo.

echo [TEST 4] Testing with valid CSRF token (should succeed):
echo.
echo Step 1: Get a new CSRF token
curl -s -c "%COOKIE_FILE%" "%BASE_URL%/api/csrf-token" > csrf_response.txt
type csrf_response.txt
echo.

echo Step 2: Manually extract the CSRF token from above response
echo Look for a line like: {"success":true,"csrfToken":"YOUR_TOKEN_HERE",...}
echo Copy the token value (the long string inside quotes after csrfToken:)
echo Then run the following command with your token:
echo curl -i -b "%COOKIE_FILE%" ^
     -H "Content-Type: application/json" ^
     -H "x-csrf-token: YOUR_TOKEN_HERE" ^
     -X POST "%BASE_URL%/api/auth/login" ^
     -d "{\"email\":\"test@example.com\",\"password\":\"testpassword\"}"

del csrf_response.txt 2>nul

REM Cleanup
if exist "%COOKIE_FILE%" del /F /Q "%COOKIE_FILE%"

echo.
echo ===== CSRF Testing Completed =====
pause
