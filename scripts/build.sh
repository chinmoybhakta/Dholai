#!/usr/bin/env bash
set -euo pipefail

project_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dist_root="$project_root/dist"

rm -rf "$dist_root"
mkdir -p "$dist_root/server" "$dist_root/.openai"
if command -v py >/dev/null 2>&1; then
  py -3 "$project_root/pack.py"
else
  python3 "$project_root/pack.py"
fi
cp "$project_root/.openai/hosting.json" "$dist_root/.openai/hosting.json"

echo "Built $dist_root"
cp -r drizzle "$dist_root/"
