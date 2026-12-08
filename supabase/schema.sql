-- ============================================================================
-- TabletopNexus Enterprise SaaS PostgreSQL Schema (Supabase Ready)
-- Run this entire script once inside Supabase Dashboard -> SQL Editor.
-- Supports 1,000 - 10,000+ concurrent players:
--   1. Indexed Users, License Packages, and Commercial Config
--   2. Normalized Active Seat Claims + ACID SQL Transactions (FOR UPDATE)
--   3. Lightweight Lobby Rooms separated from Heavy Room Board States
--   4. Immutable Admin & License Audit Logs
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. USERS TABLE (Indexed for 10,000+ server-side search & pagination)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  uid TEXT PRIMARY KEY,
  account_name TEXT NOT NULL,
  email TEXT,
  avatar_url TEXT,
  elo INTEGER NOT NULL DEFAULT 1200,
  matches_played INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  package_tier TEXT NOT NULL DEFAULT 'free_4',
  license_code TEXT,
  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ban_reason TEXT NOT NULL DEFAULT '',
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_account_name_lower ON public.users (LOWER(account_name));
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON public.users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_license_code ON public.users (license_code);
CREATE INDEX IF NOT EXISTS idx_users_package_tier ON public.users (package_tier);
CREATE INDEX IF NOT EXISTS idx_users_is_banned ON public.users (is_banned);
CREATE INDEX IF NOT EXISTS idx_users_elo_desc ON public.users (elo DESC);
CREATE INDEX IF NOT EXISTS idx_users_created_at_desc ON public.users (created_at DESC);

