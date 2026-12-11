import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  CommercialConfigDoc,
  PRIMARY_SUPER_ADMIN_EMAIL,
  updateCommercialConfig,
  updateSuperAdminPinOnServer,
} from '../../firebase/commercialService';
import { SuperAdminAuditLogTab } from './SuperAdminAuditLogTab';
import { SuperAdminFirestoreMigrationCard } from './SuperAdminFirestoreMigrationCard';
import { SuperAdminMaintenanceCard } from './SuperAdminMaintenanceCard';

interface SuperAdminSystemAndAuditTabProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
  onTotalCountChange: (total: number) => void;
  refreshTrigger: number;
  onConfigUpdated?: (nextConfig: CommercialConfigDoc) => void;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SuperAdminSystemAndAuditTab: React.FC<
  SuperAdminSystemAndAuditTabProps
> = ({ config, notify, onTotalCountChange, refreshTrigger, onConfigUpdated }) => {
  const prefersReducedMotion = useReducedMotion();

  const [newAdminPin, setNewAdminPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [isSavingPin, setIsSavingPin] = useState<boolean>(false);

  const [newAdminEmail, setNewAdminEmail] = useState<string>('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isAddingEmail, setIsAddingEmail] = useState<boolean>(false);
  const [confirmRemoveEmail, setConfirmRemoveEmail] = useState<string | null>(
    null
  );
  const [removingEmail, setRemovingEmail] = useState<string | null>(null);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedPin = newAdminPin.trim();
    if (!trimmedPin) {
      setPinError('กรุณากรอกรหัส PIN ใหม่');
      return;
    }
    if (trimmedPin.length < 4 && !config.pinManagedByEnv) {
      setPinError('รหัส PIN ต้องมีอย่างน้อย 4 ตัวอักษร');
      return;
    }

    setPinError(null);
    setIsSavingPin(true);
    try {
      await updateSuperAdminPinOnServer(trimmedPin);
      setNewAdminPin('');
      setShowPin(false);
      notify('success', 'อัปเดตรหัส PIN สำรองสำหรับ Super Admin เรียบร้อยแล้ว');
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนรหัส PIN ได้'
      );
    } finally {
      setIsSavingPin(false);
    }
  };

  const handleAddAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newAdminEmail.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setEmailError('กรุณากรอกรูปแบบอีเมลให้ถูกต้อง');
      return;
    }
    if ((config.adminEmails || []).includes(clean)) {
      setEmailError('อีเมลนี้อยู่ในรายชื่อแอดมินแล้ว');
      return;
    }

    setEmailError(null);
    setIsAddingEmail(true);
    try {
      const nextList = Array.from(
        new Set([...(config.adminEmails || []), clean])
      );
      await updateCommercialConfig({ adminEmails: nextList });
      setNewAdminEmail('');
      notify('success', `เพิ่มสิทธิ์ Super Admin ให้ ${clean} แล้ว`);
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถเพิ่มอีเมลแอดมินได้'
      );
    } finally {
      setIsAddingEmail(false);
    }
  };

  const handleConfirmRemoveAdminEmail = async (targetEmail: string) => {
    if (targetEmail === PRIMARY_SUPER_ADMIN_EMAIL) {
      notify('error', 'ไม่สามารถลบอีเมลเจ้าของระบบหลักได้');
      return;
    }
    setRemovingEmail(targetEmail);
    try {
      const nextList = (config.adminEmails || []).filter(
        (email) => email !== targetEmail
      );
      await updateCommercialConfig({ adminEmails: nextList });
      setConfirmRemoveEmail(null);
      notify('success', `ลบสิทธิ์แอดมินของ ${targetEmail} เรียบร้อยแล้ว`);
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถลบอีเมลแอดมินได้'
      );
    } finally {
      setRemovingEmail(null);
    }
  };

  const adminList = config.adminEmails?.length
    ? config.adminEmails
    : [PRIMARY_SUPER_ADMIN_EMAIL];

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
      transition={{ duration: 0.2, ease: SMOOTH_EASE }}
      className="space-y-6"
    >
      {/* Server Maintenance Mode Control */}
      <SuperAdminMaintenanceCard
        config={config}
        notify={notify}
        onConfigUpdated={onConfigUpdated}
      />

      {/* Top Row: Admin Security (PIN + Super Admin Email Whitelist) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Admin PIN Configuration */}
        <form
          onSubmit={handleSavePin}
          className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">
              รหัส PIN ความปลอดภัยสำหรับ Super Admin
            </h2>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="sys-pin"
              className="text-xs font-semibold text-slate-700 block"
            >
              กำหนดรหัส PIN ใหม่ (4–32 ตัวอักษร)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <input
                  id="sys-pin"
                  type={showPin ? 'text' : 'password'}
                  disabled={Boolean(config.pinManagedByEnv) || isSavingPin}
                  value={newAdminPin}
                  onChange={(e) => {
                    setNewAdminPin(e.target.value.slice(0, 32));
                    if (pinError) setPinError(null);
                  }}
                  placeholder={
                    config.pinManagedByEnv
                      ? 'ควบคุมผ่าน SUPER_ADMIN_PIN บนเซิร์ฟเวอร์'
                      : 'กรอกรหัส PIN ใหม่...'
                  }
                  className={`w-full pl-3.5 pr-10 py-2 rounded-lg bg-slate-50 border font-mono text-xs text-slate-900 focus:outline-none disabled:opacity-60 ${
                    pinError
                      ? 'border-rose-400 focus:border-rose-600'
                      : 'border-slate-300 focus:border-slate-900'
                  }`}
                />
                {!config.pinManagedByEnv && (
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    aria-label={showPin ? 'ซ่อนรหัส PIN' : 'แสดงรหัส PIN'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPin ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={Boolean(config.pinManagedByEnv) || isSavingPin}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isSavingPin && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>บันทึก PIN</span>
              </button>
            </div>
            {pinError && (
              <p className="text-xs text-rose-700 font-medium">{pinError}</p>
            )}
          </div>
        </form>

        {/* Authorized Super Admin Emails */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">
              รายชื่ออีเมล Super Admin ({adminList.length})
            </h2>
          </div>

          <form onSubmit={handleAddAdminEmail} className="space-y-1.5">
            <div className="flex gap-2">
              <input
                type="email"
                disabled={isAddingEmail}
                value={newAdminEmail}
                onChange={(e) => {
                  setNewAdminEmail(e.target.value);
                  if (emailError) setEmailError(null);
                }}
                placeholder="เพิ่มอีเมลแอดมิน..."
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                disabled={isAddingEmail}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAddingEmail ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>เพิ่ม</span>
              </button>
            </div>
            {emailError && (
              <p className="text-xs text-rose-700 font-medium">{emailError}</p>
            )}
          </form>

          <div className="divide-y divide-slate-100 border-t border-slate-200">
            {adminList.map((email) => {
              const isPrimary = email === PRIMARY_SUPER_ADMIN_EMAIL;
              const isConfirming = confirmRemoveEmail === email;
              const isRemoving = removingEmail === email;

              return (
                <div
                  key={email}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="font-mono text-slate-900 truncate min-w-0">
                    <span>{email}</span>
                    {isPrimary && (
                      <span className="font-sans text-[11px] font-semibold text-amber-700">
                        {' '}
                        · หลัก
                      </span>
                    )}
                  </div>

                  {!isPrimary &&
                    (isConfirming ? (
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isRemoving}
                          onClick={() => setConfirmRemoveEmail(null)}
                          className="px-2 py-1 rounded border border-slate-300 text-[11px] font-semibold text-slate-700 cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="button"
                          disabled={isRemoving}
                          onClick={() =>
                            void handleConfirmRemoveAdminEmail(email)
                          }
                          className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {isRemoving && (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          )}
                          <span>ยืนยันลบ</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveEmail(email)}
                        className="p-1 rounded text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                        title={`ลบ ${email}`}
                        aria-label={`ลบสิทธิ์แอดมิน ${email}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ))}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Audit Log Viewer */}
      <SuperAdminAuditLogTab onTotalCountChange={onTotalCountChange} />

      {/* Database Migration Card */}
      <SuperAdminFirestoreMigrationCard notify={notify} />
    </motion.div>
  );
};
