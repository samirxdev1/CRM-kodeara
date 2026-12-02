#!/usr/bin/env bash
#
# Kodeara CRM API - end-to-end smoke test.
#
# Exercises: health -> first-run setup (or login) -> create client ->
# create quotation from a template -> accept -> convert -> partial payment/receipt.
#
# Usage:
#   BASE_URL=http://localhost:3000 bash smoke-test.sh
#
# Requires: curl, jq
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"
PREFIX="/api/v1"
FOUNDER_EMAIL="${FOUNDER_EMAIL:-founder@kodeara.com}"
FOUNDER_PASSWORD="${FOUNDER_PASSWORD:-SuperSecret123!}"
FOUNDER_NAME="${FOUNDER_NAME:-Kodeara Founder}"

command -v curl >/dev/null 2>&1 || { echo "curl is required"; exit 1; }
command -v jq >/dev/null 2>&1 || { echo "jq is required"; exit 1; }

pass() { printf "  [ok]   %s\n" "$1"; }
fail() { printf "  [FAIL] %s\n" "$1"; exit 1; }

# request METHOD PATH [BODY] [TOKEN] -> sets globals CODE and BODY
request() {
  local method="$1" path="$2" body="${3:-}" token="${4:-}"
  local args=(-sS -X "$method" "${BASE_URL}${path}" -H 'Content-Type: application/json')
  if [ -n "$token" ]; then args+=(-H "Authorization: Bearer ${token}"); fi
  if [ -n "$body" ]; then args+=(-d "$body"); fi
  local out
  out="$(curl "${args[@]}" -w $'\n%{http_code}')"
  CODE="$(printf '%s' "$out" | tail -n1)"
  BODY="$(printf '%s' "$out" | sed '$d')"
}

echo "== Kodeara CRM API smoke test =="
echo "Base URL: ${BASE_URL}"
echo

# 1. Health (must not touch the database)
request GET "/health"
[ "$CODE" = "200" ] || fail "/health returned ${CODE}"
[ "$(printf '%s' "$BODY" | jq -r '.data.status')" = "ok" ] || fail "/health payload unexpected"
pass "/health ok (no DB call)"

# 2. First-run setup or login
request GET "${PREFIX}/auth/setup-status"
[ "$CODE" = "200" ] || fail "setup-status returned ${CODE}"
NEEDS_SETUP="$(printf '%s' "$BODY" | jq -r '.data.needsSetup')"

if [ "$NEEDS_SETUP" = "true" ]; then
  SETUP_BODY="$(jq -n --arg e "$FOUNDER_EMAIL" --arg p "$FOUNDER_PASSWORD" --arg n "$FOUNDER_NAME" \
    '{email:$e, password:$p, name:$n}')"
  request POST "${PREFIX}/auth/setup" "$SETUP_BODY"
  [ "$CODE" = "201" ] || fail "/auth/setup returned ${CODE}: ${BODY}"
  pass "created founder (${FOUNDER_EMAIL})"
else
  pass "setup already completed - skipping setup"
fi

LOGIN_BODY="$(jq -n --arg e "$FOUNDER_EMAIL" --arg p "$FOUNDER_PASSWORD" '{email:$e, password:$p}')"
request POST "${PREFIX}/auth/login" "$LOGIN_BODY"
[ "$CODE" = "200" ] || fail "/auth/login returned ${CODE}: ${BODY}"
TOKEN="$(printf '%s' "$BODY" | jq -r '.data.accessToken')"
[ -n "$TOKEN" ] && [ "$TOKEN" != "null" ] || fail "no access token returned"
pass "logged in and received access token"

# 3. Create a client
request POST "${PREFIX}/clients" \
  '{"name":"Smoke Test Client","contactPerson":"Test Contact","email":"smoke@example.com","phone":"9000000000","city":"Mumbai"}' \
  "$TOKEN"
[ "$CODE" = "201" ] || fail "create client returned ${CODE}: ${BODY}"
CLIENT_ID="$(printf '%s' "$BODY" | jq -r '.data.id')"
pass "created client (${CLIENT_ID})"

