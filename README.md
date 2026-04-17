# bobgrow-ghl — Claude Code Plugin

GoHighLevel (GHL) integration for BobGrow operations with **automatic token refresh**.

## What's inside

| Component | Purpose |
|-----------|---------|
| **MCP server** (`mcp/`) | 28 tools covering all 148 authorized OAuth scopes |
| **Skill** (`skills/ghl/`) | Detailed instructions for Claude on when & how to use each tool |
| **Slash commands** (`commands/`) | `/ghl-status` — diagnose token health |

## Key feature: transparent token refresh

You will **never see "token expired" errors**. The plugin:

1. On every tool call, checks if the cached token is still valid (< 8h old).
2. If stale, calls the central OAuth service at `https://bobgrow.com.br/oauth/refresh/bobgrow`.
3. If the GHL API returns `401`, the call is retried once with a forced refresh.
4. Falls back to `/oauth/refresh-all` if the per-tenant endpoint fails.

Token files are auto-discovered:
- On Mac: `~/.bobgrow/ghl_tokens.json` (kept in sync via launchd agent).
- On server: `/root/.openclaw/workspace/.bobgrow_mixed_tokens.json`.

## Install

### Option A — Claude Code (recommended)

```bash
# One-time: add the BobGrow marketplace
claude plugin install bobgrow/bobgrow-ghl-plugin-public

# Or clone locally and install as a local plugin
git clone https://github.com/bobgrow/bobgrow-ghl-plugin-public ~/.claude/plugins/bobgrow-ghl
```

### Option B — Manual MCP setup

Add to your `~/.claude.json`:

```json
{
  "mcpServers": {
    "bobgrow-ghl": {
      "command": "node",
      "args": ["/absolute/path/to/bobgrow-ghl-plugin-public/mcp/server.js"]
    }
  }
}
```

Then `cd mcp && npm install`.

## Tools

### Universal (covers all 148 scopes)
- `ghl_api_call` — arbitrary GHL API request (method + path + body)

### Contacts
- `ghl_search_contacts`, `ghl_get_contact`, `ghl_create_contact`, `ghl_update_contact`
- `ghl_add_contact_tags`, `ghl_remove_contact_tags`

### Opportunities (pipeline)
- `ghl_search_opportunities`, `ghl_get_opportunity`, `ghl_create_opportunity`, `ghl_update_opportunity`
- `ghl_list_pipelines`

### Conversations & messaging
- `ghl_search_conversations`, `ghl_get_messages`, `ghl_send_message`, `ghl_create_conversation`

### Calendars
- `ghl_list_calendars`, `ghl_get_free_slots`, `ghl_create_appointment`, `ghl_get_calendar_events`

### Workflows & location utils
- `ghl_list_workflows`, `ghl_add_contact_to_workflow`, `ghl_remove_contact_from_workflow`
- `ghl_list_location_tags`, `ghl_list_custom_fields`, `ghl_list_custom_values`, `ghl_list_users`

### Diagnostics
- `ghl_token_status` — check token health (age, scopes, source)

## Environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `BOBGROW_TENANT` | `bobgrow` | Tenant ID for multi-tenant refresh |
| `GHL_OAUTH_SERVICE_URL` | `https://bobgrow.com.br` | OAuth refresh service base URL |

## Architecture

```
Claude (main agent / Cowork)
    │
    │ tool call: ghl_search_contacts
    ▼
MCP server (stdio)
    │
    ├── token-manager ───► cached? valid? ─── no ──► POST /oauth/refresh/bobgrow
    │                                                    │
    │                                                    ▼
    │                                               Hetzner OAuth service
    │                                                    │
    │                                                    ▼
    │                                               GHL OAuth endpoint
    │                                                    │
    │                                                    ▼
    │                                               new token written to disk
    │                                                    │
    │   ◄── (file sync'd to Mac via launchd every 6h) ───┘
    │
    └── ghl-client ───► GHL API (with Bearer + Version: 2021-07-28)
                            │
                            └─ on 401 ─► force refresh + retry once
```

## Development

```bash
cd mcp
npm install
node server.js  # Runs the MCP server on stdio (for testing)
```

## License

UNLICENSED — internal use for BobGrow AI Consulting.
