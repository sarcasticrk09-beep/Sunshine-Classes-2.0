-- Register Founder and Co-Founder Google Sign-In accounts in public.users
-- Links each profile to its real auth.users.id so foreign keys and RLS match cleanly.
-- Safe to re-run (idempotent). Does NOT insert any plaintext or default password.

INSERT INTO public.users (id, username, name, email, role, status)
SELECT
  au.id,
  CASE
    WHEN lower(au.email) = 'sunshineclassespihani@gmail.com' THEN 'priyanshu'
    WHEN lower(au.email) = 'sarcasticrk09@gmail.com' THEN 'rajeev'
  END AS username,
  CASE
    WHEN lower(au.email) = 'sunshineclassespihani@gmail.com' THEN 'Priyanshu Gupta (Founder)'
    WHEN lower(au.email) = 'sarcasticrk09@gmail.com' THEN 'Rajeev Kumar Verma (Co-Founder)'
  END AS name,
  lower(au.email) AS email,
  'SUPER_ADMIN'::user_role AS role,
  'ACTIVE' AS status
FROM auth.users au
WHERE lower(au.email) IN ('sunshineclassespihani@gmail.com', 'sarcasticrk09@gmail.com')
ON CONFLICT (email) DO UPDATE SET
  role = 'SUPER_ADMIN'::user_role,
  status = 'ACTIVE',
  name = EXCLUDED.name,
  updated_at = NOW();

-- Ensure optional flags from reconciliation migration are active if present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'is_locked'
  ) THEN
    EXECUTE $q$
      UPDATE public.users
      SET is_locked = FALSE,
          active = TRUE,
          is_active = TRUE,
          email_verified = TRUE,
          updated_at = NOW()
      WHERE lower(email) IN ('sunshineclassespihani@gmail.com', 'sarcasticrk09@gmail.com')
    $q$;
  END IF;
END $$;

SELECT id, username, name, email, role, status
FROM public.users
WHERE lower(email) IN ('sunshineclassespihani@gmail.com', 'sarcasticrk09@gmail.com')
ORDER BY email;
