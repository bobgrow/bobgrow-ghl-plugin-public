#!/usr/bin/env node
/**
 * BobGrow GHL — MCP Server
 *
 * Provides GoHighLevel API access with automatic token refresh.
 * Covers all 148 authorized OAuth scopes via:
 *   - 27 convenience tools for common operations
 *   - 1 universal `ghl_api_call` for arbitrary endpoints
 *
 * Token lifecycle is managed transparently — Claude never sees
 * "token expired" errors as long as the OAuth service is reachable.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { TOOLS } from './src/tools/index.js';

const server = new Server(
  {
    name: 'bobgrow-ghl',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// ---------------- List tools ----------------

server.setRequestHandler(ListToolsRequestSchema, async () => {
  const tools = Object.values(TOOLS).map(({ schema }) => ({
    name: schema.name,
    description: schema.description,
    inputSchema: zodToJsonSchema(schema.inputSchema, { target: 'jsonSchema7' }),
  }));
  return { tools };
});

// ---------------- Call tool ----------------

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;
  const entry = TOOLS[name];
  if (!entry) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Unknown tool: ${name}` }],
    };
  }

  try {
    // Validate input against Zod schema
    const parsed = entry.schema.inputSchema.safeParse(args);
    if (!parsed.success) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `Invalid arguments for ${name}:\n${JSON.stringify(parsed.error.issues, null, 2)}`,
          },
        ],
      };
    }

    const result = await entry.handler(parsed.data);
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
  } catch (err) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `Tool ${name} failed: ${err.message || String(err)}`,
        },
      ],
    };
  }
});

// ---------------- Start ----------------

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // Do not log to stdout — it's the MCP channel. Use stderr for diagnostics.
  process.stderr.write(`[bobgrow-ghl] MCP server running, ${Object.keys(TOOLS).length} tools loaded.\n`);
}

main().catch((err) => {
  process.stderr.write(`[bobgrow-ghl] FATAL: ${err.stack || err.message}\n`);
  process.exit(1);
});
