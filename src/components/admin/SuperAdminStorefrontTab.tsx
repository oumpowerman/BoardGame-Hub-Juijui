import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Eye,
  EyeOff,
  ExternalLink,
  Loader2,
  Lock,
  Plus,
  QrCode,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  CommercialConfigDoc,
  PRIMARY_SUPER_ADMIN_EMAIL,
  updateCommercialConfig,
  updateSuperAdminPinOnServer,
} from '../../firebase/commercialService';
import {
  buildPromptPayQrPayload,
  parsePromptPayTarget,
} from '../../utils/promptpayQr';
import { SuperAdminFirestoreMigrationCard } from './SuperAdminFirestoreMigrationCard';
import { SuperAdminHowToPlayCardsEditor } from './SuperAdminHowToPlayCardsEditor';
import { SuperAdminSlipOkSection } from './SuperAdminSlipOkSection';

interface SuperAdminStorefrontTabProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SuperAdminStorefrontTab: React.FC<
  SuperAdminStorefrontTabProps
> = ({ config, notify }) => {
  const prefersReducedMotion = useReducedMotion();

  const [gateHeadline, setGateHeadline] = useState<string>(config.gateHeadline);
  const [gateMessage, setGateMessage] = useState<string>(config.gateMessage);
  const [contactLineId, setContactLineId] = useState<string>(
    config.contactLineId
  );
  const [contactUrl, setContactUrl] = useState<string>(config.contactUrl);
  const [paymentPromptPayId, setPaymentPromptPayId] = useState<string>(
    config.paymentPromptPayId
  );
  const [paymentPromptPayTarget, setPaymentPromptPayTarget] = useState<string>(
    config.paymentPromptPayTarget || ''
  );
  const [paymentPromptPayAccountName, setPaymentPromptPayAccountName] =
    useState<string>(config.paymentPromptPayAccountName || '');
  const [previewQrUrl, setPreviewQrUrl] = useState<string>('');

  const [newAdminPin, setNewAdminPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [isSavingForm, setIsSavingForm] = useState<boolean>(false);

  const [newAdminEmail, setNewAdminEmail] = useState<string>('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isAddingEmail, setIsAddingEmail] = useState<boolean>(false);
  const [confirmRemoveEmail, setConfirmRemoveEmail] = useState<string | null>(
    null
  );
  const [removingEmail, setRemovingEmail] = useState<string | null>(null);

  useEffect(() => {
    setGateHeadline(config.gateHeadline);
    setGateMessage(config.gateMessage);
    setContactLineId(config.contactLineId);
    setContactUrl(config.contactUrl);
    setPaymentPromptPayId(config.paymentPromptPayId);
    setPaymentPromptPayTarget(config.paymentPromptPayTarget || '');
    setPaymentPromptPayAccountName(config.paymentPromptPayAccountName || '');
  }, [config]);

  useEffect(() => {
    let active = true;
    const payload = buildPromptPayQrPayload(paymentPromptPayTarget, 199);
    if (!payload) {
      setPreviewQrUrl('');
      return;
    }
    void QRCode.toDataURL(payload, {
      width: 140,
      margin: 1,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setPreviewQrUrl(url);
      })
      .catch(() => {
        if (active) setPreviewQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [paymentPromptPayTarget]);

  const handleSaveStorefront = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedPin = newAdminPin.trim();
    if (trimmedPin.length > 0 && trimmedPin.length < 4 && !config.pinManagedByEnv) {
      setPinError('รหัส PIN ต้องมีอย่างน้อย 4 ตัวอักษร');
      return;
    }

    const trimmedTarget = paymentPromptPayTarget.trim();
    if (trimmedTarget && !parsePromptPayTarget(trimmedTarget)) {
      notify(
        'error',
        'เลขพร้อมเพย์สำหรับ QR Code ไม่ถูกต้อง (ใช้เบอร์มือถือ 10 หลัก, เลขบัตร 13 หลัก หรือ e-Wallet 15 หลัก)'
      );
      return;
    }

    setPinError(null);
    setIsSavingForm(true);
    try {
      await updateCommercialConfig({
        gateHeadline: gateHeadline.trim().slice(0, 160),
        gateMessage: gateMessage.trim().slice(0, 500),
        contactLineId: contactLineId.trim().slice(0, 80),
        contactUrl: contactUrl.trim().slice(0, 200),
        paymentPromptPayId: paymentPromptPayId.trim().slice(0, 120),
        paymentPromptPayTarget: trimmedTarget,
        paymentPromptPayAccountName: paymentPromptPayAccountName
          .trim()
          .slice(0, 80),
      });
      if (trimmedPin.length >= 4 && !config.pinManagedByEnv) {
        await updateSuperAdminPinOnServer(trimmedPin);
      }
      setNewAdminPin('');
      setShowPin(false);
      notify('success', 'บันทึกการตั้งค่าหน้าร้าน ช่องทางติดต่อ และสิทธิ์แอดมินแล้ว');
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าได้'
      );
    } finally {
      setIsSavingForm(false);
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
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
    >
      {/* LEFT: Storefront, Contact & Admin PIN Form */}
      <form
        onSubmit={handleSaveStorefront}
        className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
      >
        <h2 className="text-base font-bold text-slate-900">
          ข้อความหน้าจอกั้นและช่องทางติดต่อ
        </h2>

        <div className="space-y-3.5">
          <div>
            <label
              htmlFor="sf-headline"
              className="text-xs font-semibold text-slate-700 block mb-1"
            >
              หัวข้อหน้าจอกั้นโควตา
            </label>
            <input
              id="sf-headline"
              type="text"
              maxLength={160}
              value={gateHeadline}
              onChange={(e) => setGateHeadline(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="sf-message"
              className="text-xs font-semibold text-slate-700 block mb-1"
            >
              ข้อความแนะนำการอัปเกรด
            </label>
            <textarea
              id="sf-message"
              rows={3}
              maxLength={500}
              value={gateMessage}
              onChange={(e) => setGateMessage(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sf-line"
                className="text-xs font-semibold text-slate-700 block mb-1"
              >
                LINE ID
              </label>
              <input
                id="sf-line"
                type="text"
                maxLength={80}
                value={contactLineId}
                onChange={(e) => setContactLineId(e.target.value)}
                placeholder="@tabletopnexus"
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="sf-url"
                className="text-xs font-semibold text-slate-700 block mb-1"
              >
                ลิงก์ติดต่อ / สั่งซื้อ (URL)
              </label>
              <input
                id="sf-url"
                type="url"
                maxLength={200}
                value={contactUrl}
                onChange={(e) => setContactUrl(e.target.value)}
                placeholder="https://line.me/R/ti/p/@tabletopnexus"
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <QrCode className="w-4 h-4 text-amber-700" />
              <span>ตั้งค่า PromptPay QR Code อัตโนมัติ</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-8 space-y-2.5">
                <div>
                  <label
                    htmlFor="sf-promptpay-target"
                    className="text-xs font-semibold text-slate-700 block mb-1"
                  >
                    เบอร์พร้อมเพย์ / เลขบัตร 13 หลัก (สำหรับสร้าง QR)
                  </label>
                  <input
                    id="sf-promptpay-target"
                    type="text"
                    maxLength={20}
                    value={paymentPromptPayTarget}
                    onChange={(e) => setPaymentPromptPayTarget(e.target.value)}
                    placeholder="เช่น 0812345678"
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sf-promptpay-name"
                    className="text-xs font-semibold text-slate-700 block mb-1"
                  >
                    ชื่อบัญชีผู้รับพร้อมเพย์
                  </label>
                  <input
                    id="sf-promptpay-name"
                    type="text"
                    maxLength={80}
                    value={paymentPromptPayAccountName}
                    onChange={(e) =>
                      setPaymentPromptPayAccountName(e.target.value)
                    }
                    placeholder="เช่น TabletopNexus Studio"
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="sm:col-span-4 flex flex-col items-center justify-center p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                {previewQrUrl ? (
                  <>
                    <img
                      src={previewQrUrl}
                      alt="PromptPay QR Preview"
                      className="w-24 h-24 rounded-lg bg-white p-1 border border-slate-200"
                    />
                    <span className="text-[10px] font-mono text-slate-500 mt-1">
                      พรีวิว QR (199 ฿)
                    </span>
                  </>
                ) : (
                  <div className="w-24 h-24 flex flex-col items-center justify-center text-center text-[10px] text-slate-400">
                    <QrCode className="w-6 h-6 mb-1" />
                    <span>ใส่เลขเพื่อดู QR</span>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="sf-promptpay"
                className="text-xs font-semibold text-slate-700 block mb-1"
              >
                ข้อความพร้อมเพย์สำรอง (กรณีไม่ใช้ QR)
              </label>
              <input
                id="sf-promptpay"
                type="text"
                maxLength={120}
                value={paymentPromptPayId}
                onChange={(e) => setPaymentPromptPayId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Admin PIN Update */}
        <div className="pt-4 border-t border-slate-200 space-y-2">
          <label
            htmlFor="sf-pin"
            className="text-xs font-semibold text-slate-700 block"
          >
            เปลี่ยนรหัส PIN สำรอง Super Admin (เว้นว่างหากไม่เปลี่ยน)
          </label>
          <div className="relative">
            <input
              id="sf-pin"
              type={showPin ? 'text' : 'password'}
              disabled={Boolean(config.pinManagedByEnv) || isSavingForm}
              value={newAdminPin}
              onChange={(e) => {
                setNewAdminPin(e.target.value.slice(0, 32));
                if (pinError) setPinError(null);
              }}
              placeholder={
                config.pinManagedByEnv
                  ? 'ควบคุมผ่าน SUPER_ADMIN_PIN บนเซิร์ฟเวอร์'
                  : 'รหัส PIN ใหม่อย่างน้อย 4 ตัวอักษร'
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
          {pinError && (
            <p className="text-xs text-rose-700 font-medium">{pinError}</p>
          )}
        </div>

        <div className="pt-1 flex justify-end">
          <motion.button
            type="submit"
            disabled={isSavingForm}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-xs inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
          >
            {isSavingForm && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>บันทึกการตั้งค่า</span>
          </motion.button>
        </div>
      </form>

      {/* RIGHT: Live Gate Preview + Authorized Admin Emails */}
      <div className="lg:col-span-5 space-y-6">
        {/* Live 5th-Account Gate Screen Preview */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900">
              พรีวิวหน้าจอกั้นคนที่ {(config.baseMaxSeats + 1).toLocaleString()}
            </span>
            <span className="text-[11px] text-slate-500">อัปเดตสดขณะพิมพ์</span>
          </div>

          <div className="rounded-xl bg-slate-900 text-white p-5 space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-sm font-bold leading-snug break-words">
                  {gateHeadline.trim() || 'โควตาที่นั่งแพ็กเกจเต็มแล้ว'}
                </div>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed break-words">
                  {gateMessage.trim() ||
                    'กรุณากรอกรหัสคูปองแพ็กเกจหรือติดต่อแอดมินเพื่อขยายโควตา'}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-1 text-[11px] text-slate-300">
              {contactLineId.trim() && (
                <div>
                  <span className="text-slate-400">LINE: </span>
                  <span className="font-mono font-semibold text-white">
                    {contactLineId.trim()}
                  </span>
                </div>
              )}
              {paymentPromptPayId.trim() && (
                <div className="break-words">
                  <span className="text-slate-400">ชำระเงิน: </span>
                  <span className="text-white">{paymentPromptPayId.trim()}</span>
                </div>
              )}
              {contactUrl.trim() && (
                <div className="inline-flex items-center gap-1 text-amber-300 font-medium pt-0.5 truncate max-w-full">
                  <ExternalLink className="w-3 h-3 shrink-0" />
                  <span className="truncate font-mono">{contactUrl.trim()}</span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Authorized Super Admin Emails */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">
              อีเมล Super Admin ({adminList.length})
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

      {/* SLIPOK AUTO-VERIFY & VERIFIED SLIPS FILE LEDGER */}
      <SuperAdminSlipOkSection notify={notify} />

      {/* LANDING PAGE HOW-TO-PLAY MEDIA CAROUSEL MANAGER */}
      <SuperAdminHowToPlayCardsEditor config={config} notify={notify} />

      {/* BOTTOM FULL-WIDTH: Database Management & Firestore -> Supabase Smart Merge Migration */}
      <SuperAdminFirestoreMigrationCard notify={notify} />
    </motion.div>
  );
};
