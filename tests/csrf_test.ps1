# CSRF Protection Test Script

# Ensure TLS 1.2 is used for secure connections
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$baseUrl = "http://localhost:5000"
$cookieContainer = New-Object System.Net.CookieContainer
$sessionCookies = @{}

# Function to make HTTP requests with cookie handling
function Invoke-Request {
    param (
        [string]$Url,
        [string]$Method = "GET",
        [string]$Body = $null,
        [hashtable]$Headers = @{},
        [string]$ContentType = "application/json"
    )

    $request = [System.Net.WebRequest]::Create($Url)
    $request.Method = $Method
    $request.CookieContainer = $cookieContainer
    $request.ContentType = $ContentType
    $request.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/90.0.4430.212 Safari/537.36"
    $request.Referer = "http://localhost:3000/"

    # Add custom headers
    foreach ($key in $Headers.Keys) {
        $value = $Headers[$key]
        $lowerKey = $key.ToLower()
        
        switch ($lowerKey) {
            'accept' { $request.Accept = $value }
            'content-type' { $request.ContentType = $value }
            'referer' { $request.Referer = $value }
            'user-agent' { $request.UserAgent = $value }
            'cookie' { 
                $cookies = $value -split ';' | ForEach-Object { $_.Trim() }
                foreach ($cookie in $cookies) {
                    if ($cookie -match '^([^=]+)=(.*)') {
                        $cookieName = $matches[1].Trim()
                        $cookieValue = $matches[2].Trim()
                        $cookieObj = New-Object System.Net.Cookie($cookieName, $cookieValue, "/", $request.RequestUri.Host)
                        $cookieContainer.Add($cookieObj)
                    }
                }
            }
            default {
                # Only add to Headers if it's not a restricted header
                $restrictedHeaders = @(
                    'accept', 'connection', 'content-length', 'content-type',
                    'date', 'expect', 'host', 'if-modified-since', 'range',
                    'referer', 'transfer-encoding', 'user-agent', 'proxy-connection'
                )
                
                if ($restrictedHeaders -notcontains $lowerKey) {
                    $request.Headers[$key] = $value
                }
            }
        }
    }

    # Add request body for POST/PUT requests
    if (($Method -eq "POST" -or $Method -eq "PUT") -and $Body) {
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($Body)
        $request.ContentLength = $bytes.Length
        $requestStream = $request.GetRequestStream()
        $requestStream.Write($bytes, 0, $bytes.Length)
        $requestStream.Close()
    }

    try {
        $response = $null
        $response = $request.GetResponse()
        $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
        $responseBody = $reader.ReadToEnd()
        $reader.Close()

        # Debug output for response
        Write-Debug "Response Status: $($response.StatusCode) $($response.StatusDescription)"
        Write-Debug "Content-Type: $($response.ContentType)"
        Write-Debug "Response Body: $responseBody"

        # Create a response object
        $responseObj = @{
            StatusCode = [int]$response.StatusCode
            StatusDescription = $response.StatusDescription
            Content = $responseBody
            Headers = @{
                'Content-Type' = @($response.ContentType)
            }
            RawContent = $responseBody
        } | Add-Member -MemberType ScriptMethod -Name 'op_Implicit' -Value { return $this } -PassThru -Force

        return $responseObj

    } catch [System.Net.WebException] {
        $response = $_.Exception.Response
        if ($response) {
            $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
            $errorResponse = $reader.ReadToEnd()
            $reader.Close()
            
            $responseObj = @{
                StatusCode = [int]$response.StatusCode
                StatusDescription = $response.StatusDescription
                Content = $errorResponse
                Headers = @{
                    'Content-Type' = @($response.ContentType)
                }
                RawContent = $errorResponse
            } | Add-Member -MemberType ScriptMethod -Name 'op_Implicit' -Value { return $this } -PassThru -Force
            
            return $responseObj
        }
        throw $_
    }
}

# 1. Get CSRF Token
Write-Host "1. Getting CSRF token..." -ForegroundColor Cyan

