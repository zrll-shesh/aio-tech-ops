# AIO Tech Operations Hub

An operations web app for the AIO Tech team behind **AIO PestGuard**, a solar-powered UV pest trap with an AI camera. It brings meeting notes, scheduling, tasks, inventory, procurement, field units, and field reports into one shared workspace, with charts and written insights on top of the data.

Built for the Operations Division, open to other teams through read-only access.

## What is in it

### Workspace modules

| Module | What it does |
| --- | --- |
| Dashboard | Greeting, smart summary generated from live data, today's agenda, productivity chart, inventory status, upcoming tasks, recent activity, and field unit health |
| Analytics | Period report (30, 60, 90 days) with KPIs for completion, on-time rate, and unit uptime, a 13-week activity calendar, task flow, pest catch per unit, and recommended actions |
| Meeting Notes | Attendees, agenda, discussion, decisions, and follow ups. Follow ups become tasks automatically. Printable as PDF and shareable to WhatsApp |
| Scheduling | Monthly calendar with colored activity types, 30-day agenda, and `.ics` export for Google Calendar or a phone calendar |
| Tasks | Kanban board with drag and drop, filters by member and priority, overdue markers, and a WhatsApp reminder button |
| Inventory | Ready stock vs minimum level, low stock alerts, loans and returns, WhatsApp return reminders, a QR code label per item, and Excel export |
| Procurement | One request per item in the same format as the team budget sheet (RAB). Lead or treasurer approves or rejects with a note, the team records the actual price, store, and receipt photo, and received items go straight into inventory. CSV import and export in the RAB format, charts by stage, category, and priority, and planned vs actual spending |
| Trap Units | Interactive 3D map built on MapLibre GL: a 3D choropleth of the 38 regencies of East Java by pest catch or unit count, 3D terrain with hillshade, a satellite view, glowing unit pillars, pulsing online markers, and a 3D drone-style tour of every unit. Plus status, battery, service schedule, live signal, pest catch history, and a field photo gallery per unit |
| Field Reports | Visit form with an inspection checklist, insect count, dominant pest, and up to 4 compressed photos. Maintenance reports update the unit service date. Device data arrives as daily automatic reports |
| Partners and Fields | Farmers, farmer groups, agencies, campuses, investors, and vendors with direct WhatsApp, call, and email links |
| Team Members | Workload per member, on-time rate, and role management |
| Documents | File upload up to 10 MB (PDF, Word, Excel, PowerPoint, images) or links to Google Drive, Figma, and Notion |
| Activity Log | Who changed what and when, with daily activity charts |
| Settings | Profile, light and dark theme, language, notifications, app install, sample data, backup, and team password |

### Across the whole app

| Feature | Details |
| --- | --- |
| Intro animation | Logo stroke animation with fireflies and a circular reveal, shown once per session and replayable |
| Login by name | One shared team password. Members type their full name or nickname, matched regardless of case, spacing, small typos, or a longer version of the registered name |
| Two languages | Indonesian and English, switchable from the top bar, the login page, or Settings |
| Detailed charts | Interactive legends, rich tooltips with share and difference from average, reference lines, peak markers, and a table view on every chart. Colorblind-safe palette in light and dark mode |
| Written insights | Every major chart comes with a short paragraph explaining what the numbers mean |
| Quick create | A Create button on desktop and a center button on the mobile bottom bar to add any record from anywhere |
| Search | Ctrl K command palette across pages, tasks, meeting notes, items, units, partners, and procurement |
| Notifications | Daily browser digest plus alerts for overdue tasks, offline units, low stock, late loans, and pending purchase requests |
| Installable app | PWA with home screen icon, offline fallback page, and cached pages for weak signal in the field |
| Sample data | One button fills every module with sample data dated today, another removes only that sample data |
| Responsive | Checked at 360, 390, 768, 1024, 1280, and 1440 pixel widths in both languages |

### Fixed data

The Operation Division budget from Pertamuda 2026 is stored as permanent data in Procurement: 16 items worth Rp12.340.500. Ten items are approved (Rp9.645.000) and six items not approved by the founder are recorded as rejected (Rp2.695.500). This data is never removed by the sample data button. Source: `lib/fixed.ts`.

