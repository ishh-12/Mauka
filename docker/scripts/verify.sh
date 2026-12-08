#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/../.."

docker compose config
npm test
npm run build

echo "Compose, tests, and frontend build verified."