try {
    # First, make a GET request to get the CSRF token cookie
    $session = $null
    $response = Invoke-WebRequest -Uri "$baseUrl/api/csrf-token" -Method GET -SessionVariable session -UseBasicParsing
    
    # Debug: Show all response headers
    Write-Host "`n[DEBUG] Response Headers:" -ForegroundColor DarkGray
    $response.Headers.GetEnumerator() | ForEach-Object {
        Write-Host "   $($_.Key): $($_.Value)" -ForegroundColor DarkGray
    }
    
    # Check if we got any cookies
    if ($session.Cookies.Count -eq 0) {
        Write-Host "   [WARNING] No cookies received in the response" -ForegroundColor Yellow
        Write-Host "   Response Status: $($response.StatusCode) $($response.StatusDescription)" -ForegroundColor DarkGray
    } else {
        # List all received cookies for debugging
        Write-Host "`n[DEBUG] Received Cookies:" -ForegroundColor DarkGray
        $session.Cookies.GetCookies($baseUrl) | ForEach-Object {
            Write-Host "   $($_.Name) = $($_.Value) [Domain: $($_.Domain), Path: $($_.Path), Secure: $($_.Secure)]" -ForegroundColor DarkGray
        }
    }
    
    # Try to get XSRF-TOKEN from cookies
    $xsrfCookie = $session.Cookies.GetCookies($baseUrl) | Where-Object { $_.Name -eq 'XSRF-TOKEN' } | Select-Object -First 1
    
    if (-not $xsrfCookie) {
        Write-Host "   [ERROR] XSRF-TOKEN cookie not found" -ForegroundColor Red
        
        # Try to get token from response body if not in cookies
        try {
            $responseData = $response.Content | ConvertFrom-Json -ErrorAction Stop
            if ($responseData.csrfToken) {
                $xsrfToken = $responseData.csrfToken
                Write-Host "   Found CSRF token in response body" -ForegroundColor Green
            } else {
                Write-Host "   [WARNING] No CSRF token found in response body" -ForegroundColor Yellow
                Write-Host "   Response content: $($response.Content)" -ForegroundColor DarkGray
            }
        } catch {
            Write-Host "   [WARNING] Could not parse response as JSON: $($_.Exception.Message)" -ForegroundColor Yellow
            Write-Host "   Raw response: $($response.Content)" -ForegroundColor DarkGray
        }
        
        if (-not $xsrfToken) {
            Write-Host "   [ERROR] Could not find CSRF token in cookies or response body" -ForegroundColor Red
            exit 1
        }
    } else {
        $xsrfToken = $xsrfCookie.Value
        Write-Host "   Successfully retrieved CSRF token from cookie" -ForegroundColor Green
    }
    
    # Get the _csrf token from cookies (used by csurf)
    $csrfCookie = $session.Cookies.GetCookies($baseUrl) | Where-Object { $_.Name -eq '_csrf' } | Select-Object -ExpandProperty Value
    
    Write-Host "   XSRF-TOKEN: $xsrfToken" -ForegroundColor Green
    Write-Host "   _csrf cookie: $csrfCookie" -ForegroundColor Green
} catch {
    Write-Host "   [ERROR] Error getting CSRF token: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.Exception.Response) {
        $statusCode = [int]$_.Exception.Response.StatusCode
        Write-Host "   Status: $statusCode $($_.Exception.Response.StatusDescription)" -ForegroundColor Red
    }
    exit 1
}

# 2. Test with valid CSRF token
Write-Host "`n2. Testing with valid CSRF token..." -ForegroundColor Cyan

# Use the same session to maintain cookies
$headers = @{
    "X-CSRF-Token" = $xsrfToken
    "Accept" = "application/json"
    "Content-Type" = "application/json"
    "Origin" = "http://localhost:3000"
    "Referer" = "http://localhost:3000/"
}

# Create test recipe data in the expected format
$testRecipe = @{
    title = "Test Recipe";
    ingredients = @("Ingredient 1", "Ingredient 2");
    instructions = "Test instructions";
    author_id = "testuser";
} | ConvertTo-Json

