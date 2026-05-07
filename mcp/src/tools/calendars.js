/**
 * Calendars tools.
 * Scope: calendars.readonly, calendars.write, calendars/events.readonly, calendars/events.write, calendars/groups.readonly, calendars/groups.write
 */

import { z } from 'zod';
import { ghl } from '../ghl-client.js';

export const listCalendarsSchema = {
  name: 'ghl_list_calendars',
  description: 'List calendars in a location.',
  inputSchema: z.object({ locationId: z.string(), groupId: z.string().optional() }),
};

export async function listCalendars(args) {
  return ghl.get('/calendars/', args, { locationId: args.locationId });
}

export const getFreeSlotsSchema = {
  name: 'ghl_get_free_slots',
  description: 'Get available time slots for a calendar within a date range.',
  inputSchema: z.object({
    calendarId: z.string(),
    locationId: z.string().describe('Location ID owning the calendar. Required for Location-token auth.'),
    startDate: z.number().describe('Start date as Unix timestamp (ms).'),
    endDate: z.number().describe('End date as Unix timestamp (ms).'),
    timezone: z.string().optional().describe('IANA tz (e.g., "America/Sao_Paulo").'),
    userId: z.string().optional().describe('Filter slots for a specific staff user.'),
  }),
};

export async function getFreeSlots({ calendarId, locationId, ...query }) {
  return ghl.get(`/calendars/${calendarId}/free-slots`, query, { locationId });
}

export const createAppointmentSchema = {
  name: 'ghl_create_appointment',
  description: 'Book an appointment on a calendar for a contact.',
  inputSchema: z.object({
    calendarId: z.string(),
    locationId: z.string(),
    contactId: z.string(),
    startTime: z.string().describe('ISO 8601 datetime (e.g., 2026-04-20T14:00:00-03:00).'),
    endTime: z.string().optional(),
    title: z.string().optional(),
    appointmentStatus: z.enum(['new', 'confirmed', 'cancelled', 'showed', 'noshow', 'invalid']).default('new'),
    assignedUserId: z.string().optional(),
    address: z.string().optional(),
    meetingLocationType: z.enum(['custom', 'zoom', 'gmeet', 'phone', 'address', 'ms_teams', 'google']).optional(),
  }),
};

export async function createAppointment(args) {
  return ghl.post('/calendars/events/appointments', args, undefined, { locationId: args.locationId });
}

export const getCalendarEventsSchema = {
  name: 'ghl_get_calendar_events',
  description: 'List events/appointments on a calendar within a window.',
  inputSchema: z.object({
    locationId: z.string(),
    calendarId: z.string().optional(),
    userId: z.string().optional(),
    startTime: z.number().describe('Unix ms.'),
    endTime: z.number().describe('Unix ms.'),
  }),
};

export async function getCalendarEvents(args) {
  return ghl.get('/calendars/events', args, { locationId: args.locationId });
}
