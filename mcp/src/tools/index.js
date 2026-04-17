/**
 * Tool registry — exposes all tools to the MCP server.
 */

import { ghlApiCallSchema, ghlApiCall } from './universal.js';

import {
  searchContactsSchema, searchContacts,
  getContactSchema, getContact,
  createContactSchema, createContact,
  updateContactSchema, updateContact,
  addContactTagsSchema, addContactTags,
  removeContactTagsSchema, removeContactTags,
} from './contacts.js';

import {
  searchOpportunitiesSchema, searchOpportunities,
  getOpportunitySchema, getOpportunity,
  createOpportunitySchema, createOpportunity,
  updateOpportunitySchema, updateOpportunity,
  listPipelinesSchema, listPipelines,
} from './opportunities.js';

import {
  searchConversationsSchema, searchConversations,
  getMessagesSchema, getMessages,
  sendMessageSchema, sendMessage,
  createConversationSchema, createConversation,
} from './conversations.js';

import {
  listCalendarsSchema, listCalendars,
  getFreeSlotsSchema, getFreeSlots,
  createAppointmentSchema, createAppointment,
  getCalendarEventsSchema, getCalendarEvents,
} from './calendars.js';

import {
  listWorkflowsSchema, listWorkflows,
  addContactToWorkflowSchema, addContactToWorkflow,
  removeContactFromWorkflowSchema, removeContactFromWorkflow,
  listLocationTagsSchema, listLocationTags,
  listCustomFieldsSchema, listCustomFields,
  listCustomValuesSchema, listCustomValues,
  listUsersSchema, listUsers,
} from './workflows.js';

import { tokenManager } from '../token-manager.js';

/**
 * All tools, keyed by name. Each entry: { schema, handler }.
 */
export const TOOLS = {
  // Universal — covers 100% of scopes
  [ghlApiCallSchema.name]: { schema: ghlApiCallSchema, handler: ghlApiCall },

  // Contacts
  [searchContactsSchema.name]:       { schema: searchContactsSchema,       handler: searchContacts },
  [getContactSchema.name]:           { schema: getContactSchema,           handler: getContact },
  [createContactSchema.name]:        { schema: createContactSchema,        handler: createContact },
  [updateContactSchema.name]:        { schema: updateContactSchema,        handler: updateContact },
  [addContactTagsSchema.name]:       { schema: addContactTagsSchema,       handler: addContactTags },
  [removeContactTagsSchema.name]:    { schema: removeContactTagsSchema,    handler: removeContactTags },

  // Opportunities
  [searchOpportunitiesSchema.name]:  { schema: searchOpportunitiesSchema,  handler: searchOpportunities },
  [getOpportunitySchema.name]:       { schema: getOpportunitySchema,       handler: getOpportunity },
  [createOpportunitySchema.name]:    { schema: createOpportunitySchema,    handler: createOpportunity },
  [updateOpportunitySchema.name]:    { schema: updateOpportunitySchema,    handler: updateOpportunity },
  [listPipelinesSchema.name]:        { schema: listPipelinesSchema,        handler: listPipelines },

  // Conversations / messaging
  [searchConversationsSchema.name]:  { schema: searchConversationsSchema,  handler: searchConversations },
  [getMessagesSchema.name]:          { schema: getMessagesSchema,          handler: getMessages },
  [sendMessageSchema.name]:          { schema: sendMessageSchema,          handler: sendMessage },
  [createConversationSchema.name]:   { schema: createConversationSchema,   handler: createConversation },

  // Calendars
  [listCalendarsSchema.name]:        { schema: listCalendarsSchema,        handler: listCalendars },
  [getFreeSlotsSchema.name]:         { schema: getFreeSlotsSchema,         handler: getFreeSlots },
  [createAppointmentSchema.name]:    { schema: createAppointmentSchema,    handler: createAppointment },
  [getCalendarEventsSchema.name]:    { schema: getCalendarEventsSchema,    handler: getCalendarEvents },

  // Workflows + location utils
  [listWorkflowsSchema.name]:               { schema: listWorkflowsSchema,               handler: listWorkflows },
  [addContactToWorkflowSchema.name]:        { schema: addContactToWorkflowSchema,        handler: addContactToWorkflow },
  [removeContactFromWorkflowSchema.name]:   { schema: removeContactFromWorkflowSchema,   handler: removeContactFromWorkflow },
  [listLocationTagsSchema.name]:            { schema: listLocationTagsSchema,            handler: listLocationTags },
  [listCustomFieldsSchema.name]:            { schema: listCustomFieldsSchema,            handler: listCustomFields },
  [listCustomValuesSchema.name]:            { schema: listCustomValuesSchema,            handler: listCustomValues },
  [listUsersSchema.name]:                   { schema: listUsersSchema,                   handler: listUsers },

  // Token status / diagnostics
  ghl_token_status: {
    schema: {
      name: 'ghl_token_status',
      description:
        'Diagnostic: show current token status (age, scopes, companyId, source). ' +
        'Use when debugging auth issues.',
      inputSchema: (await import('zod')).z.object({}),
    },
    handler: async () => tokenManager.getStatus(),
  },
};