# 4. Create a quotation from a seeded template
request GET "${PREFIX}/quotation-templates" "" "$TOKEN"
[ "$CODE" = "200" ] || fail "quotation-templates returned ${CODE}: ${BODY}"
TPL_ID="$(printf '%s' "$BODY" | jq -r '.data[0].id')"
[ -n "$TPL_ID" ] && [ "$TPL_ID" != "null" ] || fail "no quotation templates found"
SERVICE_LINES="$(printf '%s' "$BODY" | jq -c '[.data[0].serviceLines[] | {title, description, amount}]')"

QUOT_BODY="$(jq -n --arg cid "$CLIENT_ID" --arg tid "$TPL_ID" --argjson sl "$SERVICE_LINES" \
  '{clientId:$cid, templateId:$tid, title:"Smoke Test Website", projectTitle:"Smoke Test Website", serviceLines:$sl, gstEnabled:false}')"

request POST "${PREFIX}/quotations" "$QUOT_BODY" "$TOKEN"
[ "$CODE" = "201" ] || fail "create quotation returned ${CODE}: ${BODY}"
QUOTATION_ID="$(printf '%s' "$BODY" | jq -r '.data.id')"
QUOTATION_NUMBER="$(printf '%s' "$BODY" | jq -r '.data.number')"
GRAND_TOTAL="$(printf '%s' "$BODY" | jq -r '.data.grandTotal')"
pass "created quotation ${QUOTATION_NUMBER} (grandTotal=${GRAND_TOTAL} paise)"

# 5. Accept it
request POST "${PREFIX}/quotations/${QUOTATION_ID}/status" '{"status":"accepted"}' "$TOKEN"
[ "$CODE" = "200" ] || fail "accept quotation returned ${CODE}: ${BODY}"
pass "quotation accepted"

# 6. Convert it (creates project + advance invoice atomically)
request POST "${PREFIX}/quotations/${QUOTATION_ID}/convert" "" "$TOKEN"
[ "$CODE" = "201" ] || fail "convert returned ${CODE}: ${BODY}"
PROJECT_ID="$(printf '%s' "$BODY" | jq -r '.data.project.id')"
INVOICE_ID="$(printf '%s' "$BODY" | jq -r '.data.invoice.id')"
INVOICE_TOTAL="$(printf '%s' "$BODY" | jq -r '.data.invoice.total')"
pass "converted -> project ${PROJECT_ID}, invoice ${INVOICE_ID} (total=${INVOICE_TOTAL} paise)"

# 6b. Convert again -> must be idempotent
request POST "${PREFIX}/quotations/${QUOTATION_ID}/convert" "" "$TOKEN"
SAME_PROJECT="$(printf '%s' "$BODY" | jq -r '.data.project.id')"
[ "$SAME_PROJECT" = "$PROJECT_ID" ] || fail "convert was not idempotent"
pass "convert is idempotent (project ${SAME_PROJECT})"

# 7. Record a partial payment and print the receipt
PARTIAL=$(( INVOICE_TOTAL / 2 ))
[ "$PARTIAL" -gt 0 ] || fail "invoice total too small to split"
PAYMENT_BODY="$(jq -n --argjson a "$PARTIAL" '{amount:$a, mode:"upi", reference:"SMOKE-TEST"}')"
request POST "${PREFIX}/invoices/${INVOICE_ID}/payments" "$PAYMENT_BODY" "$TOKEN"
[ "$CODE" = "201" ] || fail "payment returned ${CODE}: ${BODY}"
RECEIPT="$(printf '%s' "$BODY" | jq -r '.data.payment.receiptNumber')"
INVOICE_STATUS="$(printf '%s' "$BODY" | jq -r '.data.invoice.status')"
BALANCE="$(printf '%s' "$BODY" | jq -r '.data.invoice.balance')"
pass "recorded partial payment -> receipt ${RECEIPT}, status=${INVOICE_STATUS}, balance=${BALANCE} paise"

echo
echo "Smoke test passed."
