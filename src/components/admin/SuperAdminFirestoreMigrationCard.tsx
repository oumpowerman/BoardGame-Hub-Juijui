import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  Loader2,
  RefreshCw,
  Search,
  UploadCloud,
} from 'lucide-react';
import {
  EnterpriseServerStatus,
  enterpriseFetch,
  fetchEnterpriseStatus,
} from '../../services/enterpriseAuthSession';
import { loadLegacyFirebaseModule } from '../../services/legacyFirebaseLoader';

const SUPABASE_V2_SQL = `-- ============================================================================
-- TabletopNexus Supabase Migration v2: Profiles, PIN Auth, Friends, Room Invites & ELO
-- Run this additive SQL once inside Supabase Dashboard -> SQL Editor.
-- Safe to re-run (100% idempotent, preserves all existing rows & packages).
-- ============================================================================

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
ALTER TABLE public.room_invites ENABLE ROW LEVEL SECURITY;`;

const SUPABASE_V3_SQL = `-- ============================================================================
-- TabletopNexus Supabase Migration v3: PromptPay QR & SlipOK Verified Slips
-- Run this additive SQL once inside Supabase Dashboard -> SQL Editor.
-- Safe to re-run (100% idempotent, preserves all existing rows & packages).
-- ============================================================================

ALTER TABLE public.commercial_config
  ADD COLUMN IF NOT EXISTS promptpay_target TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS promptpay_account_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS slipok_enabled BOOLEAN,
  ADD COLUMN IF NOT EXISTS slipok_branch_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS slipok_api_key TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.verified_slips (
  id TEXT PRIMARY KEY,
  trans_ref TEXT NOT NULL UNIQUE,
  tier_id TEXT NOT NULL CHECK (tier_id IN ('pro', 'ultra', 'enterprise')),
  tier_name TEXT NOT NULL DEFAULT '',
  expected_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  verified_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  sending_bank TEXT NOT NULL DEFAULT '',
  receiving_bank TEXT NOT NULL DEFAULT '',
  sender_name TEXT NOT NULL DEFAULT '',
  receiver_name TEXT NOT NULL DEFAULT '',
  trans_date TEXT NOT NULL DEFAULT '',
  trans_time TEXT NOT NULL DEFAULT '',
  issued_license_code TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verified_slips_created_at
  ON public.verified_slips (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_verified_slips_license_code
  ON public.verified_slips (issued_license_code);

ALTER TABLE public.verified_slips ENABLE ROW LEVEL SECURITY;`;

interface ScannedFirestoreData {
  users: Array<Record<string, unknown>>;
  leaderboard: Array<Record<string, unknown>>;
  friendRequests: Array<Record<string, unknown>>;
  roomInvites: Array<Record<string, unknown>>;
  scannedAt: string;
}

interface MigrationTotals {
  usersCreated: number;
  usersMerged: number;
  eloMerged: number;
  friendRequestsImported: number;
  roomInvitesImported: number;
  databaseMode: 'supabase-postgres' | 'hybrid-local';
}