try {
    # Add detailed logging
    Write-Host "`n[DEBUG] Sending POST request to: $baseUrl/api/recipes" -ForegroundColor DarkGray
    Write-Host "[DEBUG] Headers: " -NoNewline -ForegroundColor DarkGray
    $headers.GetEnumerator() | ForEach-Object { 
        if ($_.Key -eq 'Cookie') { 
            Write-Host "$($_.Key): [REDACTED]" -ForegroundColor DarkGray 
        } else { 
            Write-Host "$($_.Key): $($_.Value)" -ForegroundColor DarkGray 
        }
    }
    Write-Host "[DEBUG] Request Body: $testRecipe`n" -ForegroundColor DarkGray

    # Make the request with detailed error handling
    try {
        $response = Invoke-WebRequest -Uri "$baseUrl/api/recipes" `
            -WebSession $session `
            -Method POST `
            -Headers $headers `
            -Body $testRecipe `
            -ContentType "application/json; charset=utf-8" `
            -UseBasicParsing `
            -ErrorAction Stop
            
        $statusColor = if ($response.StatusCode -eq 201 -or $response.StatusCode -eq 200) { "Green" } else { "Yellow" }
        Write-Host "   Status: $($response.StatusCode) $($response.StatusDescription)" -ForegroundColor $statusColor
        
        # Output response details
        Write-Host "   Response Headers:" -ForegroundColor DarkGray
        $response.Headers.GetEnumerator() | ForEach-Object {
            Write-Host "     $($_.Key): $($_.Value -join ', ')" -ForegroundColor DarkGray
        }
        
        Write-Host "   Response Content:" -ForegroundColor DarkGray
        if ($response.Content) {
            try {
                $jsonResponse = $response.Content | ConvertFrom-Json -ErrorAction Stop
                $jsonResponse | ConvertTo-Json -Depth 10 | Out-String -Stream | ForEach-Object {
                    Write-Host "     $_" -ForegroundColor DarkGray
                }
            } catch {
                Write-Host "     $($response.Content)" -ForegroundColor DarkGray
            }
        } else {
            Write-Host "     No content in response" -ForegroundColor DarkGray
        }
    } catch [System.Net.WebException] {
        Write-Host "   [ERROR] WebException: $($_.Exception.Message)" -ForegroundColor Red
        if ($_.Exception.Response) {
            $statusCode = [int]$_.Exception.Response.StatusCode
            $statusDesc = $_.Exception.Response.StatusDescription
            Write-Host "   Status: $statusCode $statusDesc" -ForegroundColor Red
            
            try {
                $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
                $reader.BaseStream.Position = 0
                $reader.DiscardBufferedData()
                $responseBody = $reader.ReadToEnd()
                
                Write-Host "   Response Body:" -ForegroundColor Red
                try {
                    $jsonResponse = $responseBody | ConvertFrom-Json -ErrorAction Stop
                    $jsonResponse | ConvertTo-Json -Depth 10 | Out-String -Stream | ForEach-Object {
                        Write-Host "     $_" -ForegroundColor Red
                    }
                } catch {
                    Write-Host "     $responseBody" -ForegroundColor Red
                }
                
                # Output response headers for debugging
                Write-Host "   Response Headers:" -ForegroundColor Red
                $_.Exception.Response.Headers | ForEach-Object {
                    $header = $_
                    $header.GetValues('') | ForEach-Object {
                        Write-Host "     $($header.Name): $_" -ForegroundColor Red
                    }
                }
            } catch {
                Write-Host "   Could not read response stream: $($_.Exception.Message)" -ForegroundColor Red
            }
        }
    } catch {
        Write-Host "   [ERROR] Unexpected error: $($_.Exception.ToString())" -ForegroundColor Red
    }
} catch [System.Net.WebException] {
    Write-Host "   [ERROR] WebException: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.Exception.Response) {
        $statusCode = [int]$_.Exception.Response.StatusCode
        $statusDesc = $_.Exception.Response.StatusDescription
        Write-Host "   Status: $statusCode $statusDesc" -ForegroundColor Red
        
        try {
            $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
            $reader.BaseStream.Position = 0
            $reader.DiscardBufferedData()
            $responseBody = $reader.ReadToEnd()
            
            Write-Host "   Response Body:" -ForegroundColor Red
            try {
                $jsonResponse = $responseBody | ConvertFrom-Json -ErrorAction Stop
                $jsonResponse | ConvertTo-Json -Depth 10 | Out-String -Stream | ForEach-Object {
                    Write-Host "     $_" -ForegroundColor Red
                }
            } catch {
                Write-Host "     $responseBody" -ForegroundColor Red
            }
            
            # Output response headers for debugging
            Write-Host "   Response Headers:" -ForegroundColor Red
            $_.Exception.Response.Headers | ForEach-Object {
                $header = $_
                $header.GetValues('') | ForEach-Object {
                    Write-Host "     $($header.Name): $_" -ForegroundColor Red
                }
            }
        } catch {
            Write-Host "   Could not read response stream: $($_.Exception.Message)" -ForegroundColor Red
        }
    }
} catch {
    Write-Host "   [ERROR] Unexpected error: $($_.Exception.ToString())" -ForegroundColor Red
}

# 3. Test with missing CSRF token
Write-Host "`n3. Testing with missing CSRF token..." -ForegroundColor Cyan

# Create a new session without CSRF token
$noCsrfSession = $null
$response = Invoke-WebRequest -Uri "$baseUrl/api/csrf-token" -Method GET -SessionVariable noCsrfSession

$headers = @{
    "Accept" = "application/json, text/plain, */*"
    "Content-Type" = "application/json"
    "Origin" = "http://localhost:3000"
    "Referer" = "http://localhost:3000/"
}

try {
    $response = Invoke-Request -Url "$baseUrl/api/recipes" -Method "POST" -Headers $headers -Body '{}'
    
    $statusColor = if ($response.StatusCode -eq 403) { "Green" } else { "Red" }
    Write-Host "   Status: $($response.StatusCode) $($response.StatusDescription)" -ForegroundColor $statusColor
    Write-Host "   Expected: 403 Forbidden (CSRF protection working)" -ForegroundColor $statusColor
    
} catch {
    if ($_.Exception.Response.StatusCode -eq 403) {
        Write-Host "   Status: 403 Forbidden" -ForegroundColor Green
        Write-Host "   Expected: 403 Forbidden (CSRF protection working)" -ForegroundColor Green
    } else {
        Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Red
    }
}

# 4. Test with invalid CSRF token
Write-Host "`n4. Testing with invalid CSRF token..." -ForegroundColor Cyan

try {
    # Get a new session with a valid CSRF token first
    $invalidSession = $null
    $response = Invoke-WebRequest -Uri "$baseUrl/api/csrf-token" -Method GET -SessionVariable invalidSession -UseBasicParsing

    # Then use invalid token
    $headers = @{
        "X-CSRF-Token" = "invalid_token_123"
        "Accept" = "application/json, text/plain, */*"
        "Content-Type" = "application/json"
        "Origin" = "http://localhost:3000"
        "Referer" = "http://localhost:3000/"
    }

    # Make the request with invalid CSRF token
    $response = Invoke-WebRequest -Uri "$baseUrl/api/recipes" `
        -WebSession $invalidSession `
        -Method POST `
        -Headers $headers `
        -Body '{}' `
        -ContentType "application/json" `
        -UseBasicParsing `
        -ErrorAction Stop

    # If we get here, CSRF protection failed
    Write-Host "   [WARNING] Request succeeded but should have failed CSRF validation" -ForegroundColor Yellow
    Write-Host "   Status: $($response.StatusCode) $($response.StatusDescription)" -ForegroundColor Yellow
} catch [System.Net.WebException] {
    if ($_.Exception.Response.StatusCode -eq 403) {
        Write-Host "   Status: 403 Forbidden" -ForegroundColor Green
        Write-Host "   Expected: 403 Forbidden (CSRF protection working)" -ForegroundColor Green
    } else {
        Write-Host "   [ERROR] Unexpected error: $($_.Exception.Message)" -ForegroundColor Red
        if ($_.Exception.Response) {
            $statusCode = [int]$_.Exception.Response.StatusCode
            Write-Host "   Status: $statusCode $($_.Exception.Response.StatusDescription)" -ForegroundColor Red
        }
    }
} catch {
    Write-Host "   [ERROR] Unexpected error: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host "`nCSRF Test Completed" -ForegroundColor Cyan
