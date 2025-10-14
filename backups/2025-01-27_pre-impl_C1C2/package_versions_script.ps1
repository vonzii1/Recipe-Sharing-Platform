# Package Version Pinning Script for C1 & C2 Security Controls (PowerShell)
# Date: 2025-01-27

Write-Host "📦 Installing and pinning security library versions for C1 & C2..." -ForegroundColor Green

# Navigate to backend directory
Set-Location "backend"

Write-Host "🔍 Current package versions:" -ForegroundColor Yellow
npm ls express cookie-parser csurf express-rate-limit express-slow-down 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Some packages not installed yet" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "📥 Installing exact versions of security libraries..." -ForegroundColor Green

# Install exact versions for C1 & C2
npm install cookie-parser@1.4.6 csurf@1.11.0 express-rate-limit@7.4.1 express-slow-down@2.0.3

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Security packages installed successfully!" -ForegroundColor Green
} else {
    Write-Host "❌ Failed to install security packages!" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "🔍 Verifying installed versions:" -ForegroundColor Yellow
npm ls cookie-parser csurf express-rate-limit express-slow-down

Write-Host ""
Write-Host "📋 Package versions summary:" -ForegroundColor Cyan

# Get package versions
$cookieParserVersion = (npm ls cookie-parser --depth=0 | Select-String "cookie-parser").Line.Split('@')[1]
$csurfVersion = (npm ls csurf --depth=0 | Select-String "csurf").Line.Split('@')[1]
$rateLimitVersion = (npm ls express-rate-limit --depth=0 | Select-String "express-rate-limit").Line.Split('@')[1]
$slowDownVersion = (npm ls express-slow-down --depth=0 | Select-String "express-slow-down").Line.Split('@')[1]

Write-Host "cookie-parser: $cookieParserVersion" -ForegroundColor White
Write-Host "csurf: $csurfVersion" -ForegroundColor White
Write-Host "express-rate-limit: $rateLimitVersion" -ForegroundColor White
Write-Host "express-slow-down: $slowDownVersion" -ForegroundColor White

Write-Host ""
Write-Host "✅ Package version pinning completed!" -ForegroundColor Green
Write-Host "These exact versions will be used for C1 & C2 implementation." -ForegroundColor Green

# Navigate back to project root
Set-Location ".."
