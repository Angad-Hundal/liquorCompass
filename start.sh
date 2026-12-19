#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXPO_CLI="$PROJECT_ROOT/node_modules/.bin/expo"
EXPO_PORT="${EXPO_PORT:-8081}"
PID_FILE="$PROJECT_ROOT/.expo/server.pid"

if [[ ! -x "$EXPO_CLI" ]]; then
  printf 'Expo is not installed in this project. Run npm install first.\n' >&2
  exit 1
fi

mkdir -p "$PROJECT_ROOT/.expo"

is_project_expo_process() {
  local pid="$1"
  local command
  command="$(ps -p "$pid" -o command= 2>/dev/null || true)"
  [[ "$command" == *"$PROJECT_ROOT/node_modules/expo/bin/cli"* || \
     "$command" == *"$PROJECT_ROOT/node_modules/.bin/expo"* ]]
}

port_processes() {
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$EXPO_PORT" -sTCP:LISTEN -t 2>/dev/null | sort -u || true
  fi
}

if [[ -f "$PID_FILE" ]]; then
  EXISTING_PID="$(cat "$PID_FILE")"
  if [[ "$EXISTING_PID" =~ ^[0-9]+$ ]] && kill -0 "$EXISTING_PID" 2>/dev/null && is_project_expo_process "$EXISTING_PID"; then
    printf 'liquorCompass Expo server is already running (PID %s).\n' "$EXISTING_PID"
    printf 'Use ./stop.sh to stop it.\n'
    exit 0
  fi
  rm -f "$PID_FILE"
fi

PORT_PIDS="$(port_processes)"
if [[ -n "$PORT_PIDS" ]]; then
  while IFS= read -r PORT_PID; do
    [[ -n "$PORT_PID" ]] || continue
    if is_project_expo_process "$PORT_PID"; then
      printf 'liquorCompass is already running on port %s (PID %s).\n' "$EXPO_PORT" "$PORT_PID"
      printf 'Use its existing terminal, or run EXPO_PORT=8082 ./start.sh to start another instance.\n'
      exit 0
    fi
  done <<< "$PORT_PIDS"
  printf 'Port %s is already in use. Start on another port with EXPO_PORT=8082 ./start.sh.\n' "$EXPO_PORT" >&2
  exit 1
fi

SERVER_PID=""
PLACES_PID=""
cleanup() {
  if [[ -n "$PLACES_PID" ]] && kill -0 "$PLACES_PID" 2>/dev/null; then
    kill -TERM "$PLACES_PID" 2>/dev/null || true
  fi
  if [[ -n "$SERVER_PID" && -f "$PID_FILE" && "$(cat "$PID_FILE")" == "$SERVER_PID" ]]; then
    rm -f "$PID_FILE"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# This Wi-Fi isolates clients (open network, 10.0.0.0/8, gateway proxy-ARP), so a
# phone cannot open the LAN address Expo prints. A tunnel is reachable from Expo Go.
# On a private network where devices can reach each other: EXPO_HOST=lan ./start.sh
EXPO_HOST="${EXPO_HOST:-tunnel}"
case "$EXPO_HOST" in
  tunnel) HOST_ARGS=(--tunnel) ;;
  lan) HOST_ARGS=(--lan) ;;
  localhost) HOST_ARGS=(--localhost) ;;
  *)
    printf 'EXPO_HOST must be tunnel, lan, or localhost.\n' >&2
    exit 1
    ;;
esac

printf 'Starting liquorCompass with Expo Go on port %s (%s).\n' "$EXPO_PORT" "$EXPO_HOST"
if [[ "$EXPO_HOST" == "tunnel" ]]; then
  printf 'Phone traffic goes through an Expo tunnel because this network blocks device-to-device connections.\n'
fi
printf 'Keep this terminal open to see the QR code and Metro output. Press Ctrl+C or run ./stop.sh to stop.\n\n'

cd "$PROJECT_ROOT"
node --env-file="$PROJECT_ROOT/.env" server/places.mjs &
PLACES_PID=$!
sleep 0.3
if ! kill -0 "$PLACES_PID" 2>/dev/null; then
  printf 'The Places service could not start. Check the output above.\n' >&2
  exit 1
fi

"$EXPO_CLI" start "${HOST_ARGS[@]}" --port "$EXPO_PORT" "$@" &
SERVER_PID=$!
printf '%s\n' "$SERVER_PID" > "$PID_FILE"
wait "$SERVER_PID"
