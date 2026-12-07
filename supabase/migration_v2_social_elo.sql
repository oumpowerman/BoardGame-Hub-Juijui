-- ============================================================================
-- TabletopNexus Supabase Migration v2: Profiles, PIN Auth, Friends, Room Invites & ELO
-- Run this additive SQL once inside Supabase Dashboard -> SQL Editor.
-- Safe to re-run (100% idempotent, preserves all existing rows & packages).
-- ============================================================================

-- 1. Extend public.users with Social, PIN Auth & ELO Metadata
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS account_name_lower TEXT,
  ADD COLUMN IF NOT EXISTS friend_code TEXT,
  ADD COLUMN IF NOT EXISTS pin_hash TEXT,
  ADD COLUMN IF NOT EXISTS favorite_game TEXT NOT NULL DEFAULT 'โจรขโมยชีส',
  ADD COLUMN IF NOT EXISTS friends TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE public.users
SET account_name_lower = LOWER(TRIM(account_name))
WHERE account_name_lower IS NULL AND account_name IS NOT NULL;

UPDATE public.users
SET friend_code = 'CT' || LPAD((FLOOR(RANDOM() * 90) + 10)::TEXT, 2, '0') || UPPER(RIGHT(REGEXP_REPLACE(uid, '[^a-zA-Z0-9]', '', 'g') || '8888', 4))
WHERE friend_code IS NULL OR TRIM(friend_code) = '';

CREATE INDEX IF NOT EXISTS idx_users_account_name_lower_col ON public.users (account_name_lower);
CREATE INDEX IF NOT EXISTS idx_users_friend_code ON public.users (UPPER(friend_code));

-- 2. Friend Requests Table
CREATE TABLE IF NOT EXISTS public.friend_requests (
  id TEXT PRIMARY KEY,
  from_uid TEXT NOT NULL,
  from_name TEXT NOT NULL,
  from_friend_code TEXT NOT NULL DEFAULT '',
  to_uid TEXT NOT NULL,
  to_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_friend_requests_to_status ON public.friend_requests (to_uid, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_friend_requests_from_status ON public.friend_requests (from_uid, status, created_at DESC);

-- 3. Room Invites Table
CREATE TABLE IF NOT EXISTS public.room_invites (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  room_code TEXT NOT NULL,
  room_name TEXT NOT NULL,
  from_uid TEXT NOT NULL,
  from_name TEXT NOT NULL,
  to_uid TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_room_invites_to_uid ON public.room_invites (to_uid, created_at DESC);

-- 4. Enable Row Level Security (Accessed exclusively by Express Backend via service_role)
ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_invites ENABLE ROW LEVEL SECURITY;
