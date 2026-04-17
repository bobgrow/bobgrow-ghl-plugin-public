---
description: Show GHL token status, scopes, and age. Use to diagnose auth issues.
---

Use the `ghl_token_status` tool from the bobgrow-ghl MCP server to fetch the current token state.

Report the result in this format:

```
GHL Token Status
─────────────────
Status:      ✅ valid / ⚠️ stale / ❌ missing
Company ID:  <companyId>
Location ID: <locationId or N/A>
User type:   <userType>
Scopes:      <n> / 148
Age:         <age_hours>h (refreshed <N>h ago)
TTL left:    <ttl_hours_remaining>h until auto-refresh
Source:      <file path>
```

If `ok: false`, explain what to do:
- "No token found" → run the skill's auth flow or sync from server (`launchctl kickstart -k gui/$(id -u)/com.bobgrow.sync-ghl-token`)
- "Still stale after refresh" → the OAuth service may be down; check https://bobgrow.com.br/health
