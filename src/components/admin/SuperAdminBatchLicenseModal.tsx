import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  Layers,
  Loader2,
  X,
} from 'lucide-react';
import {
  CommercialConfigDoc,
  LicensePackageDoc,
  generateBatchLicensesByAdmin,
} from '../../firebase/commercialService';
import {
  CorePackageTierId,
  getEffectivePackageTiers,
} from '../../utils/packageEntitlement';
import { downloadAdminCsvFile } from '../../utils/adminCsvExport';

interface SuperAdminBatchLicenseModalProps {
  isOpen: boolean;
  config: CommercialConfigDoc;
  onClose: () => void;
  onGenerated: () => void;
  notify: (type: 'success' | 'error', text: string) => void;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const QUANTITY_PRESETS = [5, 10, 20, 50] as const;

export const SuperAdminBatchLicenseModal: React.FC<
  SuperAdminBatchLicenseModalProps
> = ({ isOpen, config, onClose, onGenerated, notify }) => {
  const prefersReducedMotion = useReducedMotion();
  const tiers = getEffectivePackageTiers(config);

  const [prefix, setPrefix] = useState<string>('PRO-CAFE');
  const [count, setCount] = useState<number>(10);
  const [tier, setTier] = useState<CorePackageTierId>('pro');
  const [maxSeats, setMaxSeats] = useState<number>(
    tiers.find((t) => t.id === 'pro')?.maxSeats || 6
  );
  const [label, setLabel] = useState<string>('แพ็กเกจ Pro (ชุดลูกค้ากลุ่ม)');
  const [expiresDate, setExpiresDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdBatch, setCreatedBatch] = useState<LicensePackageDoc[] | null>(
    null
  );
  const [copiedAll, setCopiedAll] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      setCreatedBatch(null);
      setErrorMsg(null);
      setCopiedAll(false);
    }
  }, [isOpen]);

  const handleSelectTier = (nextTier: CorePackageTierId) => {
    setTier(nextTier);
    const found = tiers.find((t) => t.id === nextTier);
    if (found) {
      setMaxSeats(found.maxSeats);
      setLabel(`แพ็กเกจ ${found.name} (${found.maxSeats} ที่นั่ง)`);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrefix = prefix
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
    if (cleanPrefix.length < 2) {
      setErrorMsg('กรุณาระบุคำนำหน้ารหัสอย่างน้อย 2 ตัวอักษร (A-Z, 0-9)');
      return;
    }
    if (count < 2 || count > 50) {
      setErrorMsg('จำนวนรหัสต่อชุดต้องอยู่ระหว่าง 2 ถึง 50 โค้ด');
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const expiresIso = expiresDate
        ? new Date(`${expiresDate}T23:59:59`).toISOString()
        : null;
      const items = await generateBatchLicensesByAdmin({
        prefix: cleanPrefix,
        count,
        label: label.trim() || `แพ็กเกจ ${tier.toUpperCase()}`,
        tier,
        maxSeats,
        expiresAt: expiresIso,
        notes: notes.trim(),
      });
      setCreatedBatch(items);
      onGenerated();
      notify(
        'success',
        `สร้างคูปองเป็นชุดสำเร็จ ${items.length} รหัส (นำหน้า ${cleanPrefix}-*)`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถสร้างคูปองเป็นชุดได้'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyAllCodes = async () => {
    if (!createdBatch || createdBatch.length === 0) return;
    try {
      await navigator.clipboard.writeText(
        createdBatch.map((c) => c.licenseKey).join('\n')
      );
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      notify('error', 'ไม่สามารถคัดลอกรหัสทั้งหมดได้');
    }
  };

  const handleDownloadBatchCsv = () => {
    if (!createdBatch || createdBatch.length === 0) return;
    downloadAdminCsvFile(
      `tabletopnexus-batch-${prefix.toLowerCase().replace(/[^a-z0-9-]/g, '') || 'coupons'}`,
      ['LicenseKey', 'PackageName', 'Tier', 'MaxSeats', 'ExpiresAt', 'Notes'],
      createdBatch.map((c) => [
        c.licenseKey,
        c.packageName,
        c.tier,
        c.maxSeats,
        c.expiresAt || 'ไม่มีกำหนด',
        c.customerNote || '',
      ])
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/40"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="สร้างคูปองเป็นชุด (Batch Generator)"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 truncate">
                    สร้างคูปองเป็นชุด (Batch 2–50 โค้ด)
                  </h2>
                  <p className="text-[11px] text-slate-500 truncate">
                    สุ่มรหัสไม่ซ้ำอัตโนมัติ พร้อมคัดลอกและดาวน์โหลด CSV ทันที
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="ปิดหน้าต่าง"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdBatch ? (
              <div className="p-5 space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold flex items-center justify-between gap-2">
                  <span>
                    สร้างคูปองใหม่สำเร็จจำนวน{' '}
                    <span className="font-mono tabular-nums">
                      {createdBatch.length}
                    </span>{' '}
                    รหัสแล้ว
                  </span>
                </div>

                <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 space-y-1">
                  {createdBatch.map((item, idx) => (
                    <div
                      key={item.licenseKey}
                      className="flex items-center justify-between py-0.5 border-b border-slate-200/60 last:border-0"
                    >
                      <span className="text-slate-400 tabular-nums w-7">
                        {idx + 1}.
                      </span>
                      <span className="font-bold flex-1">{item.licenseKey}</span>
                      <span className="text-[11px] text-slate-500">
                        {item.maxSeats} ที่นั่ง
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => void handleCopyAllCodes()}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedAll ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedAll ? 'คัดลอกแล้ว' : 'คัดลอกทั้งหมด'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadBatchCsv}
                    className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ดาวน์โหลด CSV</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleGenerate} className="p-5 space-y-4 text-xs">
                {errorMsg && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="batch-prefix"
                      className="font-semibold text-slate-700 block"
                    >
                      คำนำหน้ารหัส (Prefix)
                    </label>
                    <input
                      id="batch-prefix"
                      type="text"
                      maxLength={16}
                      value={prefix}
                      onChange={(e) =>
                        setPrefix(
                          e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '')
                        )
                      }
                      placeholder="เช่น CAFE-PRO"
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="batch-count"
                      className="font-semibold text-slate-700 block"
                    >
                      จำนวนโค้ด (2–50)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="batch-count"
                        type="number"
                        min={2}
                        max={50}
                        value={count}
                        onChange={(e) =>
                          setCount(
                            Math.max(2, Math.min(50, Number(e.target.value) || 2))
                          )
                        }
                        className="w-20 px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono tabular-nums text-slate-900 focus:outline-none focus:border-slate-900"
                      />
                      <div className="flex items-center gap-1">
                        {QUANTITY_PRESETS.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => setCount(q)}
                            className={`px-2 py-1.5 rounded-md font-mono text-[11px] font-semibold cursor-pointer ${
                              count === q
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="batch-tier"
                      className="font-semibold text-slate-700 block"
                    >
                      ระดับแพ็กเกจ
                    </label>
                    <select
                      id="batch-tier"
                      value={tier}
                      onChange={(e) =>
                        handleSelectTier(e.target.value as CorePackageTierId)
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 font-semibold text-slate-900 cursor-pointer"
                    >
                      {tiers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.maxSeats} ที่นั่ง)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="batch-seats"
                      className="font-semibold text-slate-700 block"
                    >
                      โควตาที่นั่งต่อรหัส
                    </label>
                    <input
                      id="batch-seats"
                      type="number"
                      min={1}
                      max={100000}
                      value={maxSeats}
                      onChange={(e) =>
                        setMaxSeats(
                          Math.max(1, Math.min(100000, Number(e.target.value) || 1))
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono tabular-nums text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="batch-label"
                      className="font-semibold text-slate-700 block"
                    >
                      ชื่อชุดคูปอง
                    </label>
                    <input
                      id="batch-label"
                      type="text"
                      maxLength={80}
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="batch-expires"
                      className="font-semibold text-slate-700 block"
                    >
                      วันหมดอายุ (ไม่บังคับ)
                    </label>
                    <input
                      id="batch-expires"
                      type="date"
                      value={expiresDate}
                      onChange={(e) => setExpiresDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="batch-notes"
                    className="font-semibold text-slate-700 block"
                  >
                    หมายเหตุลูกค้า / ร้านค้า (ไม่บังคับ)
                  </label>
                  <input
                    id="batch-notes"
                    type="text"
                    maxLength={200}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="เช่น ล็อตขายร้านบอร์ดเกมสยาม รอบเดือน ธ.ค."
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {isGenerating && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>สร้าง {count} รหัสทันที</span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
