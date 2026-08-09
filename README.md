# NexusHRMS — All-in-One Business Platform

A single, integrated web application combining **HRMS, ATS, PMS, CMS, Payroll, CRM,
ERP and Field Sales** on one PostgreSQL database with one permission model.

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+) — no framework
- **Backend / database:** Supabase (PostgreSQL + Auth + Storage + Realtime)
- **Security:** Supabase Row Level Security (RLS) on every table, role-based access,
  audit logging, no secrets in the frontend

> The entire database layer (schema, indexes, functions, triggers, RLS, views,
> seed + demo data) lives in `/database` as runnable SQL. Read
> **[`database/README.md`](database/README.md)** first — it explains how to create
> the Supabase project, run the migrations, and configure auth/storage.

---

## Quick start

1. Create a Supabase project and run the SQL files in `/database` in order
   (see `database/README.md`).
2. Copy your project URL + anon key into **`js/config.js`**:
   ```js
   window.SUPABASE_URL = 'https://<project-ref>.supabase.co';
   window.SUPABASE_ANON_KEY = '<your-anon-key>';
   ```
   Never put the service-role key in frontend code.
3. Serve the folder with any static server (e.g. `python3 -m http.server 8080`
   or `npx serve`) and open `index.html`.
4. Sign in with a seeded user from `database/010_demo_data.sql`
   (demo owner / admin / employee accounts are listed there).

Each role lands on its own dashboard after login (owner, admin, HR, manager,
employee, sales manager, recruiter, payroll manager, …). Dashboard routing is
permission-driven via `js/dashboard/index.js`.

---

## Page map

| Area | Pages |
|---|---|
| Auth | `index.html` (login / signup / forgot), `reset-password.html` |
| Dashboard | `pages/dashboard/index.html` — role-based (owner, admin, HR, manager, employee, sales, recruiter, payroll, CRM) |
| HRMS | `pages/hrms/employees.html`, `attendance.html`, `leave.html`, `tasks.html` |
| Payroll | `pages/payroll/index.html` (runs + payslips), `compliance.html` (tax/PF/ESI/PT config), `salary-structures.html` |
| ATS | `pages/ats/dashboard.html` (pipeline), `candidates.html` (kanban), `jobs.html`, `interviews.html` |
| PMS | `pages/pms/index.html` (goals, cycles, appraisals) |
| CRM | `pages/crm/dashboard.html`, `leads.html` (pipeline), `customers.html`, `deals.html`, `cold-calls.html` |
| Field Sales | `pages/field-sales/dashboard.html` (check-in/out with location, visits, team view) |
| ERP | `pages/erp/dashboard.html` (products, inventory, vendors, orders, invoices, payments, expenses) |
| Reports | `pages/reports/index.html` (HR, payroll, recruitment, CRM, field sales) |
| AI Assistant | `pages/ai/index.html` — permission-aware business analyst |
| Settings | `pages/settings/index.html` (organization, roles & permissions, users, CSV import/export) |

Global header (every page): notifications center, global search across authorized
records, and profile/logout menu. Search and dashboards respect RLS — a user only
ever sees data their role can read.

---

## Key conventions

- **One source of truth.** Employees, customers, leads, tasks etc. exist once in
  the database and are linked by foreign keys across modules (e.g. candidate →
  employee on joining, lead → customer on conversion, field visit → customer).
- **All queries go through `js/api/index.js`** (`API.query/insert/update/remove/rpc`).
- **All dashboards and cards read live database numbers** — nothing is hard-coded.
- **Payroll compliance is configurable** (`tax_rules`, `pf_rules`, `esi_rules`,
  `professional_tax_rules`, `salary_components`). Rates are never hard-coded;
  the compliance page warns that every value must be verified against current
  Indian law before production use.
- **AI safety:** the assistant answers only through `safe_ai_query` / tool-style
  functions (`database/009_ai_pgvector.sql`) with permission checks and audit
  logging; API keys live in server-side env vars only.

See `database/README.md` for migrations, RLS, storage buckets, auth config,
seed/demo data and safe reset procedures.
