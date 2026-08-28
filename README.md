# Alyabad Scout Group — Leadership Portal

Enterprise-grade management portal for the Alyabad Scout Group: members, groupings
(Parwaaz / Patrols), duty attendance, ranks & badges, reports, digital ID cards with QR,
and a full activity log — with role-based access control for Super Admin and unit leaders
(including assistant leader roles) across Shaheen, Boy Scouts, and Rover Scouts.

Built per the BRD (`Alyabad_Scout_Portal_BRD.docx`) with the UI/UX replicated 1:1 from
the approved demo (`design-reference.html`) — same theme tokens, animations, dark mode,
and responsive/mobile behavior.

## Stack

| Layer | Choice |
|---|---|
| Frontend | React 18 + TypeScript + Vite (deploy to Vercel) |
| Backend | Supabase — Postgres, Auth (email/password with email confirmation), RLS-based RBAC |
| QR codes | Client-side (`qrcode`) — resolves to the member's profile deep link |
| PDF / Excel / CSV | Client-side (`jspdf`, `xlsx`) — no Render service needed |

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173.

### Demo mode (zero setup)

Without Supabase keys the portal runs **fully functional** against a seeded local dataset
(persisted in the browser). Sign in with password `scout123` as any of:

| Email | Role |
|---|---|
| `admin@alyabad.org` | Super Admin |
| `shaista@alyabad.org` | Shaheen Unit Leader |
| `ayesha@alyabad.org` | Scout Unit Leader |
| `imran@alyabad.org` | Rover Unit Leader |
| `kamran@alyabad.org` | Assistant Scout Unit Leader |

Creating an account simulates the pending-approval flow (FR-A2/A3).
Super Admin → Settings → *Reset demo data* restores the seed.

### Go live with Supabase

1. Create a project at supabase.com.
2. Run `supabase/migrations/0001_init.sql` in the SQL editor. This creates:
   - `profiles` with the auth-users trigger (pre-invited emails link automatically;
     unknown self-service sign-ups become **Pending** with no module access),
   - GR-ID counter + trigger (`GR-YYYY-NNNN`, org-wide per year, never reused),
   - all module tables, indexes, and the **RLS policies** implementing the BRD's
     RBAC matrix server-side (`my_role()` / `my_unit()` pattern),
   - the activity log.
3. Keep **Confirm email** enabled under Authentication → Providers → Email — the sign-up page
   relies on Supabase's email validation, and confirmed accounts then wait for Super Admin approval.
4. Create your own account (Authentication → Users or first sign-in), then promote it:
   ```sql
   update profiles set role = 'super_admin', status = 'active' where email = 'you@example.com';
   ```
5. Copy `.env.example` → `.env.local` and fill in `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY`. Restart `npm run dev` (or redeploy). The app detects the keys
   and switches from demo mode to Supabase automatically — same UI, real backend.

### Deploy (Vercel)

`npm run build` produces `dist/`. On Vercel: framework *Vite*, add the two `VITE_SUPABASE_*`
environment variables. Add your production URL to Supabase Auth → URL configuration.

## Role-permission matrix (v1.1)

| Capability | Super Admin | Admin | Unit / Assistant Leaders |
|---|---|---|---|
| View & operate all three units | ✔ | ✔ | own unit only |
| Members / groupings / attendance / ranks / badges / reports / cards / e-certificates / badge registration | ✔ | ✔ | own unit only |
| Archive & restore records | ✔ | ✔ | own unit only |
| Permanent delete | ✔ | ✖ | ✖ |
| User Access & Settings, approvals, invitations | ✔ | ✖ | ✖ |
| Reset operational data (danger zone) | primary Super Admin only | ✖ | ✖ |

Assistant leaders have **identical** permissions to their matching primary leader.
Enforced in `src/lib/constants.ts` (`can()`), in every page, and server-side by the RLS
policies in `supabase/migrations/0002_enhancements.sql`. Run `npm test` for the RBAC,
age-calculation, transfer-path, archive, and duty-logic verification suite.

**Going live with v1.1:** run `supabase/migrations/0002_enhancements.sql` in the Supabase
SQL editor (after 0001). It is additive — adds the Admin role, archive columns, member
email, officer documents, grouping/transfer history, certificates, custom duty types,
updated RLS, and the protected `reset_operational_data()` RPC (primary Super Admin +
typed confirmation, verified server-side).

## Feature map (BRD traceability)

- **Auth (FR-A1–A6)** — email/password sign-in, self-service sign-up with Supabase email
  confirmation, pending-account gating with Super Admin approval, forgot password.
- **Members (FR-M1–M5)** — auto GR IDs; full registration: name, father's name, CNIC/B-Form
  number, **date of birth (calendar)**, gender, blood group, phones, address, school,
  **member-since date (calendar)**, photo upload, **CNIC/B-Form file upload (PDF/PNG/JPEG)**;
  instant search/filter/sort; unit-scoped editing; delete = Super Admin only.
- **Groupings (FR-G1–G3)** — Parwaaz vs Patrol labeling, leader assignment, move members.
- **Ranks & badges (FR-R1–R3)** — per-unit hardcoded rank ladders and badge catalogs
  (edit them in `src/lib/constants.ts`), custom badges addable in-app, **multiple badges
  awarded in one update via add-another-row dropdowns**, full history timeline.
- **Duties & attendance (FR-D1–D3)** — all 9 duty types; Present/Late/Leave/Absent;
  draft/submit; automatic individual/unit/monthly percentages.
- **Dashboard & reports (FR-DR1–DR3)** — live KPIs, per-unit cards, trend chart; six report
  types exported as CSV / Excel / PDF, scoped to the signed-in role.
- **QR & digital cards (FR-Q1/Q2)** — per-member QR deep link; printable card PDF with
  photo, name, GR ID, unit, grouping, QR.
- **Activity log (FR-L1/L2)** — every create/edit/delete/attendance/rank/badge/user action
  with actor + timestamp; unit-scoped for leaders; exportable.
- **Users** — leader registration with full personal details; roles include **assistant**
  variants for all three units; Super Admin approval of pending Google accounts.
