#!/usr/bin/env bash
set -euo pipefail

# Homebrew/git hooks shells may not load interactive rc files.
export PATH="$PATH:$HOME/.maestro/bin"

metro_pid=""
cleanup() {
  if [[ -n "$metro_pid" ]] && kill -0 "$metro_pid" >/dev/null 2>&1; then
    kill "$metro_pid" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

if ! command -v maestro >/dev/null 2>&1; then
  echo "Maestro CLI is required for mobile E2E tests."
  echo "Install it first, for example:"
  echo "  curl -Ls \"https://get.maestro.mobile.dev\" | bash"
  exit 1
fi

suite="${1:-full}"

if [[ "$suite" != "smoke" && "$suite" != "full" ]]; then
  echo "Unknown suite '$suite'. Use 'smoke' or 'full'."
  exit 1
fi

if [[ "$suite" == "smoke" ]]; then
  flow_dir="e2e/flows/smoke"
else
  flow_dir="e2e/flows/full"
fi

if [[ ! -d "$flow_dir" ]]; then
  echo "Missing $flow_dir directory."
  exit 1
fi

if [[ "${SKIP_METRO_FOR_E2E:-0}" != "1" ]]; then
  if ! lsof -i :8081 -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Starting Metro for E2E..."
    npx expo start --dev-client --port 8081 --non-interactive >/tmp/rocketapp-e2e-metro.log 2>&1 &
    metro_pid=$!

    ready=0
    for _ in {1..60}; do
      if lsof -i :8081 -sTCP:LISTEN >/dev/null 2>&1; then
        ready=1
        break
      fi
      sleep 1
    done

    if [[ "$ready" != "1" ]]; then
      echo "Metro failed to start. See /tmp/rocketapp-e2e-metro.log"
      exit 1
    fi
  fi
fi

attempts=1
if [[ "$suite" == "smoke" ]]; then
  attempts=2
fi

for attempt in $(seq 1 "$attempts"); do
  if maestro test "$flow_dir"; then
    exit 0
  fi

  if [[ "$attempt" -lt "$attempts" ]]; then
    echo "Smoke suite failed on attempt $attempt. Retrying once..."
  fi
done

exit 1
