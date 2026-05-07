/**
 * GHL HTTP Client
 * Thin wrapper around fetch() with:
 *   - automatic Bearer auth (via token manager)
 *   - automatic 401 retry with force-refresh
 *   - standard Version: 2021-07-28 header
 *   - JSON parsing + error surfacing
 */

import { tokenManager } from './token-manager.js';

const GHL_BASE_URL = 'https://services.leadconnectorhq.com';
const GHL_API_VERSION = '2021-07-28';

export class GhlError extends Error {
  constructor(message, { status, body, path } = {}) {
    super(message);
    this.name = 'GhlError';
    this.status = status;
    this.body = body;
    this.path = path;
  }
}

/**
 * Core request function with automatic token refresh and 401 retry.
 *
 * @param {Object} opts
 * @param {string} opts.method - HTTP method (GET, POST, PUT, PATCH, DELETE)
 * @param {string} opts.path   - API path (e.g., "/contacts/" or full URL)
 * @param {Object} [opts.query] - Query string params
 * @param {Object} [opts.body]  - JSON body (for POST/PUT/PATCH)
 * @param {Object} [opts.headers] - Additional headers
 * @param {string} [opts.locationId] - If set, exchanges Company token for a Location token
 *   for this locationId and uses it. Required for location-scoped endpoints
 *   (/opportunities, /workflows, /calendars, /locations/{id}/*, etc.).
 * @returns {Promise<any>} Parsed JSON response
 */
export async function ghlRequest({ method = 'GET', path, query, body, headers = {}, locationId }) {
  if (!path) throw new GhlError('path is required');

  const url = path.startsWith('http')
    ? new URL(path)
    : new URL(path.startsWith('/') ? path : `/${path}`, GHL_BASE_URL);

  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
  }

  const getAccessToken = async () => {
    if (locationId) {
      return tokenManager.getLocationToken(locationId);
    }
    const company = await tokenManager.getToken();
    return company.access_token;
  };

  const doRequest = async (accessToken) => {
    const res = await fetch(url.toString(), {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Version: GHL_API_VERSION,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let parsed;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }

    if (!res.ok) {
      const err = new GhlError(
        `GHL API ${res.status} ${res.statusText} on ${method} ${url.pathname}`,
        { status: res.status, body: parsed, path: url.pathname }
      );
      throw err;
    }

    return parsed;
  };

  // Attempt 1 — with current token
  let accessToken = await getAccessToken();
  try {
    return await doRequest(accessToken);
  } catch (err) {
    // Retry once on 401 with a forced refresh of whichever token was used
    if (err instanceof GhlError && err.status === 401) {
      if (locationId) {
        // Drop the cached location token and re-exchange
        tokenManager.invalidateLocationToken(locationId);
        accessToken = await tokenManager.getLocationToken(locationId);
      } else {
        const fresh = await tokenManager.forceRefresh();
        accessToken = fresh.access_token;
      }
      return await doRequest(accessToken);
    }
    throw err;
  }
}

/**
 * Convenience wrappers for common methods.
 *
 * Each wrapper accepts an optional `opts` object as the last argument:
 *   ghl.get(path, query, { locationId, headers })
 *   ghl.post(path, body, query, { locationId, headers })
 *
 * Older 3-arg call style (path, query|body, headers-as-plain-object) still works
 * for backward compatibility — if the last arg has a `locationId` or `headers`
 * key it's treated as `opts`, otherwise it's treated as plain headers.
 */
function normalizeOpts(maybeOpts) {
  if (!maybeOpts) return { locationId: undefined, headers: undefined };
  if (typeof maybeOpts === 'object' && (maybeOpts.locationId !== undefined || maybeOpts.headers !== undefined)) {
    return { locationId: maybeOpts.locationId, headers: maybeOpts.headers };
  }
  // Treat as plain headers object (legacy)
  return { locationId: undefined, headers: maybeOpts };
}

export const ghl = {
  get: (path, query, opts) => {
    const { locationId, headers } = normalizeOpts(opts);
    return ghlRequest({ method: 'GET', path, query, headers, locationId });
  },
  post: (path, body, query, opts) => {
    const { locationId, headers } = normalizeOpts(opts);
    return ghlRequest({ method: 'POST', path, body, query, headers, locationId });
  },
  put: (path, body, query, opts) => {
    const { locationId, headers } = normalizeOpts(opts);
    return ghlRequest({ method: 'PUT', path, body, query, headers, locationId });
  },
  patch: (path, body, query, opts) => {
    const { locationId, headers } = normalizeOpts(opts);
    return ghlRequest({ method: 'PATCH', path, body, query, headers, locationId });
  },
  delete: (path, query, opts) => {
    const { locationId, headers } = normalizeOpts(opts);
    return ghlRequest({ method: 'DELETE', path, query, headers, locationId });
  },
};

/**
 * Helper: get active Company token. For location-scoped operations call
 * tokenManager.getLocationToken(locationId) directly.
 */
export async function getActiveToken() {
  return tokenManager.getToken();
}
