import twilio from 'twilio'
import { format, parseISO } from 'date-fns'

const accountSid = process.env.TWILIO_ACCOUNT_SID!
const authToken = process.env.TWILIO_AUTH_TOKEN!
const fromPhone = process.env.TWILIO_PHONE_NUMBER!

export function getTwilioClient() {
  return twilio(accountSid, authToken)
}

export async function sendSMS(to: string, message: string): Promise<{ sid: string; status: string }> {
  const client = getTwilioClient()
  const result = await client.messages.create({
    body: message,
    from: fromPhone,
    to,
  })
  return { sid: result.sid, status: result.status }
}

export function formatConfirmationSMS({
  customerName,
  startTime,
  address,
  serviceType,
  companyName = 'ABC Roofing',
  companyPhone = '(555) 000-0000',
}: {
  customerName: string
  startTime: string
  address: string
  serviceType: string
  companyName?: string
  companyPhone?: string
}): string {
  const date = format(parseISO(startTime), "EEEE, MMMM d 'at' h:mm a")
  const service = serviceType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

  return `Hi ${customerName}! ✅ Your ${service} appointment with ${companyName} is confirmed for ${date} at ${address}. Questions? Call us at ${companyPhone}. Reply CANCEL to cancel.`
}

export function formatReminderSMS({
  customerName,
  startTime,
  address,
  companyName = 'ABC Roofing',
  companyPhone = '(555) 000-0000',
}: {
  customerName: string
  startTime: string
  address: string
  companyName?: string
  companyPhone?: string
}): string {
  const date = format(parseISO(startTime), "EEEE, MMMM d 'at' h:mm a")
  return `Reminder: ${companyName} appointment tomorrow — ${date} at ${address}. Call ${companyPhone} if you need to reschedule.`
}
