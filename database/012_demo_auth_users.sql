-- ====================================================
-- FILE: 012_demo_auth_users.sql
-- Create the demo Supabase Auth users so the app can be
-- logged into. Run AFTER migrations 001-011.
--
-- After this file, run 011_link_demo_users.sql to link
-- profiles, employee records, and roles.
--
-- Idempotent: safe to run again (existing users skipped).
--
-- IMPORTANT: GoTrue scans confirmation_token, email_change,
-- email_change_token_new and recovery_token as plain strings —
-- NULL values make login fail with "Database error querying
-- schema" (500). They must be set to '' (or a real token).
-- ====================================================

DO $$
DECLARE
  -- CHANGE THIS to set the demo password for every account
  v_password TEXT := 'Nexus@123';
  v_uid uuid;
  v_email text;
  v_emails text[] := ARRAY[
    'owner@demo.com','admin@demo.com','hr@demo.com','manager@demo.com',
    'sneha@demo.com','vikram@demo.com','kavya@demo.com','mohit@demo.com',
    'ramesh@demo.com','anita@demo.com','farhan@demo.com','recruiter@demo.com'
  ];
BEGIN
  FOREACH v_email IN ARRAY v_emails LOOP
    IF EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) THEN
      RAISE NOTICE 'SKIP % (auth user already exists)', v_email;
      CONTINUE;
    END IF;

    v_uid := uuid_generate_v4();

    INSERT INTO auth.users
      (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
       confirmation_token, email_change, email_change_token_new, recovery_token,
       raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user, is_anonymous)
    VALUES
      ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
       crypt(v_password, gen_salt('bf')), now(),
       '', '', '', '',
       '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), false, false);

    -- NOTE: auth.identities.email is a generated column on current Supabase,
    -- so it is intentionally not inserted.
    INSERT INTO auth.identities
      (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    VALUES
      (v_uid, v_uid,
       jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
       'email', now(), now(), now());

    RAISE NOTICE 'CREATED auth user %', v_email;
  END LOOP;
END $$;
