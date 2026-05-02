#!/bin/bash
# E14: Ensure database migrations are backwards-compatible (zero-downtime)
# This script checks pending Prisma migrations for destructive operations.

echo "Checking for destructive database operations..."
DESTRUCTIVE_PATTERNS=("DROP TABLE" "DROP COLUMN" "ALTER COLUMN" "RENAME COLUMN")

# Check SQL files in the migrations directory
for file in $(find apps/api/src/db/migrations -name "*.sql" 2>/dev/null); do
  for pattern in "${DESTRUCTIVE_PATTERNS[@]}"; do
    if grep -qi "$pattern" "$file"; then
      echo "❌ ERROR: Migration $file contains destructive operation: $pattern"
      echo "For zero-downtime deployments, do not drop or rename columns directly."
      echo "Instead, use the expand/contract pattern."
      exit 1
    fi
  done
done

echo "✅ Migrations look backwards-compatible for zero-downtime deploy."
exit 0