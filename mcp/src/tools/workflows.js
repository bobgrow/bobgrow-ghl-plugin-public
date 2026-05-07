/**
 * Workflows + Locations (tags, custom fields) tools.
 */

import { z } from 'zod';
import { ghl } from '../ghl-client.js';

export const listWorkflowsSchema = {
  name: 'ghl_list_workflows',
  description: 'List all workflows in a location. Scope: workflows.readonly.',
  inputSchema: z.object({ locationId: z.string() }),
};

export async function listWorkflows({ locationId }) {
  return ghl.get('/workflows/', { locationId }, { locationId });
}

export const addContactToWorkflowSchema = {
  name: 'ghl_add_contact_to_workflow',
  description: 'Enroll a contact in a workflow.',
  inputSchema: z.object({
    contactId: z.string(),
    workflowId: z.string(),
    locationId: z.string().describe('Location ID where the contact lives. Required for Location-token auth.'),
    eventStartTime: z.string().optional().describe('ISO datetime. Defaults to now.'),
  }),
};

export async function addContactToWorkflow({ contactId, workflowId, locationId, eventStartTime }) {
  const body = {};
  if (eventStartTime) body.eventStartTime = eventStartTime;
  return ghl.post(`/contacts/${contactId}/workflow/${workflowId}`, body, undefined, { locationId });
}

export const removeContactFromWorkflowSchema = {
  name: 'ghl_remove_contact_from_workflow',
  description: 'Remove a contact from a workflow.',
  inputSchema: z.object({
    contactId: z.string(),
    workflowId: z.string(),
    locationId: z.string().describe('Location ID where the contact lives. Required for Location-token auth.'),
  }),
};

export async function removeContactFromWorkflow({ contactId, workflowId, locationId }) {
  return ghl.delete(`/contacts/${contactId}/workflow/${workflowId}`, undefined, { locationId });
}

// ---------- Location utilities (tags, custom fields, custom values) ----------

export const listLocationTagsSchema = {
  name: 'ghl_list_location_tags',
  description: 'List all tags defined in a location. Scope: locations/tags.readonly.',
  inputSchema: z.object({ locationId: z.string() }),
};

export async function listLocationTags({ locationId }) {
  return ghl.get(`/locations/${locationId}/tags`, undefined, { locationId });
}

export const listCustomFieldsSchema = {
  name: 'ghl_list_custom_fields',
  description:
    'List custom fields for a location. Use `model` to scope (contact or opportunity). Scope: locations/customFields.readonly.',
  inputSchema: z.object({
    locationId: z.string(),
    model: z.enum(['contact', 'opportunity']).default('contact'),
  }),
};

export async function listCustomFields({ locationId, model }) {
  return ghl.get(`/locations/${locationId}/customFields`, { model }, { locationId });
}

export const listCustomValuesSchema = {
  name: 'ghl_list_custom_values',
  description: 'List custom values (key-value pairs) for a location. Scope: locations/customValues.readonly.',
  inputSchema: z.object({ locationId: z.string() }),
};

export async function listCustomValues({ locationId }) {
  return ghl.get(`/locations/${locationId}/customValues`, undefined, { locationId });
}

export const listUsersSchema = {
  name: 'ghl_list_users',
  description: 'List users (staff members) in a location. Scope: users.readonly.',
  inputSchema: z.object({ locationId: z.string() }),
};

export async function listUsers({ locationId }) {
  return ghl.get('/users/', { locationId }, { locationId });
}
