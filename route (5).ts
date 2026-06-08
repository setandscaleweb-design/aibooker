export type UserRole = 'owner' | 'admin' | 'agent'
export type LeadStatus = 'new' | 'contacted' | 'scheduled' | 'completed' | 'lost'
export type LeadSource = 'chat' | 'phone' | 'web' | 'referral' | 'sms'
export type ServiceType =
  | 'roof_repair'
  | 'roof_replacement'
  | 'inspection'
  | 'gutter_cleaning'
  | 'emergency'
  | 'estimate'
  | 'other'
export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'

export interface Tenant {
  id: string
  name: string
  slug: string
  logo_url?: string
  primary_color: string
  phone?: string
  email?: string
  address?: string
  google_calendar_token?: Record<string, unknown>
  twilio_phone?: string
  settings: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface Profile {
  id: string
  tenant_id: string
  full_name?: string
  email?: string
  role: UserRole
  avatar_url?: string
  created_at: string
  updated_at: string
}

export interface Lead {
  id: string
  tenant_id: string
  first_name: string
  last_name: string
  email?: string
  phone: string
  address?: string
  city?: string
  state?: string
  zip?: string
  service_type?: ServiceType
  source: LeadSource
  status: LeadStatus
  notes?: string
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface Appointment {
  id: string
  tenant_id: string
  lead_id: string
  assigned_to?: string
  google_event_id?: string
  title: string
  description?: string
  start_time: string
  end_time: string
  status: AppointmentStatus
  service_type?: ServiceType
  address?: string
  notes?: string
  sms_sent: boolean
  reminder_sent: boolean
  created_at: string
  updated_at: string
  lead?: Lead
}

export interface ChatSession {
  id: string
  tenant_id: string
  lead_id?: string
  session_token: string
  messages: ChatMessage[]
  status: 'active' | 'completed' | 'abandoned'
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
}

export interface TimeSlot {
  start: string
  end: string
  available: boolean
  label: string
}

export interface LeadFormData {
  first_name: string
  last_name: string
  email?: string
  phone: string
  address?: string
  city?: string
  state?: string
  zip?: string
  service_type?: ServiceType
  notes?: string
}

export interface DashboardStats {
  total_leads: number
  new_leads: number
  scheduled_today: number
  completed_this_week: number
  conversion_rate: number
}

export interface ApiResponse<T = unknown> {
  data?: T
  error?: string
  message?: string
}
