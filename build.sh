#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

VM_MEM="${VM_MEMORY_SIZE_MB:-512}"
VM_CORES="${VM_CORE_NUMS:-4}"

echo "[1/2] Building Abda Linux Docker image..."
docker build -t abda-linux:latest .

echo "[2/2] Exporting abda-linux:latest (${VM_MEM}MB RAM, ${VM_CORES} vCPUs)..."
./bin/c2w --to-js \
  --build-arg "VM_MEMORY_SIZE_MB=${VM_MEM}" \
  --build-arg "VM_CORE_NUMS=${VM_CORES}" \
  abda-linux:latest web/

echo "Done! Run './start.sh' and open http://127.0.0.1:8080"
