#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "[1/2] Starting network bridge (c2w-net) on ws://127.0.0.1:8888 ..."
./bin/c2w-net --listen-ws 127.0.0.1:8888 &
NET_PID=$!
trap 'kill "$NET_PID" >/dev/null 2>&1 || true' EXIT

echo "[2/2] Starting Abda Linux web server on http://127.0.0.1:8080 ..."
python3 web/server.py 8080
