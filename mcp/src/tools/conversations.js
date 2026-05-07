/**
 * Conversations tools — messaging (SMS/WhatsApp/Email/etc.).
 * Scope: conversations.readonly, conversations.write, conversations/message.readonly, conversations/message.write, conversations/reports.readonly
 */

import { z } from 'zod';
import { ghl } from '../ghl-client.js';

export const searchConversationsSchema = {
  name: 'ghl_search_conversations',
  description: 'Search conversations in a location. Filter by contact, assigned user, status, or free text.',
  inputSchema: z.object({
    locationId: z.string(),
    contactId: z.string().optional(),
    assignedTo: z.string().optional(),
    query: z.string().optional(),
    status: z.enum(['read', 'unread', 'starred', 'recents', 'all']).optional(),
    limit: z.number().int().min(1).max(100).default(25),
    lastMessageType: z.enum(['TYPE_SMS','TYPE_EMAIL','TYPE_WHATSAPP','TYPE_IG','TYPE_FB','TYPE_CALL','TYPE_WEBCHAT','TYPE_LIVE_CHAT']).optional(),
  }),
};

export async function searchConversations(args) {
  return ghl.get('/conversations/search', args, { locationId: args.locationId });
}

export const getMessagesSchema = {
  name: 'ghl_get_messages',
  description: 'Get messages from a conversation.',
  inputSchema: z.object({
    conversationId: z.string(),
    locationId: z.string().describe('Location ID owning the conversation. Required for Location-token auth.'),
    limit: z.number().int().min(1).max(100).default(20),
    lastMessageId: z.string().optional().describe('Pagination cursor.'),
    type: z
      .enum(['TYPE_SMS', 'TYPE_EMAIL', 'TYPE_WHATSAPP', 'TYPE_IG', 'TYPE_FB', 'TYPE_CALL', 'TYPE_WEBCHAT', 'TYPE_LIVE_CHAT'])
      .optional(),
  }),
};

export async function getMessages({ conversationId, locationId, ...query }) {
  return ghl.get(`/conversations/${conversationId}/messages`, query, { locationId });
}

export const sendMessageSchema = {
  name: 'ghl_send_message',
  description:
    'Send a message (SMS, WhatsApp, Email, etc.) to a contact. ' +
    'Channel is determined by `type`. Attachments can be URLs.',
  inputSchema: z.object({
    type: z
      .enum(['SMS', 'Email', 'WhatsApp', 'IG', 'FB', 'Custom', 'Live_Chat'])
      .describe('Message channel.'),
    contactId: z.string(),
    locationId: z.string().describe('Location ID owning the contact/conversation. Required for Location-token auth.'),
    message: z.string().optional().describe('Text body. Required unless using `html` for Email.'),
    html: z.string().optional().describe('HTML body (Email only).'),
    subject: z.string().optional().describe('Subject (Email only).'),
    attachments: z.array(z.string().url()).optional().describe('URLs of files to attach.'),
    fromNumber: z.string().optional().describe('From phone (SMS/WhatsApp). Optional; uses default if omitted.'),
    toNumber: z.string().optional(),
    emailFrom: z.string().optional(),
    emailTo: z.string().optional(),
    templateId: z.string().optional().describe('Use a saved template by ID.'),
  }),
};

export async function sendMessage(args) {
  const { locationId, ...body } = args;
  return ghl.post('/conversations/messages', body, undefined, { locationId });
}

export const createConversationSchema = {
  name: 'ghl_create_conversation',
  description: 'Create a new conversation thread for a contact.',
  inputSchema: z.object({
    locationId: z.string(),
    contactId: z.string(),
  }),
};

export async function createConversation(args) {
  return ghl.post('/conversations/', args, undefined, { locationId: args.locationId });
}
