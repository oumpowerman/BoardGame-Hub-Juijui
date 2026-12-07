import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Loader2 } from 'lucide-react';
import {
  CommercialConfigDoc,
  updateCommercialConfig,
} from '../../firebase/commercialService';
import { AnimatedCounter } from './AnimatedCounter';
import { SuperAdminActiveSeatsPanel } from './SuperAdminActiveSeatsPanel';

interface SuperAdminOverviewQuotaTabProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
  onSeatsMutated: () => void;
}

const ENTERPRISE_SEAT_PRESETS = [4, 8, 20, 100, 1000, 10000] as const;
const MAX_ENTERPRISE_SEATS = 100000;
const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SuperAdminOverviewQuotaTab: React.FC<
  SuperAdminOverviewQuotaTabProps
> = ({ config, notify, onSeatsMutated }) => {
  const prefersReducedMotion = useReducedMotion();

  const activeSeatCount =
    typeof config.activeSeatCount === 'number'
      ? config.activeSeatCount
      : config.activeSeatUids.length;
  const maxSeats = Math.max(1, config.baseMaxSeats || 4);
  const remainingSeats = Math.max(0, maxSeats - activeSeatCount);
  const utilizationPct = Math.min(100, (activeSeatCount / maxSeats) * 100);

  const [customSeatInput, setCustomSeatInput] = useState<string>(String(maxSeats));
  const [inputError, setInputError] = useState<string | null>(null);
  const [savingAction, setSavingAction] = useState<string | null>(null);

  useEffect(() => {
    setCustomSeatInput(String(maxSeats));
    setInputError(null);
  }, [maxSeats]);

  const parsedCustomSeats = useMemo(() => {
    const cleaned = customSeatInput.replace(/,/g, '').trim();
    if (!cleaned) return null;
    if (!/^\d+$/.test(cleaned)) return NaN;
    return Number.parseInt(cleaned, 10);
  }, [customSeatInput]);

  const customPreviewDelta = useMemo(() => {
    if (
      parsedCustomSeats === null ||
      Number.isNaN(parsedCustomSeats) ||
      parsedCustomSeats < 1 ||
      parsedCustomSeats > MAX_ENTERPRISE_SEATS
    ) {
      return null;
    }
    return parsedCustomSeats - maxSeats;
  }, [parsedCustomSeats, maxSeats]);

  const capacityStatus = useMemo(() => {
    if (!config.enforceGlobalQuota) {
      return {
        label: 'ปิดการกั้นชั่วคราว (ไม่จำกัด)',
        textClass: 'text-slate-600',
        barClass: 'bg-slate-400',
      };
    }
    if (activeSeatCount >= maxSeats) {
      return {
        label: `โควตาเต็มแล้ว · กั้นแอคเคาท์คนที่ ${(maxSeats + 1).toLocaleString()}`,
        textClass: 'text-rose-700',
        barClass: 'bg-rose-600',
      };
    }
    if (utilizationPct >= 80) {
      return {
        label: `ใช้งานหนาแน่น · เหลืออีก ${remainingSeats.toLocaleString()} ที่นั่ง`,
        textClass: 'text-amber-700',
        barClass: 'bg-amber-500',
      };
    }
    return {
      label: `ปกติ · พร้อมรับอีก ${remainingSeats.toLocaleString()} แอคเคาท์`,
      textClass: 'text-emerald-700',
      barClass: 'bg-emerald-600',
    };
  }, [
    config.enforceGlobalQuota,
    activeSeatCount,
    maxSeats,
    utilizationPct,
    remainingSeats,
  ]);

  const handleSaveBaseSeats = async (targetSeats: number) => {
    if (
      !Number.isInteger(targetSeats) ||
      targetSeats < 1 ||
      targetSeats > MAX_ENTERPRISE_SEATS
    ) {
      setInputError(
        `กรุณาระบุจำนวนเต็มระหว่าง 1 ถึง ${MAX_ENTERPRISE_SEATS.toLocaleString()} ที่นั่ง`
      );
      return;
    }

    setInputError(null);
    setSavingAction(`seats:${targetSeats}`);
    try {
      await updateCommercialConfig({ baseMaxSeats: targetSeats });
      setCustomSeatInput(String(targetSeats));
      notify(
        'success',
        `ปรับโควตาที่นั่งพื้นฐานเป็น ${targetSeats.toLocaleString()} แอคเคาท์เรียบร้อยแล้ว`
      );
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกจำนวนโควตาได้'
      );
    } finally {
      setSavingAction(null);
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedCustomSeats === null || Number.isNaN(parsedCustomSeats)) {
      setInputError(
        `กรุณากรอกตัวเลขจำนวนเต็มระหว่าง 1 ถึง ${MAX_ENTERPRISE_SEATS.toLocaleString()}`
      );
      return;
    }
    void handleSaveBaseSeats(parsedCustomSeats);
  };

  const handleToggleEnforceQuota = async () => {
    setSavingAction('toggle:enforce');
    try {
      const nextVal = !config.enforceGlobalQuota;
      await updateCommercialConfig({ enforceGlobalQuota: nextVal });
      notify(
        'success',
        nextVal
          ? `เปิดระบบกั้นโควตา (จำกัด ${maxSeats.toLocaleString()} Active Accounts) แล้ว`
          : 'ปิดการกั้นโควตาชั่วคราว (อนุญาตให้เข้าใช้งานได้ไม่จำกัด)'
      );
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะการกั้นโควตาได้'
      );
    } finally {
      setSavingAction(null);
    }
  };

  const handleToggleExcludeIpad = async () => {
    setSavingAction('toggle:ipad');
    try {
      const nextVal = !config.excludeIpadFromQuota;
      await updateCommercialConfig({ excludeIpadFromQuota: nextVal });
      notify(
        'success',
        nextVal
          ? 'ตั้งค่าไม่นับจอ iPad กลางโต๊ะรวมในโควตาที่นั่งเรียบร้อยแล้ว'
          : 'ตั้งค่านับจอ iPad กลางโต๊ะรวมในโควตาที่นั่งเรียบร้อยแล้ว'
      );
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนการตั้งค่า iPad ได้'
      );
    } finally {
      setSavingAction(null);
    }
  };

  const isAnySaving = Boolean(savingAction);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
      transition={{ duration: 0.22, ease: SMOOTH_EASE }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
    >
      {/* LEFT COLUMN: INTEGRATED QUOTA PROGRESS, PRESETS & POLICY CONTROLS */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, delay: 0.04, ease: SMOOTH_EASE }}
        className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
      >
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              ปรับโควตาที่นั่งพื้นฐาน
            </h2>
            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
              สูงสุด {MAX_ENTERPRISE_SEATS.toLocaleString()}
            </span>
          </div>

          {/* Integrated Utilization Status & Compositor-only GPU Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={`font-semibold truncate ${capacityStatus.textClass}`}>
                {capacityStatus.label}
              </span>
              <span className="font-mono tabular-nums text-slate-600 shrink-0">
                <AnimatedCounter
                  value={utilizationPct}
                  decimals={1}
                  suffix="%"
                  durationMs={480}
                  className="font-bold text-slate-900"
                />
                <span className="text-slate-400"> · </span>
                เหลือ{' '}
                <AnimatedCounter
                  value={remainingSeats}
                  durationMs={480}
                  className="font-semibold text-slate-800"
                />
              </span>
            </div>
            <div className="relative h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <motion.div
                initial={prefersReducedMotion ? false : { scaleX: 0 }}
                animate={{
                  scaleX: Math.max(0, Math.min(1, utilizationPct / 100)),
                }}
                transition={{ duration: 0.5, ease: SMOOTH_EASE }}
                style={{ transformOrigin: '0% 50%' }}
                className={`h-full w-full rounded-full transition-colors duration-200 ${capacityStatus.barClass}`}
              />
            </div>
          </div>
        </div>

          {/* Enterprise Quick Presets */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-600 block">
              เลือกด่วน
            </span>
            <div className="grid grid-cols-3 gap-2">
              {ENTERPRISE_SEAT_PRESETS.map((num) => {
                const isSelected = maxSeats === num;
                const isThisSaving = savingAction === `seats:${num}`;
                return (
                  <motion.button
                    key={num}
                    type="button"
                    disabled={isAnySaving}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                    onClick={() => void handleSaveBaseSeats(num)}
                    className={`py-2.5 px-3 rounded-lg font-mono tabular-nums text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 inline-flex items-center justify-center gap-1.5 ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-300'
                    }`}
                  >
                    {isThisSaving && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    )}
                    <span>{num.toLocaleString()}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Custom Limit Form with Validation & Live Delta */}
          <form onSubmit={handleCustomSubmit} className="space-y-2">
            <label
              htmlFor="enterprise-seat-limit-input"
              className="text-xs font-semibold text-slate-700 block"
            >
              กำหนดจำนวนที่นั่งอิสระ (1 – {MAX_ENTERPRISE_SEATS.toLocaleString()}{' '}
              แอคเคาท์)
            </label>
            <div className="flex gap-2">
              <input
                id="enterprise-seat-limit-input"
                type="text"
                inputMode="numeric"
                value={customSeatInput}
                onChange={(e) => {
                  setCustomSeatInput(e.target.value);
                  if (inputError) setInputError(null);
                }}
                placeholder="เช่น 10000"
                className={`flex-1 min-w-0 px-3.5 py-2 rounded-lg bg-slate-50 border font-mono tabular-nums text-sm font-bold text-slate-900 focus:outline-none transition-colors ${
                  inputError
                    ? 'border-rose-400 focus:border-rose-600'
                    : 'border-slate-300 focus:border-slate-900'
                }`}
              />
              <motion.button
                type="submit"
                disabled={
                  isAnySaving ||
                  parsedCustomSeats === null ||
                  Number.isNaN(parsedCustomSeats) ||
                  parsedCustomSeats === maxSeats
                }
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 transition-colors"
              >
                {savingAction?.startsWith('seats:') && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>บันทึกจำนวน</span>
              </motion.button>
            </div>

            <AnimatePresence mode="wait">
              {inputError ? (
                <motion.p
                  key="seat-err"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className="text-xs text-rose-700 font-medium"
                >
                  {inputError}
                </motion.p>
              ) : customPreviewDelta !== null && customPreviewDelta !== 0 ? (
                <motion.p
                  key="seat-delta"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className={`text-xs font-medium ${
                    parsedCustomSeats !== null &&
                    parsedCustomSeats < activeSeatCount
                      ? 'text-amber-700'
                      : customPreviewDelta > 0
                      ? 'text-emerald-700'
                      : 'text-slate-600'
                  }`}
                >
                  {parsedCustomSeats !== null &&
                  parsedCustomSeats < activeSeatCount
                    ? `หมายเหตุ: โควตาใหม่ (${parsedCustomSeats.toLocaleString()}) ต่ำกว่าผู้ครองที่นั่งปัจจุบัน (${activeSeatCount.toLocaleString()}) คนเดิมยังใช้งานได้ แต่คนใหม่จะเข้าไม่ได้จนกว่าที่นั่งจะว่าง`
                    : customPreviewDelta > 0
                    ? `จะขยายโควตาเพิ่มขึ้น +${customPreviewDelta.toLocaleString()} ที่นั่งทันที`
                    : `จะลดโควตาลง ${Math.abs(customPreviewDelta).toLocaleString()} ที่นั่งทันที`}
                </motion.p>
              ) : null}
            </AnimatePresence>
          </form>

          {/* Policy Toggles */}
          <div className="space-y-3 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between gap-3 py-1">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900">
                  เปิดระบบกั้นโควตาแอคเคาท์ที่เกินกำหนด
                </div>
                <div className="text-[11px] text-slate-500">
                  คนที่ {(maxSeats + 1).toLocaleString()} จะติดหน้าจอกั้นทันทีเมื่อเปิดใช้งาน
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.enforceGlobalQuota}
                disabled={isAnySaving}
                onClick={() => void handleToggleEnforceQuota()}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
                  config.enforceGlobalQuota
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                }`}
              >
                {savingAction === 'toggle:enforce' && (
                  <Loader2 className="w-3 h-3 animate-spin" />
                )}
                <span>
                  {config.enforceGlobalQuota ? 'เปิดกั้นอยู่' : 'ปิดอยู่'}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 py-1">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900">
                  ไม่นับจอ iPad กลางโต๊ะรวมในโควตาที่นั่ง
                </div>
                <div className="text-[11px] text-slate-500">
                  อนุญาตให้จอ iPad กลางโต๊ะเชื่อมต่อร่วมกับผู้เล่นโดยไม่กินโควตา
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.excludeIpadFromQuota}
                disabled={isAnySaving}
                onClick={() => void handleToggleExcludeIpad()}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
                  config.excludeIpadFromQuota
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                }`}
              >
                {savingAction === 'toggle:ipad' && (
                  <Loader2 className="w-3 h-3 animate-spin" />
                )}
                <span>
                  {config.excludeIpadFromQuota ? 'ยกเว้น iPad' : 'นับรวม iPad'}
                </span>
              </button>
            </div>
          </div>
        </motion.section>

        {/* RIGHT COLUMN: SERVER-SIDE PAGINATED ACTIVE SEAT HOLDERS (10,000+ READY) */}
        <SuperAdminActiveSeatsPanel
          config={config}
          activeSeatCount={activeSeatCount}
          maxSeats={maxSeats}
          isParentSaving={isAnySaving}
          notify={notify}
          onSeatsMutated={onSeatsMutated}
        />
    </motion.div>
  );
};
