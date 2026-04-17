/**
 * Token Manager
 * Handles GHL token lifecycle with automatic refresh.
 *
 * Token sources (tried in order):
 *   1. Local file (~/.bobgrow/ghl_tokens.json on Mac, /root/.openclaw/workspace/.bobgrow_mixed_tokens.json on server)
 *   2. Remote OAuth service (https://bobgrow.com.br/oauth/token/:tenant)
 *
 * Refresh strategy:
 *   - Cached token valid (< 8h old) → return immediately
 *   - Cached token stale → call refresh-all endpoint, reload from file
 *   - API returns 401 → force refresh, retry once
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8h — refresh before GHL's 24h expiry
const TENANT_ID = process.env.BOBGROW_TENANT || 'bobgrow';
const OAUTH_SERVICE_URL = process.env.GHL_OAUTH_SERVICE_URL || 'https://bobgrow.com.br';

// Token file locations, in priority order
function getTokenPaths() {
  const isRoot = os.userInfo().uid === 0;
  const home = os.homedir();

  if (isRoot && fs.existsSync('/root/.openclaw')) {
    // Running on Hetzner server
    return [
      '/root/.openclaw/workspace/.bobgrow_mixed_tokens.json',
      path.join(home, '.bobgrow/ghl_tokens.json'),
    ];
  }

  // Running on Mac / Cowork
  return [
    path.join(home, '.bobgrow/ghl_tokens.json'),
    path.join(home, '.openclaw/workspace/.bobgrow_mixed_tokens.json'),
  ];
}

class TokenManager {
  constructor() {
    this.cache = null;
    this.refreshPromise = null; // single-flight dedup
  }

  /**
   * Load token from local file.
   */
  _loadFromFile() {
    for (const tp of getTokenPaths()) {
      try {
        if (fs.existsSync(tp)) {
          const data = JSON.parse(fs.readFileSync(tp, 'utf8'));
          if (data.access_token) {
            return { ...data, _source: tp };
          }
        }
      } catch (err) {
        // Ignore parse errors, try next
      }
    }
    return null;
  }

  /**
   * Check if token is still valid (timestamp + TTL).
   */
  _isValid(token) {
    if (!token || !token.access_token) return false;
    const ts = token.timestamp || 0;
    const age = Date.now() - ts;
    return age < TOKEN_TTL_MS;
  }

  /**
   * Call the central OAuth service to trigger a refresh for this tenant.
   * Returns true on success.
   */
  async _triggerRemoteRefresh() {
    try {
      const res = await fetch(`${OAUTH_SERVICE_URL}/oauth/refresh/${TENANT_ID}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Refresh endpoint returned ${res.status}: ${text}`);
      }
      return true;
    } catch (err) {
      // Fallback: try refresh-all endpoint
      try {
        const res = await fetch(`${OAUTH_SERVICE_URL}/oauth/refresh-all`, {
          method: 'POST',
        });
        if (!res.ok) throw new Error(`refresh-all failed: ${res.status}`);
        return true;
      } catch (e2) {
        throw new Error(`Token refresh failed: ${err.message} (fallback also failed: ${e2.message})`);
      }
    }
  }

  /**
   * Get a valid access token, refreshing if necessary.
   * Uses single-flight pattern to avoid concurrent refreshes.
   */
  async getToken(forceRefresh = false) {
    // Try cache first
    if (!forceRefresh && this.cache && this._isValid(this.cache)) {
      return this.cache;
    }

    // Try file
    const fromFile = this._loadFromFile();
    if (!forceRefresh && this._isValid(fromFile)) {
      this.cache = fromFile;
      return this.cache;
    }

    // Need refresh — single-flight
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        await this._triggerRemoteRefresh();
        // After refresh, reload from file (server wrote new token)
        // Give filesystem/sync a moment
        await new Promise((r) => setTimeout(r, 500));
        const fresh = this._loadFromFile();
        if (!fresh) {
          throw new Error('Token refresh succeeded but no token file found locally. Check sync agent.');
        }
        if (!this._isValid(fresh)) {
          throw new Error(`Token still appears stale after refresh. timestamp=${fresh.timestamp}`);
        }
        this.cache = fresh;
        return this.cache;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  /**
   * Force a refresh (e.g., after receiving 401 from GHL).
   */
  async forceRefresh() {
    this.cache = null;
    return this.getToken(true);
  }

  /**
   * Get token status for /ghl-status command.
   */
  getStatus() {
    const token = this.cache || this._loadFromFile();
    if (!token) {
      return { ok: false, error: 'No token found' };
    }
    const age_ms = Date.now() - (token.timestamp || 0);
    const age_h = Math.round(age_ms / 3600000 * 10) / 10;
    const ttl_h = Math.round((TOKEN_TTL_MS - age_ms) / 3600000 * 10) / 10;
    return {
      ok: this._isValid(token),
      companyId: token.companyId,
      locationId: token.locationId,
      userType: token.userType,
      scopes: token.scope ? token.scope.split(' ').length : 0,
      age_hours: age_h,
      ttl_hours_remaining: ttl_h,
      source: token._source,
    };
  }
}

export const tokenManager = new TokenManager();
