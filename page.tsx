import { google, calendar_v3 } from 'googleapis'
import { TimeSlot } from '@/types'
import { addHours, startOfDay, endOfDay, addDays, format, parseISO } from 'date-fns'

const SCOPES = ['https://www.googleapis.com/auth/calendar']

export function createOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  )
}

export function getAuthUrl(): string {
  const oauth2Client = createOAuthClient()
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  })
}

export async function getTokensFromCode(code: string) {
  const oauth2Client = createOAuthClient()
  const { tokens } = await oauth2Client.getToken(code)
  return tokens
}

export async function getCalendarClient(tokens: Record<string, unknown>) {
  const oauth2Client = createOAuthClient()
  oauth2Client.setCredentials(tokens as Parameters<typeof oauth2Client.setCredentials>[0])
  return google.calendar({ version: 'v3', auth: oauth2Client })
}

// Business hours: Mon-Sat 7AM-6PM, slots every hour, 2hr duration
const BUSINESS_START = 7  // 7 AM
const BUSINESS_END = 16   // 4 PM (last slot starts here, ends 6PM)
const SLOT_DURATION_HOURS = 2
const DAYS_AHEAD = 7

export async function getAvailableSlots(
  tokens: Record<string, unknown>,
  preferredDate?: string
): Promise<TimeSlot[]> {
  const calendar = await getCalendarClient(tokens)
  const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'

  const startDate = preferredDate ? parseISO(preferredDate) : new Date()
  const endDate = addDays(startDate, DAYS_AHEAD)

  // Fetch existing events
  const eventsRes = await calendar.events.list({
    calendarId,
    timeMin: startOfDay(startDate).toISOString(),
    timeMax: endOfDay(endDate).toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
  })

  const existingEvents = eventsRes.data.items || []

  // Generate all possible slots
  const allSlots: TimeSlot[] = []
  const now = new Date()

  for (let dayOffset = 0; dayOffset < DAYS_AHEAD; dayOffset++) {
    const day = addDays(startDate, dayOffset)
    const dayOfWeek = day.getDay() // 0=Sun, 6=Sat

    // Skip Sundays
    if (dayOfWeek === 0) continue

    for (let hour = BUSINESS_START; hour <= BUSINESS_END; hour++) {
      const slotStart = new Date(day)
      slotStart.setHours(hour, 0, 0, 0)
      const slotEnd = addHours(slotStart, SLOT_DURATION_HOURS)

      // Skip past slots
      if (slotStart <= now) continue

      // Check if slot conflicts with existing events
      const hasConflict = existingEvents.some((event) => {
        const eventStart = parseISO(event.start?.dateTime || event.start?.date || '')
        const eventEnd = parseISO(event.end?.dateTime || event.end?.date || '')
        return slotStart < eventEnd && slotEnd > eventStart
      })

      allSlots.push({
        start: slotStart.toISOString(),
        end: slotEnd.toISOString(),
        available: !hasConflict,
        label: `${format(slotStart, 'EEE, MMM d')} at ${format(slotStart, 'h:mm a')}`,
      })
    }
  }

  return allSlots.filter((s) => s.available).slice(0, 12)
}

export async function createCalendarEvent(
  tokens: Record<string, unknown>,
  {
    title,
    description,
    startTime,
    endTime,
    address,
    attendeeEmail,
  }: {
    title: string
    description: string
    startTime: string
    endTime: string
    address: string
    attendeeEmail?: string
  }
): Promise<calendar_v3.Schema$Event> {
  const calendar = await getCalendarClient(tokens)
  const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'

  const event: calendar_v3.Schema$Event = {
    summary: title,
    description,
    location: address,
    start: { dateTime: startTime, timeZone: 'America/New_York' },
    end: { dateTime: endTime, timeZone: 'America/New_York' },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'email', minutes: 24 * 60 },
        { method: 'popup', minutes: 60 },
      ],
    },
  }

  if (attendeeEmail) {
    event.attendees = [{ email: attendeeEmail }]
  }

  const res = await calendar.events.insert({ calendarId, requestBody: event })
  return res.data
}

export async function cancelCalendarEvent(
  tokens: Record<string, unknown>,
  eventId: string
): Promise<void> {
  const calendar = await getCalendarClient(tokens)
  const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
  await calendar.events.delete({ calendarId, eventId })
}
