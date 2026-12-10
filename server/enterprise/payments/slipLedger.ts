import crypto from 'crypto';
import { getSupabaseAdmin } from '../supabaseClient.ts';
import type { PaginatedResult } from '../types.ts';
import {
  getSlipStore,
  isMissingV3SchemaError,
  normalizeTransRef,
  persistSlipStore,
  sanitizeSlipIlikeTerm,
  withTransRefLock,
  type PaidCoreTierId,
  type VerifiedSlipRecord,
} from './slipTypesAndStore.ts';

function mapDbSlipRow(row: Record<string, unknown>): VerifiedSlipRecord {
  return {
    id: String(row.id),
    transRef: String(row.trans_ref),
    tierId: (String(row.tier_id) as PaidCoreTierId) || 'pro',
    tierName: String(row.tier_name || ''),
    expectedAmount: Number(row.expected_amount || 0),
    verifiedAmount: Number(row.verified_amount || 0),
    sendingBank: String(row.sending_bank || ''),
    receivingBank: String(row.receiving_bank || ''),
    senderName: String(row.sender_name || ''),
    receiverName: String(row.receiver_name || ''),
    transDate: String(row.trans_date || ''),
    transTime: String(row.trans_time || ''),
    issuedLicenseCode: String(row.issued_license_code || ''),
    status: 'verified',
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export async function isTransRefAlreadyUsed(
  rawTransRef: string
): Promise<boolean> {
  const clean = normalizeTransRef(rawTransRef);
  if (!clean) return false;

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from('verified_slips')
      .select('id')
      .eq('trans_ref', clean)
      .limit(1);
    if (!error) {
      return Array.isArray(data) && data.length > 0;
    }
    if (!isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }

  return getSlipStore().slips.some(
    (s) => normalizeTransRef(s.transRef) === clean
  );
}

export class DuplicateSlipError extends Error {
  readonly code = '1012';
  constructor(message = 'สลิปนี้ถูกใช้งานเปิดสิทธิ์แพ็กเกจไปแล้ว') {
    super(message);
    this.name = 'DuplicateSlipError';
  }
}

/**
 * Atomically claims a verified slip's `trans_ref` BEFORE minting any license coupon.
 * On Supabase Postgres, relies directly on the UNIQUE constraint on `verified_slips.trans_ref`
 * (error code 23505) so concurrent requests across multiple serverless instances can never double-issue.
 * On local JSON fallback, serializes only per-`transRef` so unrelated buyers never block each other.
 */
export async function claimVerifiedSlipAtomic(
  input: Omit<VerifiedSlipRecord, 'id' | 'status' | 'createdAt'>
): Promise<VerifiedSlipRecord> {
  const cleanRef = normalizeTransRef(input.transRef);
  if (!cleanRef) {
    throw new Error('ไม่พบเลขอ้างอิงธุรกรรม (transRef) ในสลิป');
  }

  const entry: VerifiedSlipRecord = {
    ...input,
    id: `slip_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    transRef: cleanRef,
    status: 'verified',
    createdAt: new Date().toISOString(),
  };

  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from('verified_slips')
      .insert({
        id: entry.id,
        trans_ref: entry.transRef,
        tier_id: entry.tierId,
        tier_name: entry.tierName,
        expected_amount: entry.expectedAmount,
        verified_amount: entry.verifiedAmount,
        sending_bank: entry.sendingBank,
        receiving_bank: entry.receivingBank,
        sender_name: entry.senderName,
        receiver_name: entry.receiverName,
        trans_date: entry.transDate,
        trans_time: entry.transTime,
        issued_license_code: entry.issuedLicenseCode,
        status: 'verified',
        created_at: entry.createdAt,
      })
      .select('*')
      .maybeSingle();

    if (!error && data) {
      return mapDbSlipRow(data as Record<string, unknown>);
    }
    if (error?.code === '23505') {
      throw new DuplicateSlipError('สลิปนี้ถูกใช้งานเปิดสิทธิ์แพ็กเกจไปแล้ว');
    }
    if (error && !isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }

  return withTransRefLock(cleanRef, async () => {
    const slipStore = getSlipStore();
    if (
      slipStore.slips.some((s) => normalizeTransRef(s.transRef) === cleanRef)
    ) {
      throw new DuplicateSlipError('สลิปนี้ถูกใช้งานเปิดสิทธิ์แพ็กเกจไปแล้ว');
    }
    slipStore.slips = [entry, ...slipStore.slips];
    persistSlipStore();
    return entry;
  });
}

/**
 * Rolls back a claimed slip row if downstream coupon minting fails transiently,
 * ensuring the buyer never loses a valid payment slip.
 */
export async function releaseClaimedSlipAtomic(slipId: string): Promise<void> {
  if (!slipId) return;
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      await sb.from('verified_slips').delete().eq('id', slipId);
    } catch {
      // Best-effort rollback
    }
  }
  const slipStore = getSlipStore();
  const before = slipStore.slips.length;
  slipStore.slips = slipStore.slips.filter((s) => s.id !== slipId);
  if (slipStore.slips.length !== before) {
    persistSlipStore();
  }
}

export async function recordVerifiedSlip(
  input: Omit<VerifiedSlipRecord, 'id' | 'status' | 'createdAt'>
): Promise<VerifiedSlipRecord> {
  return claimVerifiedSlipAtomic(input);
}

export async function listVerifiedSlipsPaginated(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<VerifiedSlipRecord>> {
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = Math.max(5, Math.min(50, Number(params.pageSize) || 15));
  const rawSearch = sanitizeSlipIlikeTerm(params.search || '');

  const sb = getSupabaseAdmin();
  if (sb) {
    let q = sb.from('verified_slips').select('*', { count: 'exact' });
    if (rawSearch) {
      q = q.or(
        `trans_ref.ilike.%${rawSearch}%,issued_license_code.ilike.%${rawSearch}%,sender_name.ilike.%${rawSearch}%,tier_name.ilike.%${rawSearch}%`
      );
    }
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await q
      .order('created_at', { ascending: false })
      .range(from, to);

    if (!error) {
      const totalCount = Number(count || 0);
      return {
        items: (data || []).map((r) =>
          mapDbSlipRow(r as Record<string, unknown>)
        ),
        totalCount,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      };
    }
    if (!isMissingV3SchemaError(error)) {
      throw new Error(error.message);
    }
  }

  const search = rawSearch.toLowerCase();
  const filtered = getSlipStore().slips.filter((item) => {
    if (!search) return true;
    return (
      item.transRef.toLowerCase().includes(search) ||
      item.issuedLicenseCode.toLowerCase().includes(search) ||
      item.senderName.toLowerCase().includes(search) ||
      item.tierName.toLowerCase().includes(search)
    );
  });

  const totalCount = filtered.length;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  };
}

export function generateAutoCouponCode(tierId: PaidCoreTierId): string {
  const prefix =
    tierId === 'enterprise' ? 'ENT' : tierId === 'ultra' ? 'ULTRA' : 'PRO';
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${suffix}`;
}
