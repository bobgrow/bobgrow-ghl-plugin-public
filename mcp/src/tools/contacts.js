/**
 * Contacts tools — common operations on GHL contacts.
 * Scope: contacts.readonly, contacts.write
 */

import { z } from 'zod';
import { ghl } from '../ghl-client.js';

export const searchContactsSchema = {
  name: 'ghl_search_contacts',
  description:
    'Search contacts in a location. Returns up to `pageLimit` results with pagination. ' +
    'Supports filtering by phone, email, or free-text query.',
  inputSchema: z.object({
    locationId: z.string().describe('GHL location ID.'),
    query: z.string().optional().describe('Free-text search (name, email, phone).'),
    phone: z.string().optional().describe('Exact phone match (E.164 format preferred).'),
    email: z.string().optional().describe('Exact email match.'),
    pageLimit: z.number().int().min(1).max(100).default(25).describe('Results per page (1-100).'),
    startAfterId: z.string().optional().describe('Pagination cursor: last contact ID from previous page.'),
    startAfter: z.number().optional().describe('Pagination cursor: timestamp from previous page.'),
  }),
};

export async function searchContacts(args) {
  const { locationId, query, phone, email, pageLimit, startAfterId, startAfter } = args;
  const q = { locationId, pageLimit };
  if (query) q.query = query;
  if (phone) q.phone = phone;
  if (email) q.email = email;
  if (startAfterId) q.startAfterId = startAfterId;
  if (startAfter) q.startAfter = startAfter;
  return ghl.get('/contacts/', q, { locationId });
}

export const getContactSchema = {
  name: 'ghl_get_contact',
  description: 'Fetch a single contact by ID, including custom fields and tags.',
  inputSchema: z.object({
    contactId: z.string().describe('The contact ID.'),
    locationId: z.string().describe('Location ID owning the contact. Required for Location-token auth.'),
  }),
};

export async function getContact({ contactId, locationId }) {
  return ghl.get(`/contacts/${contactId}`, undefined, { locationId });
}

export const createContactSchema = {
  name: 'ghl_create_contact',
  description:
    'Create a new contact. Use `customFields` to set custom values by ID. ' +
    'Returns the created contact object.',
  inputSchema: z.object({
    locationId: z.string().describe('Location where the contact is created.'),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    name: z.string().optional().describe('Full name (used if first/last not provided).'),
    email: z.string().optional(),
    phone: z.string().optional().describe('Preferably E.164 format (+5511...).'),
    source: z.string().optional().describe('Lead source label.'),
    tags: z.array(z.string()).optional().describe('Tags to apply on creation.'),
    customFields: z
      .array(
        z.object({
          id: z.string().describe('Custom field ID.'),
          value: z.any().describe('Value — type depends on the field.'),
        })
      )
      .optional(),
    companyName: z.string().optional(),
    address1: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
    postalCode: z.string().optional(),
  }),
};

export async function createContact(args) {
  return ghl.post('/contacts/', args, undefined, { locationId: args.locationId });
}

export const updateContactSchema = {
  name: 'ghl_update_contact',
  description: 'Update fields on an existing contact. Only provided fields are updated.',
  inputSchema: z.object({
    contactId: z.string(),
    locationId: z.string().describe('Location ID owning the contact. Required for Location-token auth.'),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    email: z.string().optional(),
    phone: z.string().optional(),
    tags: z.array(z.string()).optional(),
    customFields: z
      .array(z.object({ id: z.string(), value: z.any() }))
      .optional(),
  }),
};

export async function updateContact({ contactId, locationId, ...body }) {
  return ghl.put(`/contacts/${contactId}`, body, undefined, { locationId });
}

export const addContactTagsSchema = {
  name: 'ghl_add_contact_tags',
  description: 'Add tags to a contact. Existing tags are preserved.',
  inputSchema: z.object({
    contactId: z.string(),
    locationId: z.string().describe('Location ID owning the contact. Required for Location-token auth.'),
    tags: z.array(z.string()).min(1),
  }),
};

export async function addContactTags({ contactId, locationId, tags }) {
  return ghl.post(`/contacts/${contactId}/tags`, { tags }, undefined, { locationId });
}

export const removeContactTagsSchema = {
  name: 'ghl_remove_contact_tags',
  description: 'Remove tags from a contact.',
  inputSchema: z.object({
    contactId: z.string(),
    locationId: z.string().describe('Location ID owning the contact. Required for Location-token auth.'),
    tags: z.array(z.string()).min(1),
  }),
};

export async function removeContactTags({ contactId, locationId, tags }) {
  return ghl.delete(`/contacts/${contactId}/tags`, { tags: tags.join(',') }, { locationId });
}
