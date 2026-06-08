# ABC Roofing — AI Appointment SaaS

A production-ready, multi-tenant AI appointment-setting platform built for roofing companies.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 (App Router) + TypeScript |
| Styling | Tailwind CSS |
| Backend/DB | Supabase (PostgreSQL + Auth + RLS) |
| AI Agent | Anthropic Claude (claude-sonnet-4) |
| Calendar | Google Calendar API (OAuth2) |
| SMS | Twilio |
| Auth | Supabase Auth |

## Features

- **AI Chat Agent** — Conversational appointment setter powered by Claude, uses real tools
- **Lead Dashboard** — CRM with search, filters, status tracking, pagination
- **Weekly Calendar** — Visual appointment calendar with real-time data
- **Google Calendar** — OAuth2 integration, availability checking, event creation
- **Twilio SMS** — Automated confirmation & reminder texts
- **Multi-tenant** — Each company gets isolated data via Supabase RLS
- **Authentication** — Email/password auth with role-based access (owner/admin/agent)

## Folder Structure

```
abc-roofing-saas/
├── app/
│   ├── api/
│   │   ├── chat/route.ts          # Main AI agent endpoint
│   │   ├── leads/route.ts         # Lead CRUD API
│   │   ├── appointments/route.ts  # Appointment CRUD API
│   │   ├── stats/route.ts         # Dashboard analytics
│   │   ├── tenants/current/       # Current tenant info
│   │   └── auth/google/callback/  # Google OAuth callback
│   ├── auth/login/page.tsx        # Login/signup page
│   └── dashboard/
│       ├── layout.tsx             # Sidebar navigation
│       ├── page.tsx               # Overview with stats
│       ├── leads/page.tsx         # Lead management table
│       ├── calendar/page.tsx      # Weekly calendar view
│       ├── chat/page.tsx          # AI chat interface
│       └── settings/page.tsx      # Config & integrations
├── lib/
│   ├── anthropic/agent.ts         # AI agent + tool definitions
│   ├── google/calendar.ts         # Google Calendar integration
│   ├── twilio/sms.ts              # SMS service
│   └── supabase/client.ts         # Supabase clients
├── types/index.ts                 # TypeScript types
├── supabase/schema.sql            # Full DB schema with RLS
└── .env.example                   # Environment variables template
```

## Quick Start

### 1. Clone & Install
```bash
git clone <repo-url>
cd abc-roofing-saas
npm install
cp .env.example .env.local
```

### 2. Set Up Supabase
1. Create a project at [supabase.com](https://supabase.com)
2. Run `supabase/schema.sql` in the SQL editor
3. Copy your project URL and anon key to `.env.local`

### 3. Get API Keys

**Anthropic:**
- Visit [console.anthropic.com](https://console.anthropic.com)
- Create an API key → `ANTHROPIC_API_KEY`

**Google Calendar:**
- Go to [Google Cloud Console](https://console.cloud.google.com)
- Enable the Google Calendar API
- Create OAuth2 credentials (Web application)
- Add `http://localhost:3000/api/auth/google/callback` as redirect URI
- Copy Client ID and Secret → `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

**Twilio:**
- Sign up at [twilio.com](https://twilio.com)
- Get a phone number
- Copy Account SID, Auth Token, Phone Number

### 4. Run Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) → sign up → go to Settings to connect Google Calendar.

## Multi-Tenant Architecture

Each tenant (roofing company) gets:
- Isolated data via PostgreSQL Row Level Security
- Their own Google Calendar connection
- Their own Twilio number (configurable)
- Separate lead and appointment data

New tenants are created automatically on signup.

## AI Agent Flow

The Claude agent follows a strict conversation flow:

```
1. Greet customer
2. Collect: name → phone → service type → address
3. Call check_availability tool (real Google Calendar data)
4. Present 3-5 open slots
5. Customer picks → call book_appointment tool
6. Google Calendar event created automatically
7. Lead saved to Supabase CRM
8. Call send_sms tool → Twilio confirmation text sent
```

The agent NEVER fabricates availability — it always calls the tool.

## Deployment

### Vercel (Recommended)
```bash
npm i -g vercel
vercel --prod
```

Add all environment variables in the Vercel dashboard.

### Environment Variables Required
```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
ANTHROPIC_API_KEY
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
GOOGLE_REDIRECT_URI
TWILIO_ACCOUNT_SID
TWILIO_AUTH_TOKEN
TWILIO_PHONE_NUMBER
NEXT_PUBLIC_APP_URL
```

## License

MIT
