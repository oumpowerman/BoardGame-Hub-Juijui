-- ============================================================================
-- TabletopNexus Supabase Migration v3: PromptPay QR + SlipOK Verified Slips
-- Run this additive SQL once inside Supabase Dashboard -> SQL Editor.
-- Safe to re-run (100% idempotent, preserves all existing rows & licenses).
-- ============================================================================

-- 1. Extend commercial_config with PromptPay & SlipOK settings
ALTER TABLE public.commercial_config
  ADD COLUMN IF NOT EXISTS promptpay_target TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS promptpay_account_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS slipok_enabled BOOLEAN DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS slipok_branch_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS slipok_api_key TEXT NOT NULL DEFAULT '';

-- 2. Verified Slips Ledger (Prevents replay attacks across Vercel Serverless instances)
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

CREATE INDEX IF NOT EXISTS idx_verified_slips_created_desc
  ON public.verified_slips (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_verified_slips_license_code
  ON public.verified_slips (issued_license_code);

ALTER TABLE public.verified_slips ENABLE ROW LEVEL SECURITY;
