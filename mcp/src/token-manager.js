/**
 * Token Manager
 * Handles GHL token lifecycle with automatic refresh.
 *
 * Token sources (tried in order):
 *   1. In-memory cache (if valid)
 *   2. Local file (~/.bobgrow/ghl_tokens.json on Mac, /root/.openclaw/workspace/.bobgrow_mixed_tokens.json on server)
 *   3. Remote OAuth service: POST /oauth/refresh/:tenant + GET /oauth/token/:tenant (https://oauth.automacao360.com)
 *
 * Refresh strategy:
 *   - Cached token valid (< 7h old) → return immediately
 *   - Stale → POST refresh on server, GET fresh token, persist to local disk
 *   - API returns 401 → force refresh, retry once
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const TOKEN_TTL_MS = 7 * 60 * 60 * 1000; // 7h — refresh safely before GHL's 24h expiry; also matches server threshold
const TENANT_ID = process.env.BOBGROW_TENANT || 'bobgrow';
const OAUTH_SERVICE_URL = process.env.GHL_OAUTH_SERVICE_URL || 'https://oauth.automacao360.com';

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
   * Call the central OAuth service to refresh + fetch the fresh token.
   * Also writes the token to the preferred local path so the next call can read from cache.
   * Returns the fresh token object.
   */
  async _triggerRemoteRefresh() {
    // Step 1: trigger refresh on the server
    let refreshOk = false;
    try {
      const res = await fetch(`${OAUTH_SERVICE_URL}/oauth/refresh/${TENANT_ID}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      refreshOk = res.ok;
      if (!res.ok) {
        const text = await res.text();
        // Try fallback refresh-all before giving up
        const res2 = await fetch(`${OAUTH_SERVICE_URL}/oauth/refresh-all`, { method: 'POST' });
        if (!res2.ok) {
          throw new Error(`Refresh failed ${res.status}: ${text.slice(0, 200)}`);
        }
        refreshOk = true;
      }
    } catch (err) {
      throw new Error(`Could not contact OAuth service at ${OAUTH_SERVICE_URL}: ${err.message}`);
    }

    // Step 2: fetch the fresh token (server just wrote it to its own disk)
    const res = await fetch(`${OAUTH_SERVICE_URL}/oauth/token/${TENANT_ID}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch fresh token: ${res.status}`);
    }
    const token = await res.json();
    if (!token || !token.access_token) {
      throw new Error('OAuth service returned empty token');
    }

    // Step 3: persist to local disk so subsequent calls hit the cache path
    this._persistToken(token);
    return token;
  }

  /**
   * Write a token to the preferred local path (creates dir if missing).
   */
  _persistToken(token) {
    const paths = getTokenPaths();
    const primary = paths[0];
    try {
      fs.mkdirSync(path.dirname(primary), { recursive: true });
      fs.writeFileSync(primary, JSON.stringify(token, null, 2));
    } catch (err) {
      // Non-fatal: we still return the token in memory
      process.stderr.write(`[token-manager] Could not persist to ${primary}: ${err.message}\n`);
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
        // _triggerRemoteRefresh now returns the fresh token directly AND persists to local disk.
        const fresh = await this._triggerRemoteRefresh();
        if (!this._isValid(fresh)) {
          throw new Error(`Token still appears stale after refresh. timestamp=${fresh?.timestamp}`);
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
