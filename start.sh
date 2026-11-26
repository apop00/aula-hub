#!/usr/bin/env bash
set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TOOLS_NODE="$SCRIPT_DIR/../.tools/node/bin"
if [ -d "$TOOLS_NODE" ]; then
  export PATH="$TOOLS_NODE:$PATH"
fi
cd "$SCRIPT_DIR"
echo "Avvio AulaHub su http://localhost:5173 (API su http://localhost:3001)..."
npm run dev
