/**
 * Opportunities tools — pipeline / deal management.
 * Scope: opportunities.readonly, opportunities.write
 */

import { z } from 'zod';
import { ghl } from '../ghl-client.js';

export const searchOpportunitiesSchema = {
  name: 'ghl_search_opportunities',
  description:
    'Search opportunities (deals) in a pipeline. Supports filters by stage, status, assigned user, contact, and custom fields.',
  inputSchema: z.object({
    location_id: z.string().describe('Location ID (note: uses snake_case per GHL API).'),
    pipeline_id: z.string().optional().describe('Filter by pipeline.'),
    pipeline_stage_id: z.string().optional().describe('Filter by stage.'),
    assigned_to: z.string().optional().describe('Filter by assigned user ID.'),
    contact_id: z.string().optional().describe('Filter by contact ID.'),
    status: z
      .enum(['open', 'won', 'lost', 'abandoned', 'all'])
      .optional()
      .describe('Filter by status.'),
    q: z.string().optional().describe('Free-text search on opportunity name.'),
    date: z.string().optional().describe('Date filter (YYYY-MM-DD).'),
    endDate: z.string().optional(),
    limit: z.number().int().min(1).max(100).default(20),
    page: z.number().int().min(1).default(1),
  }),
};

export async function searchOpportunities(args) {
  return ghl.get('/opportunities/search', args, { locationId: args.location_id });
}

export const getOpportunitySchema = {
  name: 'ghl_get_opportunity',
  description: 'Fetch a single opportunity by ID.',
  inputSchema: z.object({
    opportunityId: z.string(),
    locationId: z.string().describe('Location ID owning the opportunity. Required for Location-token auth.'),
  }),
};

export async function getOpportunity({ opportunityId, locationId }) {
  return ghl.get(`/opportunities/${opportunityId}`, undefined, { locationId });
}

export const createOpportunitySchema = {
  name: 'ghl_create_opportunity',
  description: 'Create a new opportunity in a pipeline stage.',
  inputSchema: z.object({
    pipelineId: z.string(),
    locationId: z.string(),
    name: z.string().describe('Opportunity/deal name.'),
    pipelineStageId: z.string().describe('Initial stage ID.'),
    status: z.enum(['open', 'won', 'lost', 'abandoned']).default('open'),
    contactId: z.string().describe('Associated contact ID.'),
    monetaryValue: z.number().optional(),
    assignedTo: z.string().optional().describe('User ID to assign.'),
    customFields: z.array(z.object({ id: z.string(), key: z.string().optional(), field_value: z.any() })).optional(),
  }),
};

export async function createOpportunity(args) {
  return ghl.post('/opportunities/', args, undefined, { locationId: args.locationId });
}

export const updateOpportunitySchema = {
  name: 'ghl_update_opportunity',
  description:
    'Update an opportunity (move stage, change status, update value, reassign). Only provided fields are updated.',
  inputSchema: z.object({
    opportunityId: z.string(),
    locationId: z.string().describe('Location ID owning the opportunity. Required for Location-token auth.'),
    name: z.string().optional(),
    pipelineStageId: z.string().optional().describe('Move opportunity to this stage.'),
    status: z.enum(['open', 'won', 'lost', 'abandoned']).optional(),
    monetaryValue: z.number().optional(),
    assignedTo: z.string().optional(),
    customFields: z.array(z.object({ id: z.string(), key: z.string().optional(), field_value: z.any() })).optional(),
  }),
};

export async function updateOpportunity({ opportunityId, locationId, ...body }) {
  return ghl.put(`/opportunities/${opportunityId}`, body, undefined, { locationId });
}

export const listPipelinesSchema = {
  name: 'ghl_list_pipelines',
  description: 'List all pipelines in a location, including their stages.',
  inputSchema: z.object({ locationId: z.string() }),
};

export async function listPipelines({ locationId }) {
  return ghl.get('/opportunities/pipelines', { locationId }, { locationId });
}
