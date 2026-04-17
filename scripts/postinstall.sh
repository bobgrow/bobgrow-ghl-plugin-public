#!/bin/bash
# Runs after plugin install to set up MCP server dependencies.
set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PLUGIN_ROOT/mcp"
echo "Installing MCP server dependencies in $PWD..."
npm install --omit=dev --no-fund --no-audit 2>&1 | tail -5
echo "✅ bobgrow-ghl plugin ready. Restart Claude Code to load."