-- ----------------------------------------------------------------------------
-- 2. COMMERCIAL CONFIG (Singleton Platform Settings)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.commercial_config (
  id TEXT PRIMARY KEY DEFAULT 'commercial_config',
  base_max_seats INTEGER NOT NULL DEFAULT 4 CHECK (base_max_seats BETWEEN 1 AND 100000),
  enforce_global_quota BOOLEAN NOT NULL DEFAULT TRUE,
  exclude_ipad_from_quota BOOLEAN NOT NULL DEFAULT TRUE,
  leader_uid TEXT NOT NULL DEFAULT '',
  admin_emails TEXT[] NOT NULL DEFAULT ARRAY['jengwaachanel@gmail.com'],
  gate_headline TEXT NOT NULL DEFAULT 'โควตาที่นั่งแพ็กเกจเต็มแล้ว',
  announcement TEXT NOT NULL DEFAULT 'แพ็กเกจพื้นฐานรองรับ 4 แอคเคาท์พร้อมกัน หากต้องการเพิ่มเพื่อนคนที่ 5 ขึ้นไป สามารถขอหัวหน้ากลุ่มสลับที่นั่ง หรือกรอกรหัส License Key เพื่อปลดล็อกแพ็กเกจเสริมได้ทันที',
  contact_line TEXT NOT NULL DEFAULT '@tabletopnexus',
  promptpay_info TEXT NOT NULL DEFAULT 'พร้อมเพย์ 08X-XXX-XXXX (แจ้งสลิปทาง LINE เพื่อรับรหัส License Key ทันที)',
  package_tiers JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.commercial_config (id)
VALUES ('commercial_config')
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. LICENSE PACKAGES (Per-Group Commercial Licenses)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.license_packages (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'party_8',
  max_seats INTEGER NOT NULL DEFAULT 8 CHECK (max_seats BETWEEN 1 AND 100000),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  leader_uid TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_license_packages_active ON public.license_packages (is_active);
CREATE INDEX IF NOT EXISTS idx_license_packages_created_desc ON public.license_packages (created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. ACTIVE SEAT CLAIMS (Normalized Relational Seat Roster)
-- Replaces single-document array bottleneck; guarantees strict concurrency.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.active_seat_claims (
  id BIGSERIAL PRIMARY KEY,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('global', 'license')),
  scope_id TEXT NOT NULL,
  user_uid TEXT NOT NULL,
  account_name TEXT NOT NULL DEFAULT 'ผู้เล่น',
  is_leader BOOLEAN NOT NULL DEFAULT FALSE,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (scope_type, scope_id, user_uid)
);

CREATE INDEX IF NOT EXISTS idx_seat_claims_scope ON public.active_seat_claims (scope_type, scope_id, claimed_at ASC);
CREATE INDEX IF NOT EXISTS idx_seat_claims_user_uid ON public.active_seat_claims (user_uid);

-- ----------------------------------------------------------------------------
-- 5. LIGHTWEIGHT LOBBY ROOMS (Fast Lobby Listing without Heavy Board JSON)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lobby_rooms (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  room_name TEXT NOT NULL,
  game_id TEXT NOT NULL,
  host_id TEXT NOT NULL,
  host_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'lobby',
  player_count INTEGER NOT NULL DEFAULT 1,
  max_players INTEGER NOT NULL DEFAULT 8,
  ipad_connected BOOLEAN NOT NULL DEFAULT FALSE,
  speaker_mode TEXT NOT NULL DEFAULT 'ipad',
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lobby_rooms_code ON public.lobby_rooms (room_code);
CREATE INDEX IF NOT EXISTS idx_lobby_rooms_game_created ON public.lobby_rooms (game_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lobby_rooms_host_id ON public.lobby_rooms (host_id);
CREATE INDEX IF NOT EXISTS idx_lobby_rooms_expires_at ON public.lobby_rooms (expires_at);

-- ----------------------------------------------------------------------------
-- 6. ROOM BOARD STATES (Heavy Game State & Envelope separated from Lobby)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_board_states (
  room_id TEXT PRIMARY KEY REFERENCES public.lobby_rooms(id) ON DELETE CASCADE,
  version BIGINT NOT NULL DEFAULT 1,
  envelope_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  game_state JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. ROOM PLAYERS (Per-Room Seats & Game-Specific Player State)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_players (
  room_id TEXT NOT NULL REFERENCES public.lobby_rooms(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar_url TEXT,
  is_host BOOLEAN NOT NULL DEFAULT FALSE,
  is_ready BOOLEAN NOT NULL DEFAULT TRUE,
  is_friend_seat BOOLEAN NOT NULL DEFAULT FALSE,
  player_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_room_players_room_id ON public.room_players (room_id, joined_at ASC);

-- ----------------------------------------------------------------------------
-- 8. ADMIN & LICENSE AUDIT LOGS (Immutable Enterprise Trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_uid TEXT NOT NULL,
  actor_email TEXT NOT NULL DEFAULT '',
  action_type TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT 'system',
  target_id TEXT NOT NULL DEFAULT '',
  summary_th TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_desc ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON public.admin_audit_logs (action_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_uid ON public.admin_audit_logs (actor_uid);

-- ----------------------------------------------------------------------------
-- 9. ATOMIC SQL TRANSACTION FUNCTIONS (Race-Condition Proof Seat Quota)
-- Uses SELECT ... FOR UPDATE row locks so Account #4 and #5 arriving in the
-- exact same millisecond serialize cleanly with zero over-allocation.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_active_seat_tx(
  p_scope_type TEXT,
  p_scope_id TEXT,
  p_user_uid TEXT,
  p_account_name TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_max_seats INTEGER := 4;
  v_enforce BOOLEAN := TRUE;
  v_is_active BOOLEAN := TRUE;
  v_expires_at TIMESTAMPTZ := NULL;
  v_existing_count INTEGER := 0;
  v_already_claimed BOOLEAN := FALSE;
  v_leader_uid TEXT := '';
  v_seats JSONB := '[]'::jsonb;
BEGIN
  IF p_scope_type = 'license' THEN
    SELECT max_seats, is_active, expires_at, leader_uid
    INTO v_max_seats, v_is_active, v_expires_at, v_leader_uid
    FROM public.license_packages
    WHERE code = p_scope_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('allowed', FALSE, 'reason', 'license_not_found');
    END IF;
    IF NOT v_is_active THEN
      RETURN jsonb_build_object('allowed', FALSE, 'reason', 'license_inactive');
    END IF;
    IF v_expires_at IS NOT NULL AND v_expires_at < NOW() THEN
      RETURN jsonb_build_object('allowed', FALSE, 'reason', 'license_expired');
    END IF;
  ELSE
    SELECT base_max_seats, enforce_global_quota, leader_uid
    INTO v_max_seats, v_enforce, v_leader_uid
    FROM public.commercial_config
    WHERE id = 'commercial_config'
    FOR UPDATE;

    IF NOT FOUND THEN
      INSERT INTO public.commercial_config (id) VALUES ('commercial_config') ON CONFLICT DO NOTHING;
      v_max_seats := 4;
      v_enforce := TRUE;
      v_leader_uid := '';
    END IF;

    IF NOT v_enforce THEN
      RETURN jsonb_build_object('allowed', TRUE, 'reason', 'quota_disabled', 'max_seats', v_max_seats);
    END IF;
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.active_seat_claims
    WHERE scope_type = p_scope_type AND scope_id = p_scope_id AND user_uid = p_user_uid
  ) INTO v_already_claimed;

  SELECT COUNT(*) INTO v_existing_count
  FROM public.active_seat_claims
  WHERE scope_type = p_scope_type AND scope_id = p_scope_id;

  IF v_already_claimed THEN
    UPDATE public.active_seat_claims
    SET account_name = COALESCE(NULLIF(TRIM(p_account_name), ''), account_name)
    WHERE scope_type = p_scope_type AND scope_id = p_scope_id AND user_uid = p_user_uid;
  ELSIF v_existing_count < v_max_seats THEN
    INSERT INTO public.active_seat_claims (scope_type, scope_id, user_uid, account_name, is_leader)
    VALUES (
      p_scope_type,
      p_scope_id,
      p_user_uid,
      COALESCE(NULLIF(TRIM(p_account_name), ''), 'ผู้เล่น'),
      (v_existing_count = 0 OR v_leader_uid = '' OR v_leader_uid = p_user_uid)
    )
    ON CONFLICT (scope_type, scope_id, user_uid) DO NOTHING;

    IF v_existing_count = 0 OR v_leader_uid = '' THEN
      v_leader_uid := p_user_uid;
      IF p_scope_type = 'license' THEN
        UPDATE public.license_packages SET leader_uid = p_user_uid, updated_at = NOW() WHERE code = p_scope_id;
      ELSE
        UPDATE public.commercial_config SET leader_uid = p_user_uid, updated_at = NOW() WHERE id = 'commercial_config';
      END IF;
    END IF;
    v_already_claimed := TRUE;
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'uid', user_uid,
      'accountName', account_name,
      'isLeader', (user_uid = v_leader_uid OR is_leader),
      'claimedAt', claimed_at
    ) ORDER BY claimed_at ASC
  ), '[]'::jsonb)
  INTO v_seats
  FROM public.active_seat_claims
  WHERE scope_type = p_scope_type AND scope_id = p_scope_id;

  RETURN jsonb_build_object(
    'allowed', v_already_claimed,
    'reason', CASE WHEN v_already_claimed THEN 'seated' ELSE 'quota_full' END,
    'max_seats', v_max_seats,
    'used_seats', jsonb_array_length(v_seats),
    'leader_uid', v_leader_uid,
    'seats', v_seats
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.release_active_seat_tx(
  p_scope_type TEXT,
  p_scope_id TEXT,
  p_target_uid TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_next_leader TEXT := '';
  v_seats JSONB := '[]'::jsonb;
BEGIN
  IF p_scope_type = 'license' THEN
    PERFORM 1 FROM public.license_packages WHERE code = p_scope_id FOR UPDATE;
  ELSE
    PERFORM 1 FROM public.commercial_config WHERE id = 'commercial_config' FOR UPDATE;
  END IF;

  DELETE FROM public.active_seat_claims
  WHERE scope_type = p_scope_type AND scope_id = p_scope_id AND user_uid = p_target_uid;

  SELECT user_uid INTO v_next_leader
  FROM public.active_seat_claims
  WHERE scope_type = p_scope_type AND scope_id = p_scope_id
  ORDER BY is_leader DESC, claimed_at ASC
  LIMIT 1;

  v_next_leader := COALESCE(v_next_leader, '');

  IF p_scope_type = 'license' THEN
    UPDATE public.license_packages SET leader_uid = v_next_leader, updated_at = NOW() WHERE code = p_scope_id;
  ELSE
    UPDATE public.commercial_config SET leader_uid = v_next_leader, updated_at = NOW() WHERE id = 'commercial_config';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'uid', user_uid,
      'accountName', account_name,
      'isLeader', (user_uid = v_next_leader),
      'claimedAt', claimed_at
    ) ORDER BY claimed_at ASC
  ), '[]'::jsonb)
  INTO v_seats
  FROM public.active_seat_claims
  WHERE scope_type = p_scope_type AND scope_id = p_scope_id;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'leader_uid', v_next_leader,
    'seats', v_seats
  );
END;
$$;

-- Enable Row Level Security (Backend Express uses service_role key only)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.license_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.active_seat_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lobby_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_board_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 10. V2 SOCIAL, PIN AUTH, FRIENDS & ELO EXTENSIONS
-- ----------------------------------------------------------------------------
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS account_name_lower TEXT,
  ADD COLUMN IF NOT EXISTS friend_code TEXT,
  ADD COLUMN IF NOT EXISTS pin_hash TEXT,
  ADD COLUMN IF NOT EXISTS favorite_game TEXT NOT NULL DEFAULT 'โจรขโมยชีส',
  ADD COLUMN IF NOT EXISTS friends TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE INDEX IF NOT EXISTS idx_users_account_name_lower_col ON public.users (account_name_lower);
CREATE INDEX IF NOT EXISTS idx_users_friend_code ON public.users (UPPER(friend_code));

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

ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_invites ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 11. V3 PROMPTPAY QR & SLIPOK VERIFIED SLIPS LEDGER
-- ----------------------------------------------------------------------------
ALTER TABLE public.commercial_config
  ADD COLUMN IF NOT EXISTS promptpay_target TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS promptpay_account_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS slipok_enabled BOOLEAN DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS slipok_branch_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS slipok_api_key TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.verified_slips (
  id TEXT PRIMARY KEY,
  trans_ref TEXT NOT NULL UNIQUE,
  tier_id TEXT NOT NULL,
  tier_name TEXT NOT NULL,
  expected_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  verified_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  sending_bank TEXT NOT NULL DEFAULT '',
  receiving_bank TEXT NOT NULL DEFAULT '',
  sender_name TEXT NOT NULL DEFAULT '',
  receiver_name TEXT NOT NULL DEFAULT '',
  trans_date TEXT NOT NULL DEFAULT '',
  trans_time TEXT NOT NULL DEFAULT '',
  issued_license_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'verified' CHECK (status IN ('verified')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verified_slips_created_desc ON public.verified_slips (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verified_slips_license_code ON public.verified_slips (issued_license_code);

ALTER TABLE public.verified_slips ENABLE ROW LEVEL SECURITY;

