#!/bin/bash

# Simple stress test for patient registration.
# Requirements: the target running, and HOSPITAL_API_USER / HOSPITAL_API_PASSWORD
# exported (the same values the service was started with).
#
# Configuration (environment variables):
#   URL                  target endpoint (default: the gateway, http://localhost:8080/api/v1/patients;
#                        use http://localhost:8081/api/v1/patients to hit patient-service directly)
#   CONCURRENT_REQUESTS  requests in flight at once (default 10)
#   TOTAL_REQUESTS       total requests to send (default 100)
#
# Exits non-zero if any request does not return a 2xx status.

URL="${URL:-http://localhost:8080/api/v1/patients}"
CONCURRENT_REQUESTS="${CONCURRENT_REQUESTS:-10}"
TOTAL_REQUESTS="${TOTAL_REQUESTS:-100}"

if [ -z "$HOSPITAL_API_USER" ] || [ -z "$HOSPITAL_API_PASSWORD" ]; then
  echo "HOSPITAL_API_USER and HOSPITAL_API_PASSWORD must be set." >&2
  exit 2
fi

RESULTS="$(mktemp)"
trap 'rm -f -- "$RESULTS"' EXIT

echo "Starting stress test on $URL with $TOTAL_REQUESTS total requests ($CONCURRENT_REQUESTS concurrent)..."

for i in $(seq 1 "$TOTAL_REQUESTS"); do
  (
    # %{http_code} is 000 when the connection itself fails.
    code=$(curl -s -o /dev/null -w '%{http_code}' -u "$HOSPITAL_API_USER:$HOSPITAL_API_PASSWORD" \
      -X POST "$URL" \
      -H "Content-Type: application/json" \
      -d "{
        \"firstName\": \"TestUser_$i\",
        \"lastName\": \"StressTest\",
        \"email\": \"test_$i@hospital.com\",
        \"dateOfBirth\": \"1990-01-01\"
      }")
    echo "$code" >> "$RESULTS"
  ) &

  if (( i % CONCURRENT_REQUESTS == 0 )); then
    wait
  fi
done

wait

SUCCESS=$(grep -c '^2[0-9][0-9]$' "$RESULTS")
# Requests that never wrote a result also count as failures.
FAILED=$(( TOTAL_REQUESTS - SUCCESS ))

echo "Stress test complete: $SUCCESS succeeded, $FAILED failed."
if [ "$FAILED" -gt 0 ]; then
  echo "Status codes of failed requests:" >&2
  grep -v '^2[0-9][0-9]$' "$RESULTS" | sort | uniq -c >&2
  exit 1
fi
