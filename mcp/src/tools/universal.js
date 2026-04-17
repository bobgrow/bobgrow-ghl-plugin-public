/**
 * Universal GHL API Tool
 * Covers 100% of the 148 scopes by making arbitrary authenticated requests.
 * Use this when no high-level convenience tool fits the need.
 */

import { z } from 'zod';
import { ghlRequest, GhlError } from '../ghl-client.js';

export const ghlApiCallSchema = {
  name: 'ghl_api_call',
  description:
    'Universal GoHighLevel API call. Covers all 148 authorized scopes. ' +
    'Use this when no dedicated tool matches. Examples: ' +
    '(1) GET /contacts/ with query {locationId, query, limit} to search contacts. ' +
    '(2) POST /conversations/messages with body {type, message, contactId} to send SMS. ' +
    '(3) GET /locations/{locationId}/customFields to list custom fields. ' +
    'Token refresh is automatic. On 401 the call is retried once with a fresh token. ' +
    'Always check the GHL API reference (https://highlevel.stoplight.io/docs/integrations) for exact paths and schemas.',
  inputSchema: z.object({
    method: z
      .enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
      .describe('HTTP method. Default GET.')
      .default('GET'),
    path: z
      .string()
      .describe(
        'API path, starting with / (e.g., "/contacts/" or "/opportunities/search"). ' +
          'Do NOT include the base URL. Path params should be interpolated (e.g., "/contacts/ABC123").'
      ),
    query: z
      .record(z.union([z.string(), z.number(), z.boolean()]))
      .optional()
      .describe('Query string params as a flat object.'),
    body: z
      .record(z.any())
      .optional()
      .describe('JSON body. Required for POST/PUT/PATCH.'),
    headers: z
      .record(z.string())
      .optional()
      .describe('Additional headers. Authorization and Version are set automatically.'),
  }),
};

export async function ghlApiCall({ method = 'GET', path, query, body, headers }) {
  try {
    const result = await ghlRequest({ method, path, query, body, headers });
    return {
      ok: true,
      data: result,
    };
  } catch (err) {
    if (err instanceof GhlError) {
      return {
        ok: false,
        error: {
          message: err.message,
          status: err.status,
          body: err.body,
          path: err.path,
        },
      };
    }
    return {
      ok: false,
      error: { message: err.message || String(err) },
    };
  }
}