### Device data endpoint

`POST /api/pestguard` lets PestGuard units send readings directly. Each reading updates the unit battery and last seen time, and pest counts become one automatic report per unit per day. Authenticated with a bearer token, validated per field, accepts single readings or batches of up to 100.

```bash
curl -X POST https://your-app.vercel.app/api/pestguard \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"unit_code":"PG-001","battery":87,"pest_count":42,"dominant_pest":"Brown Planthopper"}'
```

| Field | Required | Notes |
| --- | --- | --- |
| `unit_code` | Yes | Unit code as shown in Trap Units |
| `battery` | No | Percent, 0 to 100 |
| `pest_count` | No | Cumulative count for the day. Resending the same value is safe |
| `dominant_pest` | No | Most detected pest |
| `status` | No | `aktif`, `maintenance`, or `offline` |
| `recorded_at` | No | ISO time of the reading |
| `notes` | No | Free text |

## How it is built

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Styling | Tailwind CSS 4 with a custom design system, Plus Jakarta Sans |
| Motion | Motion for page, modal, and intro animations, plus a count-up on stat cards |
| Charts and maps | Recharts 3, MapLibre GL 6 with OpenFreeMap vector tiles, Esri satellite imagery, and AWS Terrain Tiles for 3D elevation |
| Data | Supabase (Postgres, Auth, Storage, Realtime) |
| Hosting | Vercel |

Notable design decisions:

- **Two data modes.** Without Supabase credentials the app runs in Demo Mode with sample data in the browser. With credentials it syncs in real time across the team with optimistic updates.
- **Row level security.** Every table is readable and writable only by the registered team account. Anonymous and unknown accounts see nothing. Files live in a private storage bucket with signed URLs.
- **Translation layer.** The interface is written in Indonesian. English mode swaps visible text, dates, and number formats through a dictionary in `lib/i18n-en.ts` without touching data or logic. Content typed by the team stays as written.
- **Map data.** Regency boundaries come from geoBoundaries (BPS and OCHA, CC BY 3.0 IGO) and are bundled in `public/geo`. Base maps and elevation need no API key. If a base map cannot load, the map falls back to a plain background and still shows every layer of team data.
- **Activity trail.** Every create, update, and delete is logged with the member who did it.
- **Clean copy.** No en dashes, emoji, semicolons, or middle dots in any interface text.

## Project structure

```
app/
  (app)/              Pages after login, one folder per module
  api/pestguard/      Device data endpoint
  login/              Login page
  manifest.ts         Installable app settings
components/
  brand/              Logo and intro animation
  charts/             Chart components
  features/           Forms and feature components
  layout/             Sidebar, top bar, bottom bar, command palette
  ui/                 Buttons, cards, inputs, modals, file upload, language toggle
lib/
  store.ts            Data layer for Demo Mode and Supabase
  auth.tsx            Team login and roles
  names.ts            Name matching for login
  insights.ts         Alerts and chart helpers
  narrative.ts        Written insights
  seed.ts             Sample data
  fixed.ts            Fixed Operation budget data
  i18n.ts             Language switch and translation engine
  i18n-en.ts          English dictionary
supabase/schema.sql   Tables, security rules, storage bucket, realtime, and fixed data
public/sw.js          Service worker for offline pages and notifications
public/geo/           East Java regency boundaries for the 3D map
scripts/              Build helper that copies the MapLibre worker
assets/               Rice field photos and the PestGuard device photo
```

## Configuration

Set these in Vercel under Settings, Environment Variables, then redeploy.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key |
| `NEXT_PUBLIC_TEAM_EMAIL` | Optional, only if the team account email is not `tim@aiotech.id` |
| `TEAM_PASSWORD` | Optional, team password for Demo Mode |
| `PESTGUARD_INGEST_TOKEN` | Optional, token for the device data endpoint |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional, server only, used by the device data endpoint. Never prefix it with `NEXT_PUBLIC_` |

Database setup is a single file: run `supabase/schema.sql` in the Supabase SQL Editor, create the team account `tim@aiotech.id` with Auto Confirm, and turn off public sign ups. The first person to log in becomes admin.

To run locally: `npm install` then `npm run dev`.