interface SuperAdminFirestoreMigrationCardProps {
  notify: (type: 'success' | 'error', text: string) => void;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

function toIsoString(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

export const SuperAdminFirestoreMigrationCard: React.FC<
  SuperAdminFirestoreMigrationCardProps
> = ({ notify }) => {
  const [status, setStatus] = useState<EnterpriseServerStatus | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(true);
  const [showSqlBox, setShowSqlBox] = useState<boolean>(false);
  const [copiedSql, setCopiedSql] = useState<boolean>(false);
  const [showV3SqlBox, setShowV3SqlBox] = useState<boolean>(false);
  const [copiedV3Sql, setCopiedV3Sql] = useState<boolean>(false);

  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanned, setScanned] = useState<ScannedFirestoreData | null>(null);

  const [isMigrating, setIsMigrating] = useState<boolean>(false);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [progressLabel, setProgressLabel] = useState<string>('');
  const [migrateError, setMigrateError] = useState<string | null>(null);
  const [migrationTotals, setMigrationTotals] =
    useState<MigrationTotals | null>(null);

  const loadStatus = useCallback(async (force = false) => {
    setIsCheckingStatus(true);
    try {
      const s = await fetchEnterpriseStatus(force);
      setStatus(s);
      if (s.databaseMode === 'supabase-postgres' && !s.schemaV2Ready) {
        setShowSqlBox(true);
      }
      if (s.databaseMode === 'supabase-postgres' && !s.schemaV3Ready) {
        setShowV3SqlBox(true);
      }
    } catch {
      // Ignore transient status failure
    } finally {
      setIsCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus(false);
  }, [loadStatus]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_V2_SQL);
      setCopiedSql(true);
      notify('success', 'คัดลอกสคริปต์ SQL ส่วนเสริม (v2) แล้ว');
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      notify('error', 'ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาลากคลุมคัดลอกจากกล่องข้อความ');
    }
  };

