-- ==============================================================================
-- SUNSHINE CLASSES ERP - RECONCILED AUTH, AUDIT LOGS & HARDENED RLS MIGRATION
-- Migration: 20261226_reconcile_auth_audit_and_rls.sql
--
-- Purpose:
--   1. Remove overly permissive anon_all / authenticated_all policies from legacy
--      repair scripts and enforce least-privilege RLS on auth & audit tables.
--   2. Reconcile public.users schema (drop legacy plaintext password column, add
--      password_hash, is_locked, email_verified, force_password_change, lockout
--      and parent fields, and align role values CO_FOUNDER / COUNSELLOR).
--   3. Reconcile public.audit_logs schema (TEXT IDs, nullable user_id/performed_by,
--      status, ip_address, device_info, timestamp) and make it append-only with
--      inserts restricted to service_role or matching auth.uid().
--   4. Fix public.get_auth_role() so it reads public.users.role directly instead
--      of Supabase Auth's top-level JWT claim ("role": "authenticated").
--   5. Replace handle_new_user() so client-supplied raw_user_meta_data->>'role'
--      can NEVER escalate privileges above STUDENT.
--
-- Safe to run repeatedly (idempotent). Run in Supabase Dashboard -> SQL Editor.
-- ==============================================================================

-- Note: ALTER TYPE ... ADD VALUE must run outside a transaction block in older
-- PostgreSQL versions, so keep enum additions before BEGIN.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'user_role' AND e.enumlabel = 'CO_FOUNDER'
    ) THEN
      ALTER TYPE public.user_role ADD VALUE 'CO_FOUNDER';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'user_role' AND e.enumlabel = 'COUNSELLOR'
    ) THEN
      ALTER TYPE public.user_role ADD VALUE 'COUNSELLOR';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'user_role' AND e.enumlabel = 'ACCOUNTANT'
    ) THEN
      ALTER TYPE public.user_role ADD VALUE 'ACCOUNTANT';
    END IF;
  END IF;
END $$;

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. Remove overly permissive legacy policies across all public tables
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND policyname IN ('anon_all', 'anon_read', 'authenticated_all', 'service_role_all')
  ) LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I;', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 2. Reconcile public.users table (no legacy plaintext password column)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  username TEXT,
  name TEXT,
  email TEXT,
  role TEXT NOT NULL DEFAULT 'STUDENT',
  phone TEXT,
  parent_name TEXT,
  parent_mobile TEXT,
  password_hash TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  force_password_change BOOLEAN NOT NULL DEFAULT FALSE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Drop legacy plaintext password column if present
ALTER TABLE public.users DROP COLUMN IF EXISTS password;

-- Add any missing columns on pre-existing installations
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS parent_name TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS parent_mobile TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'ACTIVE';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT TRUE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT FALSE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS force_password_change BOOLEAN DEFAULT FALSE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT FALSE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Ensure non-negative lockout counter constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_users_failed_login_attempts_non_negative'
      AND conrelid = 'public.users'::regclass
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT chk_users_failed_login_attempts_non_negative
      CHECK (failed_login_attempts >= 0);
  END IF;
END $$;

-- Helpful case-insensitive lookup indexes (unique enforced where existing rows permit)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.users WHERE email IS NOT NULL
    GROUP BY LOWER(email) HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower_unique
      ON public.users (LOWER(email)) WHERE email IS NOT NULL;
  ELSE
    RAISE NOTICE 'Duplicate emails exist in public.users; skipping unique index until resolved.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.users WHERE username IS NOT NULL
    GROUP BY LOWER(username) HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower_unique
      ON public.users (LOWER(username)) WHERE username IS NOT NULL;
  ELSE
    RAISE NOTICE 'Duplicate usernames exist in public.users; skipping unique index until resolved.';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_role ON public.users (role);

-- Revoke direct anonymous access on public.users
REVOKE ALL ON TABLE public.users FROM anon;

-- ------------------------------------------------------------------------------
-- 3. Reconcile public.audit_logs table (TEXT IDs + status + nullable user_id/performed_by)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  username TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  performed_by TEXT DEFAULT 'SYSTEM',
  status TEXT NOT NULL DEFAULT 'SUCCESS',
  ip_address TEXT,
  device_info TEXT,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- If created earlier with UUID columns / FK from schema.sql, convert safely to TEXT
DO $$
DECLARE
  v_id_type TEXT;
  v_uid_type TEXT;
  fk RECORD;
