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

if [[ -f "$PID_FILE" ]]; then
  EXISTING_PID="$(cat "$PID_FILE")"
  if [[ "$EXISTING_PID" =~ ^[0-9]+$ ]] && kill -0 "$EXISTING_PID" 2>/dev/null && is_project_expo_process "$EXISTING_PID"; then
    printf 'liquorCompass Expo server is already running (PID %s).\n' "$EXISTING_PID"
    printf 'Use ./stop.sh to stop it.\n'
    exit 0
  fi
  rm -f "$PID_FILE"
fi

SERVER_PID=""
cleanup() {
  if [[ -n "$SERVER_PID" && -f "$PID_FILE" && "$(cat "$PID_FILE")" == "$SERVER_PID" ]]; then
    rm -f "$PID_FILE"
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

printf 'Starting liquorCompass with Expo Go on port %s.\n' "$EXPO_PORT"
printf 'Keep this terminal open to see the QR code and Metro output. Press Ctrl+C or run ./stop.sh to stop.\n\n'

"$EXPO_CLI" start --lan --port "$EXPO_PORT" "$@" &
SERVER_PID=$!
printf '%s\n' "$SERVER_PID" > "$PID_FILE"
wait "$SERVER_PID"