  const handleCopyV3Sql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_V3_SQL);
      setCopiedV3Sql(true);
      notify('success', 'คัดลอกสคริปต์ SQL ส่วนเสริม (v3 PromptPay & SlipOK) แล้ว');
      window.setTimeout(() => setCopiedV3Sql(false), 2000);
    } catch {
      notify('error', 'ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาลากคลุมคัดลอกจากกล่องข้อความ');
    }
  };

  const handleScanFirestore = async () => {
    setIsScanning(true);
    setScanError(null);
    setMigrateError(null);
    setMigrationTotals(null);
    try {
      const legacyMod = await loadLegacyFirebaseModule();
      if (!legacyMod) {
        throw new Error(
          'โมดูล Legacy Firebase ถูกปิดหรือนำออกแล้ว (DISABLE_LEGACY_FIREBASE=true)'
        );
      }

      const result = await legacyMod.scanLegacyFirestoreForAdminMigration();
      setScanned(result);
      notify(
        'success',
        `สแกนข้อมูล Firestore สำเร็จ: พบ ${result.users.length} บัญชี และ ${result.leaderboard.length} อันดับ ELO`
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'ไม่สามารถอ่านข้อมูลจาก Firestore ได้';
      setScanError(msg);
      notify('error', msg);
    } finally {
      setIsScanning(false);
    }
  };

  const handleStartMigration = async () => {
    if (!scanned) return;
    setIsMigrating(true);
    setMigrateError(null);
    setProgressPct(5);
    setProgressLabel('กำลังเตรียมชุดข้อมูลสำหรับผสาน...');

    try {
      const userChunks = chunkArray(scanned.users, 80);
      const lbChunks = chunkArray(scanned.leaderboard, 80);
      const reqChunks = chunkArray(scanned.friendRequests, 80);
      const invChunks = chunkArray(scanned.roomInvites, 80);

      const batches: Array<{
        users?: Array<Record<string, unknown>>;
        leaderboard?: Array<Record<string, unknown>>;
        friendRequests?: Array<Record<string, unknown>>;
        roomInvites?: Array<Record<string, unknown>>;
      }> = [];

      for (const c of userChunks) batches.push({ users: c });
      for (const c of lbChunks) batches.push({ leaderboard: c });
      for (const c of reqChunks) batches.push({ friendRequests: c });
      for (const c of invChunks) batches.push({ roomInvites: c });

      if (batches.length === 0) {
        notify('error', 'ไม่พบข้อมูลเก่าใน Firestore ที่ต้องย้าย');
        setIsMigrating(false);
        return;
      }

      const totals: MigrationTotals = {
        usersCreated: 0,
        usersMerged: 0,
        eloMerged: 0,
        friendRequestsImported: 0,
        roomInvitesImported: 0,
        databaseMode: status?.databaseMode || 'hybrid-local',
      };

      for (let i = 0; i < batches.length; i++) {
        const isLast = i === batches.length - 1;
        setProgressLabel(
          `กำลังผสานข้อมูลชุดที่ ${i + 1} / ${batches.length}...`
        );
        const res = await enterpriseFetch<MigrationTotals>(
          '/api/enterprise/admin/migrate-firestore',
          {
            method: 'POST',
            body: JSON.stringify({
              ...batches[i],
              recordAuditSummary: isLast,
              ...(isLast
                ? {
                    summaryTotals: {
                      usersCreated: totals.usersCreated,
                      usersMerged: totals.usersMerged,
                      eloMerged: totals.eloMerged,
                      friendRequestsImported: totals.friendRequestsImported,
                      roomInvitesImported: totals.roomInvitesImported,
                    },
                  }
                : {}),
            }),
          }
        );

        totals.usersCreated += res.usersCreated;
        totals.usersMerged += res.usersMerged;
        totals.eloMerged += res.eloMerged;
        totals.friendRequestsImported += res.friendRequestsImported;
        totals.roomInvitesImported += res.roomInvitesImported;
        totals.databaseMode = res.databaseMode;

        setProgressPct(Math.round(((i + 1) / batches.length) * 100));
      }

      setMigrationTotals(totals);
      setProgressLabel('ย้ายและผสานข้อมูลเสร็จสมบูรณ์');
      notify(
        'success',
        `ย้ายข้อมูลเข้า ${
          totals.databaseMode === 'supabase-postgres'
            ? 'Supabase'
            : 'ฐานข้อมูลสำรอง'
        } สำเร็จ (สร้างใหม่ ${totals.usersCreated} · ผสาน ${totals.usersMerged} · ELO ${totals.eloMerged})`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'ย้ายข้อมูลจาก Firestore ไม่สำเร็จ';
      setMigrateError(msg);
      notify('error', msg);
    } finally {
      setIsMigrating(false);
    }
  };

  const isSupabaseConnected = status?.databaseMode === 'supabase-postgres';
  const isV2Ready = Boolean(status?.schemaV2Ready);
  const isV3Ready = Boolean(status?.schemaV3Ready);
  const migrationBlockedBySql = isSupabaseConnected && !isV2Ready;
  const totalScannedRecords = scanned
    ? scanned.users.length +
      scanned.leaderboard.length +
      scanned.friendRequests.length +
      scanned.roomInvites.length
    : 0;

  return (
    <section className="lg:col-span-12 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
      {/* Header & Live Schema Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              จัดการฐานข้อมูลและย้ายข้อมูลจาก Firestore เข้า Supabase
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ผสานบัญชีผู้เล่นเดิม, รหัส PIN, คะแนน ELO, เพื่อน และเปิดตาราง PromptPay/SlipOK บน Supabase
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isCheckingStatus ? (
            <span className="text-xs text-slate-500 inline-flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>กำลังตรวจฐานข้อมูล...</span>
            </span>
          ) : isSupabaseConnected && isV2Ready && isV3Ready ? (
            <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Supabase PostgreSQL (v2 + v3 SlipOK พร้อมใช้งาน)</span>
            </span>
          ) : isSupabaseConnected && isV2Ready && !isV3Ready ? (
            <span className="text-xs font-semibold text-amber-700 inline-flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>v2 พร้อมแล้ว · รอรัน SQL (v3 SlipOK)</span>
            </span>
          ) : isSupabaseConnected ? (
            <span className="text-xs font-semibold text-amber-700 inline-flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>รอรันสคริปต์ SQL ส่วนเสริม (v2 + v3)</span>
            </span>
          ) : (
            <span className="text-xs font-medium text-slate-600">
              โหมดสำรองเซิร์ฟเวอร์ (ยังไม่ได้ต่อคีย์ Supabase)
            </span>
          )}

          <button
            type="button"
            disabled={isCheckingStatus}
            onClick={() => void loadStatus(true)}
            className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-50"
            title="ตรวจสอบสถานะฐานข้อมูลอีกครั้ง"
            aria-label="ตรวจสอบสถานะฐานข้อมูลอีกครั้ง"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Supabase Full-Stack Readiness Strip (Auth + Realtime + Legacy Isolation) */}
      {status && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
            <div className="text-[11px] text-slate-500">Supabase Realtime</div>
            <div
              className={`font-bold mt-0.5 ${
                status.realtimeMode === 'supabase-realtime'
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
            >
              {status.realtimeMode === 'supabase-realtime'
                ? 'เชื่อมต่อสดผ่าน Supabase Realtime'
                : status.realtimeMode === 'local-ws'
                ? 'Local WebSocket (ใส่ SUPABASE_ANON_KEY เพื่อเปิดบน Vercel)'
                : 'ยังไม่ได้ตั้งค่า SUPABASE_ANON_KEY'}
            </div>
          </div>
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
            <div className="text-[11px] text-slate-500">Supabase Google Auth</div>
            <div
              className={`font-bold mt-0.5 ${
                status.supabase?.authEnabled
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
            >
              {status.supabase?.authEnabled
                ? 'พร้อมใช้งาน (Supabase Auth + PIN)'
                : 'รอตั้งค่า SUPABASE_ANON_KEY'}
            </div>
          </div>
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
            <div className="text-[11px] text-slate-500">Legacy Firebase (แยกไฟล์พร้อมถอด)</div>
            <div className="font-bold mt-0.5 text-slate-800">
              {status.legacyFirebaseEnabled !== false
                ? 'เปิดเฉพาะโหมดย้าย/กู้ข้อมูลเก่า'
                : 'ปิดใช้งานแล้ว (Supabase 100%)'}
            </div>
          </div>
        </div>
      )}

      {/* Additive v2 SQL Helper */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowSqlBox((v) => !v)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                showSqlBox ? 'rotate-180' : ''
              }`}
            />
            <span>
              สคริปต์ SQL ส่วนเสริม (v2) สำหรับตารางเพื่อน, PIN และคำเชิญห้อง
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopySql()}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedSql ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedSql ? 'คัดลอก SQL แล้ว' : 'คัดลอก SQL (v2)'}</span>
          </button>
        </div>

        {showSqlBox && (
          <div className="px-4 pb-4 space-y-2 border-t border-slate-200 pt-3">
            <p className="text-[11px] text-slate-600">
              นำสคริปต์ด้านล่างไปวางใน{' '}
              <strong className="text-slate-900">
                Supabase Dashboard → SQL Editor → Run
              </strong>{' '}
              จากนั้นกดปุ่มรีเฟรชด้านบนขวา (รันซ้ำได้ปลอดภัย ไม่ลบข้อมูลเดิม)
            </p>
            <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-56">
              {SUPABASE_V2_SQL}
            </pre>
          </div>
        )}
      </div>

      {/* Additive v3 SQL Helper (PromptPay QR & SlipOK Verified Slips) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowV3SqlBox((v) => !v)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                showV3SqlBox ? 'rotate-180' : ''
              }`}
            />
            <span>
              สคริปต์ SQL ส่วนเสริม (v3) สำหรับ PromptPay QR และตารางประวัติสลิป SlipOK
            </span>
            {isSupabaseConnected && (
              <span
                className={`text-[11px] font-bold ${
                  isV3Ready ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {isV3Ready ? '· พร้อมแล้ว' : '· รอรัน'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleCopyV3Sql()}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedV3Sql ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedV3Sql ? 'คัดลอก SQL แล้ว' : 'คัดลอก SQL (v3)'}</span>
          </button>
        </div>

        {showV3SqlBox && (
          <div className="px-4 pb-4 space-y-2 border-t border-slate-200 pt-3">
            <p className="text-[11px] text-slate-600">
              นำสคริปต์ด้านล่างไปรันใน{' '}
              <strong className="text-slate-900">
                Supabase Dashboard → SQL Editor → Run
              </strong>{' '}
              เพื่อให้ระบบบันทึกเลขพร้อมเพย์และกันสลิปซ้ำถาวรบน Supabase (เหมาะสำหรับ Vercel Serverless)
            </p>
            <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-56">
              {SUPABASE_V3_SQL}
            </pre>
          </div>
        )}
      </div>

      {/* Step 1 & Step 2 Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-900">
              ขั้นตอนที่ 1 · สแกนข้อมูลเก่าจาก Firestore
            </div>
            {scanned && (
              <span className="text-[11px] font-mono text-slate-500">
                สแกนเมื่อ {scanned.scannedAt}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            ตรวจสอบจำนวนบัญชีผู้เล่นเดิม, ตาราง ELO, คำขอเป็นเพื่อน และคำเชิญห้องที่ค้างอยู่ใน Firestore ก่อนเริ่มย้าย
          </p>
          <button
            type="button"
            disabled={isScanning || isMigrating}
            onClick={() => void handleScanFirestore()}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-900 font-semibold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {isScanning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>
              {isScanning ? 'กำลังสแกน Firestore...' : 'สแกนข้อมูลเก่าจาก Firestore'}
            </span>
          </button>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 space-y-3">
          <div className="text-xs font-bold text-slate-900">
            ขั้นตอนที่ 2 · ย้ายและผสานเข้า Supabase (Smart Merge)
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            หากพบบัญชีซ้ำ ระบบจะคงแพ็กเกจเดิมใน Supabase ไว้ แล้วเติมค่า ELO/แมตช์ที่สูงกว่าและรวมรายชื่อเพื่อนให้อัตโนมัติ
          </p>
          <button
            type="button"
            disabled={
              !scanned ||
              totalScannedRecords === 0 ||
              isMigrating ||
              migrationBlockedBySql
            }
            onClick={() => void handleStartMigration()}
            className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white font-semibold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {isMigrating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <UploadCloud className="w-3.5 h-3.5" />
            )}
            <span>
              {isMigrating
                ? 'กำลังย้ายและผสานข้อมูล...'
                : migrationBlockedBySql
                ? 'กรุณารัน SQL (v2) ใน Supabase ก่อนเริ่มย้าย'
                : 'เริ่มย้ายข้อมูลเข้า Supabase'}
            </span>
          </button>
        </div>
      </div>

      {/* Scan Preview Metrics */}
      {scanned && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">บัญชีผู้ใช้ (users)</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {scanned.users.length.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">คะแนน ELO (leaderboard)</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {scanned.leaderboard.length.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">คำขอเป็นเพื่อน</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {scanned.friendRequests.length.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">คำเชิญเข้าห้อง</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {scanned.roomInvites.length.toLocaleString()}
            </div>
          </div>
        </div>
      )}

      {/* Progress Bar */}
      {isMigrating && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-700">
            <span>{progressLabel}</span>
            <span className="font-mono tabular-nums font-semibold">
              {progressPct}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-teal-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Error Messages */}
      {(scanError || migrateError) && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{migrateError || scanError}</span>
        </div>
      )}

      {/* Migration Summary */}
      {migrationTotals && (
        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              ย้ายและผสานข้อมูลเสร็จสมบูรณ์ (
              {migrationTotals.databaseMode === 'supabase-postgres'
                ? 'Supabase PostgreSQL'
                : 'ฐานข้อมูลสำรองเซิร์ฟเวอร์'}
              )
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs text-emerald-900 font-mono tabular-nums">
            <div>สร้างบัญชีใหม่: {migrationTotals.usersCreated.toLocaleString()}</div>
            <div>ผสานบัญชีเดิม: {migrationTotals.usersMerged.toLocaleString()}</div>
            <div>อัปเดต ELO: {migrationTotals.eloMerged.toLocaleString()}</div>
            <div>คำขอเพื่อน: {migrationTotals.friendRequestsImported.toLocaleString()}</div>
            <div>คำเชิญห้อง: {migrationTotals.roomInvitesImported.toLocaleString()}</div>
          </div>
        </div>
      )}
    </section>
  );
};
