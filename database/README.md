# Database Setup Guide

This guide explains how to set up the Supabase database for the HRMS/ATS/PMS/CRM/ERP platform.

## Prerequisites

- A Supabase account ([supabase.com](https://supabase.com))
- Supabase CLI installed (optional, for local development)
- `psql` or Supabase SQL Editor access

---

## Step 1: Create a Supabase Project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard)
2. Click **"New Project"**
3. Choose your organization
4. Enter a **Project Name** (e.g., "HRMS Platform")
5. Set a **Database Password** (save this securely)
6. Choose a **Region** close to your users
7. Select the **Free Plan** (or your preferred plan)
8. Click **"Create new project"**
9. Wait 1-2 minutes for the project to be ready

---

## Step 2: Run SQL Migrations

Open the Supabase Dashboard → **SQL Editor** and run the migration files **in order**:

### Option A: Using Supabase SQL Editor (Recommended)

1. Go to your project in Supabase Dashboard
2. Click **SQL Editor** in the left sidebar
3. Click **"New query"**
4. Copy and paste the contents of each file in order
5. Click **"Run"** for each file

**Run order:**
1. `001_extensions.sql`
2. `002_schema.sql`
3. `003_indexes.sql`
4. `004_functions.sql`
5. `005_triggers.sql`
6. `006_rls.sql`
7. `007_views.sql`
8. `008_seed.sql`
9. `009_ai_pgvector.sql`

### Option B: Using Supabase CLI

```bash
# Install Supabase CLI
npm install -g supabase

# Login
supabase login

# Link project
supabase link --project-ref <your-project-ref>

# Push migrations
supabase db push
```

### Option C: Using psql Directly

```bash
# Get connection string from Supabase Dashboard → Settings → Database
psql <your-connection-string> -f database/001_extensions.sql
psql <your-connection-string> -f database/002_schema.sql
psql <your-connection-string> -f database/003_indexes.sql
psql <your-connection-string> -f database/004_functions.sql
psql <your-connection-string> -f database/005_triggers.sql
psql <your-connection-string> -f database/006_rls.sql
psql <your-connection-string> -f database/007_views.sql
psql <your-connection-string> -f database/008_seed.sql
psql <your-connection-string> -f database/009_ai_pgvector.sql
```

---

## Step 3: Configure Supabase Storage

Create the following storage buckets in Supabase Dashboard → **Storage**:

### Required Buckets

| Bucket Name | Purpose | Public | File Size Limit | Allowed MIME Types |
|-------------|---------|--------|-----------------|-------------------|
| `documents` | Employee documents, candidate resumes, general documents | No | 10MB | application/pdf, image/*, .doc, .docx |
| `avatars` | User profile photos | Yes | 2MB | image/jpeg, image/png, image/webp |
| `knowledge` | AI knowledge base documents | No | 20MB | application/pdf, text/*, .doc, .docx, .txt |

### Storage Policies

After creating buckets, configure Row Level Security (RLS) for each:

```sql
-- Documents bucket: Users can upload their own documents
CREATE POLICY "Users upload own documents" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'documents'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Documents bucket: Users can view their own documents
CREATE POLICY "Users view own documents" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'documents'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Avatars bucket: Public read
CREATE POLICY "Public read avatars" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

-- Avatars bucket: Users upload own avatar
CREATE POLICY "Users upload own avatar" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
```

---

## Step 4: Configure Supabase Auth

### Enable Providers

In Supabase Dashboard → **Authentication** → **Providers**:

1. **Email** - Enable (default)
   - Enable "Confirm email" for production
   - Set "Confirm phone" as needed

2. **Phone** (Optional) - Enable for SMS OTP

3. **Google** (Optional) - Add OAuth credentials
   - Get client ID/secret from [Google Cloud Console](https://console.cloud.google.com)

4. **GitHub** (Optional) - Add OAuth credentials

### Auth Settings

In Supabase Dashboard → **Authentication** → **Settings**:

- **Site URL**: Your application URL (e.g., `http://localhost:3000`)
- **Redirect URLs**: Add your callback URLs
- **Enable email confirmations**: Yes (recommended for production)

---

## Step 5: Get Credentials

From Supabase Dashboard → **Settings** → **API**:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-id>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...
```

**Important:**
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are safe to use in frontend code
- `SUPABASE_SERVICE_ROLE_KEY` must ONLY be used server-side (API routes, edge functions)
- Never commit these to version control

---

## Step 6: Create First Organization

After setting up the database, create your first organization:

```sql
-- Insert organization (do this via the app or SQL)
INSERT INTO organizations (name, slug, domain, timezone, currency, financial_year_start)
VALUES ('Your Company Name', 'your-company', 'yourcompany.com', 'Asia/Kolkata', 'INR', '2025-04-01')
RETURNING id, name;
```

Save the returned `id` — you'll need it for role assignment.

---

## Step 7: Create First Admin User

1. In Supabase Dashboard → **Authentication** → **Users** → **Add user**
2. Enter email and password
3. Copy the returned user `id`

4. Then create the profile and assign the admin role:

```sql
-- Insert profile
INSERT INTO profiles (id, organization_id, email, first_name, last_name, is_active)
VALUES (
  '<user-uuid-from-auth>',
  '<org-uuid-from-step-6>',
  'admin@yourcompany.com',
  'Admin',
  'User',
  true
);

-- Get or create the admin role
-- First check if role exists:
SELECT id FROM roles WHERE organization_id = '<org-uuid>' AND slug = 'admin';

-- If not exists, create it:
INSERT INTO roles (organization_id, name, slug, description, is_system_role)
VALUES ('<org-uuid>', 'Admin', 'admin', 'Full administrative access', true)
RETURNING id;

-- Assign admin role to user:
INSERT INTO user_roles (user_id, role_id, organization_id)
VALUES ('<user-uuid>', '<role-uuid>', '<org-uuid>');
```

---

## Step 8: Set Up Application Environment

Create `.env` or `.env.local` in your project root:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://<project-id>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...

# Supabase Service Role (server-side only)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...

# Optional: AI Integration
AI_PROVIDER=anthropic
AI_API_KEY=sk-ant-...
AI_MODEL=claude-sonnet-4-20250514
AI_BASE_URL=https://api.anthropic.com

# Optional: Application
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Step 9: Verify Setup

Run these checks to verify everything is set up correctly:

```sql
-- Check tables exist
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' ORDER BY table_name;

-- Check extensions
SELECT extname FROM pg_extension;

-- Check RLS is enabled
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';

-- Test RLS policies (should return empty if not logged in)
SELECT * FROM employees;

-- Check permissions were seeded
SELECT * FROM permissions LIMIT 5;
```

---

## Step 10: Seed Demo Data

The application should include an onboarding flow that:
1. Creates leave types for the organization
2. Creates salary components
3. Sets up a default salary structure
4. Creates a demo employee record

You can use `010_demo_data.sql` as a template, but insert demo data through the application for security.

---

## Database Reset (Development Only)

To reset the database in development:

```sql
-- WARNING: This deletes ALL data
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO postgres;
GRANT ALL ON SCHEMA public TO public;

-- Then re-run all migrations in order (001-009)
```

Or use Supabase Dashboard → **Settings** → **Danger zone** → **Reset database**.

---

## Security Checklist

- [ ] RLS is enabled on all tables
- [ ] Service role key is NOT used in frontend code
- [ ] `.env` files are in `.gitignore`
- [ ] Email confirmation is enabled for production
- [ ] Storage buckets have RLS policies configured
- [ ] Passwords are hashed (Supabase Auth handles this)
- [ ] Audit logging is configured
- [ ] API keys are stored securely

---

## Troubleshooting

### "Extension does not exist" error
Run `001_extensions.sql` first. Extensions must be enabled before creating tables.

### RLS blocking all queries
Ensure the user is authenticated (`auth.uid()` returns a value) and has the correct role assigned.

### "permission denied for relation"
Check that RLS policies exist and the authenticated user has the correct role/permission.

### pgvector extension issues
pgvector may not be available on all Supabase plans. If unavailable, remove the `embedding vector` column from `knowledge_chunks` and skip `009_ai_pgvector.sql`.

---

## Support

- Supabase Docs: [supabase.com/docs](https://supabase.com/docs)
- PostgreSQL Docs: [postgresql.org/docs](https://www.postgresql.org/docs/)
- pgvector Docs: [pgvector.io](https://pgvector.io/)
