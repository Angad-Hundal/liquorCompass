#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXPO_PORT="${EXPO_PORT:-8081}"
PID_FILE="$PROJECT_ROOT/.expo/server.pid"

is_project_expo_process() {
  local pid="$1"
  local command
  command="$(ps -p "$pid" -o command= 2>/dev/null || true)"
  [[ "$command" == *"$PROJECT_ROOT/node_modules/expo/bin/cli"* || \
     "$command" == *"$PROJECT_ROOT/node_modules/.bin/expo"* ]]
}

SERVER_PID=""
if [[ -f "$PID_FILE" ]]; then
  CANDIDATE_PID="$(cat "$PID_FILE")"
  if [[ "$CANDIDATE_PID" =~ ^[0-9]+$ ]] && kill -0 "$CANDIDATE_PID" 2>/dev/null && is_project_expo_process "$CANDIDATE_PID"; then
    SERVER_PID="$CANDIDATE_PID"
  else
    rm -f "$PID_FILE"
  fi
fi

if [[ -z "$SERVER_PID" ]] && command -v lsof >/dev/null 2>&1; then
  PORT_PIDS="$(lsof -nP -iTCP:"$EXPO_PORT" -sTCP:LISTEN -t 2>/dev/null | sort -u || true)"
  while IFS= read -r CANDIDATE_PID; do
    [[ -n "$CANDIDATE_PID" ]] || continue
    if is_project_expo_process "$CANDIDATE_PID"; then
      SERVER_PID="$CANDIDATE_PID"
      break
    fi
  done <<< "$PORT_PIDS"
fi

if [[ -z "$SERVER_PID" ]]; then
  printf 'No liquorCompass Expo server found on port %s.\n' "$EXPO_PORT"
  exit 0
fi

kill -TERM "$SERVER_PID"
for _ in {1..50}; do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    rm -f "$PID_FILE"
    printf 'Stopped liquorCompass Expo server (PID %s).\n' "$SERVER_PID"
    exit 0
  fi
  sleep 0.2
done

if kill -0 "$SERVER_PID" 2>/dev/null; then
  kill -KILL "$SERVER_PID" 2>/dev/null || true
fi
rm -f "$PID_FILE"
printf 'Stopped liquorCompass Expo server (PID %s).\n' "$SERVER_PID"