BEGIN
  SELECT data_type INTO v_id_type
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'id';

  IF v_id_type = 'uuid' THEN
    ALTER TABLE public.audit_logs ALTER COLUMN id DROP DEFAULT;
    ALTER TABLE public.audit_logs ALTER COLUMN id TYPE TEXT USING id::text;
  END IF;

  SELECT data_type INTO v_uid_type
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'user_id';

  IF v_uid_type = 'uuid' THEN
    FOR fk IN (
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = 'public.audit_logs'::regclass
        AND contype = 'f'
    ) LOOP
      EXECUTE format('ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS %I;', fk.conname);
    END LOOP;
    ALTER TABLE public.audit_logs ALTER COLUMN user_id TYPE TEXT USING user_id::text;
  END IF;
END $$;

ALTER TABLE public.audit_logs ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.audit_logs ALTER COLUMN performed_by DROP NOT NULL;
ALTER TABLE public.audit_logs ALTER COLUMN performed_by SET DEFAULT 'SYSTEM';
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'SUCCESS';
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS ip_address TEXT;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS device_info TEXT;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS timestamp TIMESTAMPTZ DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_audit_logs_status'
      AND conrelid = 'public.audit_logs'::regclass
  ) THEN
    ALTER TABLE public.audit_logs
      ADD CONSTRAINT chk_audit_logs_status
      CHECK (status IN ('SUCCESS', 'FAILURE', 'INFO'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON public.audit_logs (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_status ON public.audit_logs (status);

REVOKE ALL ON TABLE public.audit_logs FROM anon;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.audit_logs FROM authenticated;

-- ------------------------------------------------------------------------------
-- 4. Fix role resolution helper functions (read public.users.role directly)
-- ------------------------------------------------------------------------------
-- Preserve existing return type (schema.sql uses VARCHAR, newer migrations use TEXT)
-- so dependent RLS policies stay intact without needing DROP FUNCTION ... CASCADE.
DO $$
DECLARE
  v_ret_type TEXT;
BEGIN
  SELECT pg_get_function_result(p.oid)
  INTO v_ret_type
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'get_auth_role'
    AND p.pronargs = 0
  LIMIT 1;

  IF v_ret_type IS NULL OR TRIM(v_ret_type) = '' THEN
    v_ret_type := 'text';
  END IF;

  IF v_ret_type ILIKE '%user_role%' THEN
    EXECUTE format($fn$
      CREATE OR REPLACE FUNCTION public.get_auth_role()
      RETURNS %s AS $body$
      DECLARE
        v_role TEXT;
      BEGIN
        IF auth.uid() IS NULL THEN
          RETURN NULL;
        END IF;

        -- SECURITY: Always resolve the application role from public.users.
        -- Do NOT read request.jwt.claims->>'role' because Supabase sets that to 'authenticated'.
        SELECT REPLACE(UPPER(TRIM(role::text)), '-', '_')
        INTO v_role
        FROM public.users
        WHERE id::text = auth.uid()::text
        LIMIT 1;

        RETURN COALESCE(v_role, 'STUDENT')::%s;
      END;
      $body$ LANGUAGE plpgsql SECURITY DEFINER STABLE
      SET search_path = public, pg_temp;
    $fn$, v_ret_type, v_ret_type);
  ELSE
    EXECUTE format($fn$
      CREATE OR REPLACE FUNCTION public.get_auth_role()
      RETURNS %s AS $body$
      DECLARE
        v_role TEXT;
      BEGIN
        IF auth.uid() IS NULL THEN
          RETURN 'ANONYMOUS'::%s;
        END IF;

        -- SECURITY: Always resolve the application role from public.users.
        -- Do NOT read request.jwt.claims->>'role' because Supabase sets that to 'authenticated'.
        SELECT REPLACE(UPPER(TRIM(role::text)), '-', '_')
        INTO v_role
        FROM public.users
        WHERE id::text = auth.uid()::text
        LIMIT 1;

        RETURN COALESCE(v_role, 'STUDENT')::%s;
      END;
      $body$ LANGUAGE plpgsql SECURITY DEFINER STABLE
      SET search_path = public, pg_temp;
    $fn$, v_ret_type, v_ret_type, v_ret_type);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN public.get_auth_role() IN ('SUPER_ADMIN', 'FOUNDER', 'CO_FOUNDER', 'ADMIN');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.is_admin_or_receptionist()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN public.get_auth_role() IN (
    'SUPER_ADMIN', 'FOUNDER', 'CO_FOUNDER', 'ADMIN',
    'RECEPTIONIST', 'RECEPTION', 'ACCOUNTANT', 'COUNSELLOR'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = public, pg_temp;

-- ------------------------------------------------------------------------------
-- 5. Hardened handle_new_user() trigger (never trusts metadata role)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_base_username TEXT;
  v_username TEXT;
  v_name TEXT;
  v_phone TEXT;
  v_suffix INT := 0;
  v_collision_count INT := 0;
  v_is_enum BOOLEAN;
BEGIN
  BEGIN
    v_base_username := LOWER(REGEXP_REPLACE(
      COALESCE(new.raw_user_meta_data->>'username', split_part(COALESCE(new.email, ''), '@', 1)),
      '[^a-zA-Z0-9_]', '', 'g'
    ));
    IF v_base_username IS NULL OR LENGTH(v_base_username) = 0 THEN
      v_base_username := 'user_' || SUBSTRING(new.id::text, 1, 8);
    END IF;
    v_username := v_base_username;

    LOOP
      SELECT COUNT(*) INTO v_collision_count
      FROM public.users
      WHERE LOWER(username) = LOWER(v_username) AND id::text <> new.id::text;
      EXIT WHEN v_collision_count = 0;

      v_suffix := v_suffix + 1;
      v_username := SUBSTRING(v_base_username, 1, 85) || '_' || v_suffix::text;
      IF v_suffix > 100 THEN
        v_username := SUBSTRING(v_base_username, 1, 75) || '_' || SUBSTRING(new.id::text, 1, 8);
        EXIT;
      END IF;
    END LOOP;

    v_name := COALESCE(new.raw_user_meta_data->>'name', split_part(COALESCE(new.email, ''), '@', 1));
    v_phone := new.raw_user_meta_data->>'phone';

    -- SECURITY: Always assign STUDENT on self-signup; never trust raw_user_meta_data->>'role'.
    SELECT (udt_name = 'user_role') INTO v_is_enum
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role';

    IF COALESCE(v_is_enum, FALSE) THEN
      INSERT INTO public.users (id, username, name, email, role, phone, active, is_active, force_password_change, must_change_password)
      VALUES (new.id, v_username, v_name, new.email, 'STUDENT'::public.user_role, v_phone, TRUE, TRUE, FALSE, FALSE)
      ON CONFLICT (id) DO UPDATE SET
        name = COALESCE(EXCLUDED.name, public.users.name),
        email = COALESCE(EXCLUDED.email, public.users.email),
        phone = COALESCE(EXCLUDED.phone, public.users.phone),
        updated_at = NOW();
    ELSE
      INSERT INTO public.users (id, username, name, email, role, phone, active, is_active, force_password_change, must_change_password)
      VALUES (new.id::text, v_username, v_name, new.email, 'STUDENT', v_phone, TRUE, TRUE, FALSE, FALSE)
      ON CONFLICT (id) DO UPDATE SET
        name = COALESCE(EXCLUDED.name, public.users.name),
        email = COALESCE(EXCLUDED.email, public.users.email),
        phone = COALESCE(EXCLUDED.phone, public.users.phone),
        updated_at = NOW();
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'handle_new_user warning (non-fatal): %', SQLERRM;
  END;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Lock down function execution permissions
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_auth_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_admin_or_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_admin_or_receptionist() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_auth_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin_or_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin_or_receptionist() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 6. Hardened RLS Policies for public.users and public.audit_logs
-- ------------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Replace existing policies on public.users
DROP POLICY IF EXISTS "users_select_policy" ON public.users;
DROP POLICY IF EXISTS "users_admin_manage_policy" ON public.users;
DROP POLICY IF EXISTS "users_service_role_all" ON public.users;

CREATE POLICY "users_service_role_all" ON public.users
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "users_select_policy" ON public.users
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_receptionist() = TRUE
    OR id::text = auth.uid()::text
  );

CREATE POLICY "users_admin_manage_policy" ON public.users
  FOR ALL TO authenticated
  USING (public.is_admin_or_super_admin() = TRUE)
  WITH CHECK (public.is_admin_or_super_admin() = TRUE);

-- Replace existing policies on public.audit_logs (append-only, no UPDATE/DELETE for clients)
DROP POLICY IF EXISTS "audit_logs_select_policy" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_insert_policy" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_service_role_all" ON public.audit_logs;

CREATE POLICY "audit_logs_service_role_all" ON public.audit_logs
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "audit_logs_select_policy" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super_admin() = TRUE);

CREATE POLICY "audit_logs_insert_policy" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id IS NOT NULL
    AND user_id::text = auth.uid()::text
  );

-- Allow everyone (public visitors, students, teachers, admins) read-only access
-- strictly to the study materials catalog row (never any other private settings row).
GRANT SELECT ON TABLE public.settings TO anon, authenticated;
DROP POLICY IF EXISTS "settings_public_study_materials_read" ON public.settings;
CREATE POLICY "settings_public_study_materials_read" ON public.settings
  FOR SELECT TO anon, authenticated
  USING (id = 'sync_study_materials');

COMMIT;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
