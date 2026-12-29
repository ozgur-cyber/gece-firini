#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "=== [1/4] Zero External Asset Check ==="
ASSETS=(index.html)
shopt -s nullglob
for f in css/*.css js/*.js; do
  ASSETS+=("$f")
done
shopt -u nullglob

for f in "${ASSETS[@]}"; do
  if [[ ! -f "$f" ]]; then
    echo "ERROR: missing required file: $f"
    exit 1
  fi
done

EXTERNAL_HITS="$(
  grep -rnE 'https?://|<img[^>]+src=|url\(["'\'']?http|<audio|new Audio\(|@font-face' "${ASSETS[@]}" \
    | grep -v 'http://www.w3.org/2000/svg' \
    | grep -vE '^[^:]+:[0-9]+:\s*(//|\*|/\*)' \
    || true
)"
if [[ -n "$EXTERNAL_HITS" ]]; then
  echo "FAIL: External asset references found:"
  echo "$EXTERNAL_HITS"
  exit 1
fi
echo "PASS: Zero external asset references."

echo ""
echo "=== [2/4] JavaScript Syntax Check (node --check) ==="
for f in js/*.js; do
  node --check "$f"
done
echo "PASS: All js/*.js passed node --check."

echo ""
echo "=== [3/4] Pure Core Math & Logic Tests (Node.js) ==="
node tests/test_core_math.js

echo ""
echo "=== [4/4] Browser E2E Tests (Playwright Chromium + WebKit) ==="
python3 tests/test_e2e_browser.py --browser all "$@"

echo ""
echo "ALL TEST STAGES PASSED."
