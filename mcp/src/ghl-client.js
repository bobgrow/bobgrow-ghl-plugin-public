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
 * @returns {Promise<any>} Parsed JSON response
 */
export async function ghlRequest({ method = 'GET', path, query, body, headers = {} }) {
  if (!path) throw new GhlError('path is required');

  const url = path.startsWith('http')
    ? new URL(path)
    : new URL(path.startsWith('/') ? path : `/${path}`, GHL_BASE_URL);

  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
  }

  const doRequest = async (token) => {
    const res = await fetch(url.toString(), {
      method,
      headers: {
        Authorization: `Bearer ${token.access_token}`,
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
  let token = await tokenManager.getToken();
  try {
    return await doRequest(token);
  } catch (err) {
    // Retry once on 401 with a forced refresh
    if (err instanceof GhlError && err.status === 401) {
      token = await tokenManager.forceRefresh();
      return await doRequest(token);
    }
    throw err;
  }
}

/**
 * Convenience wrappers for common methods.
 */
export const ghl = {
  get:    (path, query, headers)         => ghlRequest({ method: 'GET',    path, query, headers }),
  post:   (path, body, query, headers)   => ghlRequest({ method: 'POST',   path, body, query, headers }),
  put:    (path, body, query, headers)   => ghlRequest({ method: 'PUT',    path, body, query, headers }),
  patch:  (path, body, query, headers)   => ghlRequest({ method: 'PATCH',  path, body, query, headers }),
  delete: (path, query, headers)         => ghlRequest({ method: 'DELETE', path, query, headers }),
};

/**
 * Helper: get active token (for location-scoped operations).
 */
export async function getActiveToken() {
  return tokenManager.getToken();
}
