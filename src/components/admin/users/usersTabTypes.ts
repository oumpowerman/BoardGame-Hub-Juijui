import { UserProfile } from '../../../firebase/userService';
import { PRIMARY_SUPER_ADMIN_EMAIL } from '../../../firebase/commercialService';

export type UserFilterId =
  | 'all'
  | 'plus'
  | 'pro'
  | 'ultra_enterprise'
  | 'vip_admin'
  | 'banned';

export const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const USER_FILTER_OPTIONS: ReadonlyArray<{ id: UserFilterId; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'plus', label: 'Plus (ทั่วไป)' },
  { id: 'pro', label: 'Pro' },
  { id: 'ultra_enterprise', label: 'Ultra / Enterprise' },
  { id: 'vip_admin', label: 'Admin / VIP' },
  { id: 'banned', label: 'ถูกแบน' },
];

export function formatCompactDateTh(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function isUserAdminAccount(u: UserProfile): boolean {
  return Boolean(
    u.isSuperAdmin ||
      u.packageTier === 'super_admin' ||
      (u.email || '').toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL
  );
}
