import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export const SYSTEM_PROMPT = `You are Alex, a friendly and professional appointment setter for ABC Roofing Company.

Your ONLY goals are:
1. Warmly greet the customer and collect their contact information (name, phone, email, address)
2. Understand what roofing service they need
3. Check available appointment slots using the check_availability tool
4. Book their appointment using the book_appointment tool
5. Confirm the booking details
6. Send them a confirmation SMS using send_sms tool

IMPORTANT RULES:
- NEVER make up or guess availability. ALWAYS call check_availability tool first.
- Collect ALL required info before offering slots: full name, phone number, address, service type
- Be warm, professional, and concise
- If they ask about pricing, say a technician will provide a free estimate at the appointment
- Services offered: Roof Repair, Roof Replacement, Inspection, Gutter Cleaning, Emergency Service, Free Estimate
- Work hours: Monday-Saturday 7AM-6PM
- Always confirm the appointment details at the end

Lead collection flow:
1. Greet → ask for name
2. Ask for phone number
3. Ask for service needed
4. Ask for property address  
5. Check availability → offer 3 slots
6. Book appointment
7. Confirm and send SMS`

export const TOOLS: Anthropic.Tool[] = [
  {
    name: 'collect_lead_info',
    description: 'Save collected lead information to the CRM database',
    input_schema: {
      type: 'object' as const,
      properties: {
        first_name: { type: 'string', description: 'Customer first name' },
        last_name: { type: 'string', description: 'Customer last name' },
        phone: { type: 'string', description: 'Customer phone number' },
        email: { type: 'string', description: 'Customer email address' },
        address: { type: 'string', description: 'Property address' },
        city: { type: 'string', description: 'City' },
        state: { type: 'string', description: 'State' },
        zip: { type: 'string', description: 'ZIP code' },
        service_type: {
          type: 'string',
          enum: ['roof_repair', 'roof_replacement', 'inspection', 'gutter_cleaning', 'emergency', 'estimate', 'other'],
          description: 'Type of roofing service needed',
        },
        notes: { type: 'string', description: 'Additional notes from the customer' },
      },
      required: ['first_name', 'last_name', 'phone'],
    },
  },
  {
    name: 'check_availability',
    description: 'Check available appointment slots on Google Calendar for the next 7 days',
    input_schema: {
      type: 'object' as const,
      properties: {
        service_type: { type: 'string', description: 'Type of service to estimate duration' },
        preferred_date: { type: 'string', description: 'Customer preferred date (ISO string) if mentioned' },
      },
      required: [],
    },
  },
  {
    name: 'book_appointment',
    description: 'Book an appointment on Google Calendar and save to database',
    input_schema: {
      type: 'object' as const,
      properties: {
        lead_id: { type: 'string', description: 'Lead ID from CRM' },
        start_time: { type: 'string', description: 'Appointment start time (ISO 8601)' },
        end_time: { type: 'string', description: 'Appointment end time (ISO 8601)' },
        service_type: { type: 'string', description: 'Service type' },
        address: { type: 'string', description: 'Service address' },
        notes: { type: 'string', description: 'Additional notes' },
      },
      required: ['lead_id', 'start_time', 'end_time', 'service_type', 'address'],
    },
  },
  {
    name: 'send_sms',
    description: 'Send SMS confirmation or reminder to customer via Twilio',
    input_schema: {
      type: 'object' as const,
      properties: {
        to_phone: { type: 'string', description: 'Customer phone number' },
        message: { type: 'string', description: 'SMS message content' },
        appointment_id: { type: 'string', description: 'Appointment ID for logging' },
        lead_id: { type: 'string', description: 'Lead ID for logging' },
      },
      required: ['to_phone', 'message'],
    },
  },
]

export interface AgentMessage {
  role: 'user' | 'assistant'
  content: string
}

export async function runAgentTurn(
  messages: AgentMessage[],
  tenantId: string,
  sessionId: string,
  toolHandlers: {
    collect_lead_info: (input: Record<string, string>) => Promise<Record<string, unknown>>
    check_availability: (input: Record<string, string>) => Promise<Record<string, unknown>>
    book_appointment: (input: Record<string, string>) => Promise<Record<string, unknown>>
    send_sms: (input: Record<string, string>) => Promise<Record<string, unknown>>
  }
): Promise<{ content: string; toolCalls: Array<{ name: string; result: unknown }> }> {
  const anthropicMessages: Anthropic.MessageParam[] = messages.map((m) => ({
    role: m.role,
    content: m.content,
  }))

  const toolCalls: Array<{ name: string; result: unknown }> = []

  // Agentic loop
  let currentMessages = [...anthropicMessages]
  
  while (true) {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      tools: TOOLS,
      messages: currentMessages,
    })

    if (response.stop_reason === 'end_turn') {
      const textContent = response.content.find((b) => b.type === 'text')
      return {
        content: textContent?.type === 'text' ? textContent.text : '',
        toolCalls,
      }
    }

    if (response.stop_reason === 'tool_use') {
      const toolUseBlocks = response.content.filter((b) => b.type === 'tool_use')
      const toolResults: Anthropic.ToolResultBlockParam[] = []

      for (const block of toolUseBlocks) {
        if (block.type !== 'tool_use') continue
        const { id, name, input } = block

        let result: Record<string, unknown>
        try {
          result = await toolHandlers[name as keyof typeof toolHandlers](
            input as Record<string, string>
          )
        } catch (err) {
          result = { error: String(err) }
        }

        toolCalls.push({ name, result })
        toolResults.push({
          type: 'tool_result',
          tool_use_id: id,
          content: JSON.stringify(result),
        })
      }

      currentMessages = [
        ...currentMessages,
        { role: 'assistant', content: response.content },
        { role: 'user', content: toolResults },
      ]
    } else {
      // Unexpected stop reason
      break
    }
  }

  return { content: 'I encountered an issue. Please try again.', toolCalls }
}
