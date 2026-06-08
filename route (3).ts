-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ─── TENANTS (multi-tenant orgs) ───────────────────────────────────────────
create table tenants (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text unique not null,
  logo_url text,
  primary_color text default '#DC2626',
  phone text,
  email text,
  address text,
  google_calendar_token jsonb,
  twilio_phone text,
  settings jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ─── PROFILES (users linked to tenants) ────────────────────────────────────
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  tenant_id uuid references tenants(id) on delete cascade,
  full_name text,
  email text,
  role text default 'agent' check (role in ('owner', 'admin', 'agent')),
  avatar_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ─── LEADS ─────────────────────────────────────────────────────────────────
create table leads (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references tenants(id) on delete cascade not null,
  first_name text not null,
  last_name text not null,
  email text,
  phone text not null,
  address text,
  city text,
  state text,
  zip text,
  service_type text check (service_type in (
    'roof_repair', 'roof_replacement', 'inspection',
    'gutter_cleaning', 'emergency', 'estimate', 'other'
  )),
  source text default 'chat' check (source in ('chat', 'phone', 'web', 'referral', 'sms')),
  status text default 'new' check (status in ('new', 'contacted', 'scheduled', 'completed', 'lost')),
  notes text,
  metadata jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ─── APPOINTMENTS ──────────────────────────────────────────────────────────
create table appointments (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references tenants(id) on delete cascade not null,
  lead_id uuid references leads(id) on delete cascade not null,
  assigned_to uuid references profiles(id),
  google_event_id text,
  title text not null,
  description text,
  start_time timestamptz not null,
  end_time timestamptz not null,
  status text default 'scheduled' check (status in (
    'scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'
  )),
  service_type text,
  address text,
  notes text,
  sms_sent boolean default false,
  reminder_sent boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ─── CHAT SESSIONS ─────────────────────────────────────────────────────────
create table chat_sessions (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references tenants(id) on delete cascade not null,
  lead_id uuid references leads(id),
  session_token text unique default encode(gen_random_bytes(32), 'hex'),
  messages jsonb default '[]',
  status text default 'active' check (status in ('active', 'completed', 'abandoned')),
  metadata jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ─── SMS LOG ───────────────────────────────────────────────────────────────
create table sms_log (
  id uuid primary key default uuid_generate_v4(),
  tenant_id uuid references tenants(id) on delete cascade not null,
  lead_id uuid references leads(id),
  appointment_id uuid references appointments(id),
  to_phone text not null,
  from_phone text not null,
  message text not null,
  twilio_sid text,
  status text default 'pending' check (status in ('pending', 'sent', 'delivered', 'failed')),
  direction text default 'outbound' check (direction in ('inbound', 'outbound')),
  created_at timestamptz default now()
);

-- ─── ROW LEVEL SECURITY ────────────────────────────────────────────────────
alter table tenants enable row level security;
alter table profiles enable row level security;
alter table leads enable row level security;
alter table appointments enable row level security;
alter table chat_sessions enable row level security;
alter table sms_log enable row level security;

-- Profiles: users see their own
create policy "profiles_own" on profiles
  for all using (id = auth.uid());

-- Tenants: users see their own tenant
create policy "tenants_own" on tenants
  for all using (
    id in (select tenant_id from profiles where id = auth.uid())
  );

-- Leads: scoped to tenant
create policy "leads_tenant" on leads
  for all using (
    tenant_id in (select tenant_id from profiles where id = auth.uid())
  );

-- Appointments: scoped to tenant
create policy "appointments_tenant" on appointments
  for all using (
    tenant_id in (select tenant_id from profiles where id = auth.uid())
  );

-- Chat sessions: scoped to tenant
create policy "chat_sessions_tenant" on chat_sessions
  for all using (
    tenant_id in (select tenant_id from profiles where id = auth.uid())
  );

-- SMS log: scoped to tenant
create policy "sms_log_tenant" on sms_log
  for all using (
    tenant_id in (select tenant_id from profiles where id = auth.uid())
  );

-- Service role bypass for API routes
create policy "service_role_bypass_leads" on leads
  for all using (auth.role() = 'service_role');

create policy "service_role_bypass_appointments" on appointments
  for all using (auth.role() = 'service_role');

create policy "service_role_bypass_chats" on chat_sessions
  for all using (auth.role() = 'service_role');

create policy "service_role_bypass_sms" on sms_log
  for all using (auth.role() = 'service_role');

-- ─── FUNCTIONS & TRIGGERS ──────────────────────────────────────────────────
create or replace function handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger leads_updated_at before update on leads
  for each row execute function handle_updated_at();

create trigger appointments_updated_at before update on appointments
  for each row execute function handle_updated_at();

create trigger profiles_updated_at before update on profiles
  for each row execute function handle_updated_at();

-- ─── INDEXES ───────────────────────────────────────────────────────────────
create index idx_leads_tenant on leads(tenant_id);
create index idx_leads_status on leads(status);
create index idx_leads_created on leads(created_at desc);
create index idx_appointments_tenant on appointments(tenant_id);
create index idx_appointments_lead on appointments(lead_id);
create index idx_appointments_start on appointments(start_time);
create index idx_chat_sessions_tenant on chat_sessions(tenant_id);
create index idx_chat_sessions_token on chat_sessions(session_token);
