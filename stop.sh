#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$PROJECT_ROOT/.expo/server.pid"

if [[ ! -f "$PID_FILE" ]]; then
  printf 'No liquorCompass Expo server started by ./start.sh is running.\n'
  exit 0
fi

SERVER_PID="$(cat "$PID_FILE")"
if [[ ! "$SERVER_PID" =~ ^[0-9]+$ ]]; then
  rm -f "$PID_FILE"
  printf 'Removed an invalid Expo server PID file.\n'
  exit 0
fi

SERVER_COMMAND="$(ps -p "$SERVER_PID" -o command= 2>/dev/null || true)"
if [[ -z "$SERVER_COMMAND" ]]; then
  rm -f "$PID_FILE"
  printf 'Removed a stale Expo server PID file.\n'
  exit 0
fi

if [[ "$SERVER_COMMAND" != *"$PROJECT_ROOT/node_modules/expo/bin/cli"* && \
      "$SERVER_COMMAND" != *"$PROJECT_ROOT/node_modules/.bin/expo"* ]]; then
  rm -f "$PID_FILE"
  printf 'PID %s is not this project’s Expo CLI process; left it untouched. Removed the stale PID file.\n' "$SERVER_PID" >&2
  exit 1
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
