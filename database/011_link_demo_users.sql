-- ====================================================
-- FILE: 011_link_demo_users.sql
-- Link demo auth users to profiles, employee records,
-- and roles — run AFTER creating the users in
-- Supabase Dashboard → Authentication → Users
-- (use the exact emails below, e.g. owner@demo.com).
--
-- Idempotent: safe to run again after adding more users.
-- The SQL editor runs as postgres, so RLS does not apply.
-- ====================================================

DO $$
DECLARE
  v_org_id UUID := '00000000-0000-0000-0000-000000000001';
  u RECORD;
  v_uid UUID;
  v_role_id UUID;
BEGIN
  CREATE TEMP TABLE demo_users (email TEXT, role_slug TEXT) ON COMMIT DROP;
  INSERT INTO demo_users (email, role_slug) VALUES
    ('owner@demo.com',     'owner'),
    -- Owner is also an admin so the Owner dashboard sees the whole org
    -- (the org-wide RLS policies check admin/hr/manager, never owner)
    ('owner@demo.com',     'admin'),
    ('admin@demo.com',     'admin'),
    ('hr@demo.com',        'hr'),
    ('manager@demo.com',   'manager'),
    ('sneha@demo.com',     'employee'),
    ('vikram@demo.com',    'employee'),
    ('kavya@demo.com',     'sales_manager'),
    ('mohit@demo.com',     'employee'),
    ('ramesh@demo.com',    'field_employee'),
    ('anita@demo.com',     'field_employee'),
    ('farhan@demo.com',    'payroll_manager'),
    ('recruiter@demo.com', 'recruiter');

  FOR u IN SELECT * FROM demo_users LOOP
    SELECT id INTO v_uid FROM auth.users WHERE email = u.email;
    IF v_uid IS NULL THEN
      RAISE NOTICE 'SKIP %: no auth user yet — create it in Authentication → Users first', u.email;
      CONTINUE;
    END IF;

    -- 1. Profile (auto-created by trigger on signup; backfill if created via dashboard)
    INSERT INTO profiles (id, organization_id, email)
    VALUES (v_uid, v_org_id, u.email)
    ON CONFLICT (id) DO UPDATE SET organization_id = EXCLUDED.organization_id;

    -- 2. Link the employee record so My Dashboard / attendance / payroll work
    UPDATE employees SET user_id = v_uid
    WHERE email = u.email AND user_id IS NULL;

    -- 3. Assign the role
    SELECT id INTO v_role_id FROM roles WHERE organization_id = v_org_id AND slug = u.role_slug;
    IF v_role_id IS NOT NULL THEN
      INSERT INTO user_roles (user_id, role_id, organization_id, is_active)
      VALUES (v_uid, v_role_id, v_org_id, true)
      ON CONFLICT (user_id, role_id, organization_id) DO NOTHING;
    END IF;

    RAISE NOTICE 'LINKED % -> %', u.email, u.role_slug;
  END LOOP;
END $$;
