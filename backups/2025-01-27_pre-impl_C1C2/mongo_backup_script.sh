#!/bin/bash

# MongoDB Backup Script for C1 & C2 Pre-Implementation
# Date: 2025-01-27
# Purpose: Backup database before implementing security controls

echo "🔄 Starting MongoDB backup for C1 & C2 implementation..."

# Replace with your actual MongoDB connection string
MONGO_URI="mongodb+srv://<user>:<pass>@<cluster>/appdb"

# Create backup directory
mkdir -p backups/2025-01-27_pre-impl_C1C2/mongo_dump

# Perform MongoDB dump
mongodump --uri="$MONGO_URI" \
  --db appdb \
  --out backups/2025-01-27_pre-impl_C1C2/mongo_dump

if [ $? -eq 0 ]; then
    echo "✅ MongoDB backup completed successfully!"
    echo "📁 Backup location: backups/2025-01-27_pre-impl_C1C2/mongo_dump"
    ls -la backups/2025-01-27_pre-impl_C1C2/mongo_dump/
else
    echo "❌ MongoDB backup failed!"
    exit 1
fi

echo "🔍 Backup verification:"
echo "Files created:"
find backups/2025-01-27_pre-impl_C1C2/mongo_dump -type f -name "*.bson" | wc -l
echo "BSON files found (should be > 0)"
