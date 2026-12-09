import React, { useEffect, useState } from 'react';
import { Dices, KeyRound, Loader2 } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import {
  CommercialConfigDoc,
  LicensePackageDoc,
  upsertLicensePackageByAdmin,
} from '../../firebase/commercialService';
import {
  getEffectivePackageTiers,
  normalizeCoreTierId,
} from '../../utils/packageEntitlement';

interface SuperAdminLicenseModalProps {
  isOpen: boolean;
  config?: CommercialConfigDoc;
  editingLicense: LicensePackageDoc | null;
  onClose: () => void;
  onSaved: (saved: LicensePackageDoc) => void;
  notify: (type: 'success' | 'error', text: string) => void;
}

const MAX_LICENSE_SEATS = 100000;

function generateRandomLicenseCode(tier: LicensePackageDoc['tier']): string {
  const prefix =
    tier === 'custom'
      ? 'CUSTOM'
      : normalizeCoreTierId(tier) === 'plus'
      ? 'PLUS'
      : normalizeCoreTierId(tier) === 'pro'
      ? 'PRO'
      : normalizeCoreTierId(tier) === 'ultra'
      ? 'ULTRA'
      : 'ENT';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

export const SuperAdminLicenseModal: React.FC<SuperAdminLicenseModalProps> = ({
  isOpen,
  config,
  editingLicense,
  onClose,
  onSaved,
  notify,
}) => {
  const effectiveTiers = getEffectivePackageTiers(config);
  const proDefaultSeats =
    effectiveTiers.find((t) => t.id === 'pro')?.maxSeats ?? 6;

  const [licKey, setLicKey] = useState<string>('');
  const [licName, setLicName] = useState<string>('');
  const [licTier, setLicTier] = useState<LicensePackageDoc['tier']>('pro');
  const [licSeats, setLicSeats] = useState<string>(String(proDefaultSeats));
  const [licDays, setLicDays] = useState<string>('0');
  const [licNote, setLicNote] = useState<string>('');
  const [licActive, setLicActive] = useState<boolean>(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    if (editingLicense) {
      setLicKey(editingLicense.licenseKey);
      setLicName(editingLicense.packageName);
      setLicTier(
        editingLicense.tier === 'custom'
          ? 'custom'
          : normalizeCoreTierId(editingLicense.tier)
      );
      setLicSeats(String(editingLicense.maxSeats));
      setLicNote(editingLicense.customerNote || '');
      setLicActive(editingLicense.isActive);
      if (editingLicense.expiresAt) {
        const remainingDays = Math.max(
          0,
          Math.ceil(
            (new Date(editingLicense.expiresAt).getTime() - Date.now()) / 86400000
          )
        );
        setLicDays(String(remainingDays));
      } else {
        setLicDays('0');
      }
    } else {
      setLicKey('');
      setLicName('');
      setLicTier('pro');
      setLicSeats(String(proDefaultSeats));
      setLicDays('0');
      setLicNote('');
      setLicActive(true);
    }
  }, [isOpen, editingLicense, proDefaultSeats]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKey = licKey.trim().toUpperCase();
    if (cleanKey.length < 3) {
      setFormError('กรุณาระบุรหัสคูปองอย่างน้อย 3 ตัวอักษร (เช่น PRO-6, ULTRA-10)');
      return;
    }

    const parsedSeats = Number.parseInt(licSeats.replace(/,/g, ''), 10);
    if (
      !Number.isInteger(parsedSeats) ||
      parsedSeats < 1 ||
      parsedSeats > MAX_LICENSE_SEATS
    ) {
      setFormError(
        `จำนวนที่นั่งต้องเป็นเลขจำนวนเต็มระหว่าง 1 – ${MAX_LICENSE_SEATS.toLocaleString()}`
      );
      return;
    }

    const parsedDays = Number.parseInt(licDays || '0', 10);
    if (!Number.isInteger(parsedDays) || parsedDays < 0 || parsedDays > 3650) {
      setFormError('อายุแพ็กเกจต้องอยู่ระหว่าง 0 – 3,650 วัน (0 = ไม่จำกัด)');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    try {
      const expiresAt =
        parsedDays > 0
          ? new Date(Date.now() + parsedDays * 86400000).toISOString()
          : undefined;

      const saved = await upsertLicensePackageByAdmin({
        licenseKey: cleanKey,
        packageName: licName.trim() || `แพ็กเกจ ${cleanKey}`,
        tier: licTier,
        maxSeats: parsedSeats,
        customerNote: licNote.trim(),
        isActive: licActive,
        expiresAt,
      });

      notify(
        'success',
        `${editingLicense ? 'อัปเดต' : 'สร้าง'}คูปอง ${saved.licenseKey} (${saved.maxSeats.toLocaleString()} ที่นั่ง) เรียบร้อยแล้ว`
      );
      onSaved(saved);
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกรหัสคูปองได้'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      title={editingLicense ? `แก้ไขคูปอง ${editingLicense.licenseKey}` : 'สร้างรหัสคูปองแพ็กเกจ'}
      icon={<KeyRound className="w-4 h-4" />}
      maxWidth="lg"
      className="!bg-white !bg-none !border-slate-200 !text-slate-900"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            {formError}
          </div>
        )}

        <div className="space-y-1">
          <label
            htmlFor="modal-license-key"
            className="text-xs font-semibold text-slate-700 block"
          >
            รหัสคูปอง (License Key)
          </label>
          <div className="flex gap-2">
            <input
              id="modal-license-key"
              type="text"
              disabled={Boolean(editingLicense) || isSubmitting}
              value={licKey}
              onChange={(e) => setLicKey(e.target.value.toUpperCase())}
              placeholder="เช่น PRO-6, ULTRA-10, ENT-20"
              className="flex-1 px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-900 disabled:opacity-60"
            />
            {!editingLicense && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setLicKey(generateRandomLicenseCode(licTier))}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                title="สุ่มรหัสคูปอง"
              >
                <Dices className="w-3.5 h-3.5" />
                <span>สุ่มรหัส</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="modal-license-name"
            className="text-xs font-semibold text-slate-700 block"
          >
            ชื่อแพ็กเกจ
          </label>
          <input
            id="modal-license-name"
            type="text"
            disabled={isSubmitting}
            value={licName}
            onChange={(e) => setLicName(e.target.value)}
            placeholder="เช่น แพ็กเกจร้านบอร์ดเกม 50 ที่นั่ง"
            className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label
              htmlFor="modal-license-tier"
              className="text-xs font-semibold text-slate-700 block"
            >
              ระดับแพ็กเกจ
            </label>
            <select
              id="modal-license-tier"
              disabled={isSubmitting}
              value={licTier}
              onChange={(e) => {
                const val = e.target.value as LicensePackageDoc['tier'];
                setLicTier(val);
                if (!editingLicense && val !== 'custom') {
                  const matched = effectiveTiers.find((t) => t.id === val);
                  if (matched) {
                    setLicSeats(String(matched.maxSeats));
                  }
                }
              }}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-900"
            >
              {effectiveTiers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.maxSeats.toLocaleString()} ที่นั่ง)
                </option>
              ))}
              <option value="custom">กำหนดเอง (สูงสุด 100,000)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="modal-license-seats"
              className="text-xs font-semibold text-slate-700 block"
            >
              จำนวนที่นั่งสูงสุด
            </label>
            <input
              id="modal-license-seats"
              type="number"
              min={1}
              max={MAX_LICENSE_SEATS}
              disabled={isSubmitting}
              value={licSeats}
              onChange={(e) => setLicSeats(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono tabular-nums text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label
              htmlFor="modal-license-days"
              className="text-xs font-semibold text-slate-700 block"
            >
              อายุใช้งาน (วัน · 0 = ไม่จำกัด)
            </label>
            <input
              id="modal-license-days"
              type="number"
              min={0}
              max={3650}
              disabled={isSubmitting}
              value={licDays}
              onChange={(e) => setLicDays(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono tabular-nums text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="modal-license-note"
              className="text-xs font-semibold text-slate-700 block"
            >
              หมายเหตุลูกค้า
            </label>
            <input
              id="modal-license-note"
              type="text"
              disabled={isSubmitting}
              value={licNote}
              onChange={(e) => setLicNote(e.target.value)}
              placeholder="ชื่อร้าน / ชื่อลูกค้า"
              className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
          <button
            type="button"
            role="switch"
            aria-checked={licActive}
            disabled={isSubmitting}
            onClick={() => setLicActive((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              licActive
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-slate-100 border border-slate-200 text-slate-600'
            }`}
          >
            {licActive ? 'สถานะ: เปิดใช้งาน' : 'สถานะ: ปิดใช้งาน'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingLicense ? 'บันทึกการแก้ไข' : 'สร้างคูปอง'}</span>
            </button>
          </div>
        </div>
      </form>
    </BaseModal>
  );
};
