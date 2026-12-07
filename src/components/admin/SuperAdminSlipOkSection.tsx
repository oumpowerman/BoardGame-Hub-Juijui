import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Loader2,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  SlipOkAdminSettingsView,
  VerifiedSlipItem,
  fetchAdminSlipOkSettings,
  fetchAdminVerifiedSlipsPaginated,
  updateAdminSlipOkSettings,
} from '../../firebase/commercialService';

interface SuperAdminSlipOkSectionProps {
  notify: (type: 'success' | 'error', text: string) => void;
}

export const SuperAdminSlipOkSection: React.FC<SuperAdminSlipOkSectionProps> = ({
  notify,
}) => {
  const [settings, setSettings] = useState<SlipOkAdminSettingsView | null>(null);
  const [enabled, setEnabled] = useState<boolean>(false);
  const [branchId, setBranchId] = useState<string>('');
  const [apiKeyInput, setApiKeyInput] = useState<string>('');
  const [isLoadingSettings, setIsLoadingSettings] = useState<boolean>(true);
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);

  const [slips, setSlips] = useState<VerifiedSlipItem[]>([]);
  const [totalSlips, setTotalSlips] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [search, setSearch] = useState<string>('');
  const [isLoadingSlips, setIsLoadingSlips] = useState<boolean>(true);
  const [slipsError, setSlipsError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setIsLoadingSettings(true);
    try {
      const view = await fetchAdminSlipOkSettings();
      setSettings(view);
      setEnabled(view.enabled);
      setBranchId(view.branchId);
    } catch {
      // Keep quiet on initial load failure
    } finally {
      setIsLoadingSettings(false);
    }
  }, []);

  const loadSlips = useCallback(
    async (targetPage: number, query: string) => {
      setIsLoadingSlips(true);
      setSlipsError(null);
      try {
        const res = await fetchAdminVerifiedSlipsPaginated({
          page: targetPage,
          pageSize: 10,
          search: query.trim() || undefined,
        });
        setSlips(res.items);
        setTotalSlips(res.totalCount);
        setPage(res.page);
        setTotalPages(res.totalPages);
      } catch (err) {
        setSlipsError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติสลิปได้'
        );
      } finally {
        setIsLoadingSlips(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSlips(1, search);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [search, loadSlips]);

  const handleSaveSlipOk = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      const updated = await updateAdminSlipOkSettings({
        enabled,
        branchId: branchId.trim(),
        apiKey: apiKeyInput.trim() || undefined,
      });
      setSettings(updated);
      setEnabled(updated.enabled);
      setBranchId(updated.branchId);
      setApiKeyInput('');
      notify('success', 'บันทึกการตั้งค่า SlipOK เรียบร้อยแล้ว');
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถบันทึก SlipOK ได้'
      );
    } finally {
      setIsSavingSettings(false);
    }
  };

  return (
    <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT: SlipOK API Settings */}
      <form
        onSubmit={handleSaveSlipOk}
        className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 truncate">
              ตั้งค่าตรวจสลิปอัตโนมัติ (SlipOK)
            </h2>
          </div>
          {settings && (
            <span
              className={`text-[11px] font-bold shrink-0 ${
                settings.enabled && settings.isConfigured
                  ? 'text-emerald-700'
                  : 'text-stone-500'
              }`}
            >
              {settings.enabled && settings.isConfigured
                ? 'พร้อมใช้งาน'
                : 'ยังไม่เปิดใช้'}
            </span>
          )}
        </div>

        {isLoadingSettings ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-9 rounded-lg bg-slate-100" />
            <div className="h-9 rounded-lg bg-slate-100" />
            <div className="h-9 rounded-lg bg-slate-100" />
          </div>
        ) : (
          <div className="space-y-3.5">
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">
                  เปิดระบบตรวจสลิป SlipOK หน้าชำระเงิน
                </div>
                <div className="text-[11px] text-slate-500">
                  ตรวจผ่านแล้วออกคูปองและเปิดสิทธิ์ให้ผู้เล่นทันที
                </div>
              </div>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
              />
            </label>

            <div>
              <label
                htmlFor="slipok-branch"
                className="text-xs font-semibold text-slate-700 block mb-1"
              >
                SlipOK Branch ID
              </label>
              <input
                id="slipok-branch"
                type="text"
                disabled={Boolean(settings?.managedByEnv)}
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                placeholder="เช่น 12345"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:border-slate-900 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="slipok-apikey"
                className="text-xs font-semibold text-slate-700 block mb-1"
              >
                SlipOK API Key (เก็บเฉพาะบนเซิร์ฟเวอร์)
              </label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="slipok-apikey"
                  type="password"
                  disabled={Boolean(settings?.managedByEnv)}
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder={
                    settings?.managedByEnv
                      ? 'ควบคุมผ่าน SLIPOK_API_KEY บนเซิร์ฟเวอร์'
                      : settings?.hasApiKey
                      ? `บันทึกแล้ว (${settings.maskedApiKey}) — เว้นว่างหากไม่เปลี่ยน`
                      : 'กรอก x-authorization API Key จาก SlipOK'
                  }
                  autoComplete="off"
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:border-slate-900 disabled:opacity-60"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isSavingSettings}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isSavingSettings && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>บันทึก SlipOK</span>
              </button>
            </div>
          </div>
        )}
      </form>

      {/* RIGHT: Verified Slips History Ledger (Server JSON) */}
      <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Receipt className="w-4 h-4 text-amber-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 truncate">
              ประวัติสลิปที่ตรวจผ่าน ({totalSlips.toLocaleString()})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหา Ref / คูปอง..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900 w-44 sm:w-52"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadSlips(page, search)}
              aria-label="รีเฟรชประวัติสลิป"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {isLoadingSlips ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-10 rounded-lg bg-slate-100" />
            <div className="h-10 rounded-lg bg-slate-100" />
            <div className="h-10 rounded-lg bg-slate-100" />
          </div>
        ) : slipsError ? (
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {slipsError}
            </span>
            <button
              type="button"
              onClick={() => void loadSlips(page, search)}
              className="px-2.5 py-1 rounded bg-rose-700 text-white font-bold cursor-pointer"
            >
              ลองใหม่
            </button>
          </div>
        ) : slips.length === 0 ? (
          <div className="py-8 text-center space-y-1.5 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <Receipt className="w-6 h-6 text-slate-400 mx-auto" />
            <div className="text-xs font-semibold text-slate-600">
              ยังไม่มีประวัติสลิปที่ตรวจผ่านในระบบ
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 whitespace-nowrap">transRef</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">แพ็กเกจ</th>
                    <th className="py-2.5 px-3 whitespace-nowrap text-right">
                      ยอดโอน
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap">คูปอง</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">เวลา</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {slips.map((slip) => (
                    <tr key={slip.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          {slip.transRef}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">
                        {slip.tierName}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right font-bold text-emerald-700 whitespace-nowrap">
                        {slip.verifiedAmount.toLocaleString()} ฿
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-amber-800 whitespace-nowrap">
                        {slip.issuedLicenseCode}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {new Date(slip.createdAt).toLocaleString('th-TH', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="tabular-nums">
                  หน้า {page} / {totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => void loadSlips(page - 1, search)}
                    aria-label="หน้าก่อนหน้า"
                    className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-100 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => void loadSlips(page + 1, search)}
                    aria-label="หน้าถัดไป"
                    className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-100 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
