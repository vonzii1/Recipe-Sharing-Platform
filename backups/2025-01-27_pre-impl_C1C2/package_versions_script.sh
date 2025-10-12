#!/bin/bash

# Package Version Pinning Script for C1 & C2 Security Controls
# Date: 2025-01-27

echo "📦 Installing and pinning security library versions for C1 & C2..."

# Navigate to backend directory
cd backend

echo "🔍 Current package versions:"
npm ls express cookie-parser csurf express-rate-limit express-slow-down 2>/dev/null || echo "Some packages not installed yet"

echo ""
echo "📥 Installing exact versions of security libraries..."

# Install exact versions for C1 & C2
npm install cookie-parser@1.4.6 csurf@1.11.0 express-rate-limit@7.4.1 express-slow-down@2.0.3

if [ $? -eq 0 ]; then
    echo "✅ Security packages installed successfully!"
else
    echo "❌ Failed to install security packages!"
    exit 1
fi

echo ""
echo "🔍 Verifying installed versions:"
npm ls cookie-parser csurf express-rate-limit express-slow-down

echo ""
echo "📋 Package versions summary:"
echo "cookie-parser: $(npm ls cookie-parser --depth=0 | grep cookie-parser | cut -d'@' -f2)"
echo "csurf: $(npm ls csurf --depth=0 | grep csurf | cut -d'@' -f2)"
echo "express-rate-limit: $(npm ls express-rate-limit --depth=0 | grep express-rate-limit | cut -d'@' -f2)"
echo "express-slow-down: $(npm ls express-slow-down --depth=0 | grep express-slow-down | cut -d'@' -f2)"

echo ""
echo "✅ Package version pinning completed!"
echo "These exact versions will be used for C1 & C2 implementation."
