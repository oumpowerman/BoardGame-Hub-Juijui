import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ExternalLink,
  Loader2,
  Palette,
  QrCode,
  Receipt,
  ShieldAlert,
  Store,
  Video,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  CommercialConfigDoc,
  updateCommercialConfig,
} from '../../firebase/commercialService';
import {
  buildPromptPayQrPayload,
  parsePromptPayTarget,
} from '../../utils/promptpayQr';
import { sanitizeHowToPlayCards } from '../../utils/howToPlayMedia';
import { SuperAdminAppBrandingCard } from './SuperAdminAppBrandingCard';
import { SuperAdminHowToPlayCardsEditor } from './SuperAdminHowToPlayCardsEditor';
import { SuperAdminSlipOkSection } from './SuperAdminSlipOkSection';
import { SuperAdminGameVideosCard } from './SuperAdminGameVideosCard';

export type StorefrontSubTabId = 'storefront' | 'slips' | 'branding' | 'videos';

interface SuperAdminStorefrontTabProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
  initialSubTab?: StorefrontSubTabId;
  subTabTrigger?: number;
}

const SMOOTH_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SuperAdminStorefrontTab: React.FC<
  SuperAdminStorefrontTabProps
> = ({ config, notify, initialSubTab = 'storefront', subTabTrigger = 0 }) => {
  const prefersReducedMotion = useReducedMotion();
  const [activeSubTab, setActiveSubTab] =
    useState<StorefrontSubTabId>(initialSubTab);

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
  const [isSavingForm, setIsSavingForm] = useState<boolean>(false);

  useEffect(() => {
    setActiveSubTab(initialSubTab);
  }, [initialSubTab, subTabTrigger]);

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
    const trimmedTarget = paymentPromptPayTarget.trim();
    if (trimmedTarget && !parsePromptPayTarget(trimmedTarget)) {
      notify(
        'error',
        'เลขพร้อมเพย์สำหรับ QR Code ไม่ถูกต้อง (ใช้เบอร์มือถือ 10 หลัก, เลขบัตร 13 หลัก หรือ e-Wallet 15 หลัก)'
      );
      return;
    }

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
      notify('success', 'บันทึกการตั้งค่าหน้าร้าน ช่องทางติดต่อ และพร้อมเพย์เรียบร้อยแล้ว');
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าได้'
      );
    } finally {
      setIsSavingForm(false);
    }
  };

  const isPromptPayQrReady = Boolean(
    parsePromptPayTarget(paymentPromptPayTarget.trim())
  );
  const howToPlayCardCount = sanitizeHowToPlayCards(
    config.howToPlayCards
  ).length;

  const subTabs: Array<{
    id: StorefrontSubTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    statusText: string;
    statusToneClass: string;
  }> = [
    {
      id: 'storefront',
      label: 'หน้าร้าน & พร้อมเพย์',
      icon: Store,
      statusText: isPromptPayQrReady ? 'QR พร้อมใช้' : 'ยังไม่ตั้ง QR',
      statusToneClass: isPromptPayQrReady
        ? 'text-emerald-700'
        : 'text-slate-400',
    },
    {
      id: 'slips',
      label: 'สลิป & SlipOK',
      icon: Receipt,
      statusText: config.slipOkEnabled ? 'เปิดอยู่' : 'ปิดอยู่',
      statusToneClass: config.slipOkEnabled
        ? 'text-emerald-700'
        : 'text-slate-400',
    },
    {
      id: 'branding',
      label: 'แบรนด์ & วิธีเล่น',
      icon: Palette,
      statusText: `${howToPlayCardCount.toLocaleString()} การ์ด`,
      statusToneClass: 'text-slate-500 font-mono tabular-nums',
    },
    {
      id: 'videos',
      label: 'วิดีโอสอนเล่นเกม',
      icon: Video,
      statusText: `${Object.keys(config.gameTutorialVideos || {}).filter((k) => Boolean(config.gameTutorialVideos?.[k])).length} เกม`,
      statusToneClass: 'text-amber-700 font-mono tabular-nums',
    },
  ];

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -10 }}
      transition={{ duration: 0.2, ease: SMOOTH_EASE }}
      className="space-y-5 min-w-0"
    >
      {/* Enterprise Underline Sub-Tab Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 px-3 sm:px-5 pt-1.5">
        <div
          role="tablist"
          aria-label="หมวดหมู่การตั้งค่าหน้าร้านและสลิป"
          className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 overflow-x-auto"
        >
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`storefront-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`storefront-panel-${tab.id}`}
                onClick={() => setActiveSubTab(tab.id)}
                className={`relative min-h-[44px] px-3 sm:px-4 py-2.5 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 rounded-t-lg ${
                  isActive
                    ? 'text-slate-950'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-slate-900' : 'text-slate-400'
                  }`}
                />
                <span>{tab.label}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className={`text-[11px] font-medium ${tab.statusToneClass}`}>
                  {tab.statusText}
                </span>

                {isActive && (
                  <motion.span
                    layoutId="storefront-subtab-underline"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 0.18, ease: SMOOTH_EASE }
                    }
                    className="absolute inset-x-0 -bottom-px h-0.5 bg-slate-900 rounded-full"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Sub-Tab Viewport */}
      <AnimatePresence mode="wait">
        {activeSubTab === 'storefront' && (
          <motion.div
            key="subtab-storefront"
            id="storefront-panel-storefront"
            role="tabpanel"
            aria-labelledby="storefront-tab-storefront"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* LEFT: Storefront, Contact & PromptPay Form */}
            <form
              onSubmit={handleSaveStorefront}
              className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
            >
        <h2 className="text-base font-bold text-slate-900">
          ข้อความแนะนำอัปเกรดแพ็กเกจ & ช่องทางรับชำระเงิน
        </h2>

        <div className="space-y-3.5">
          <div>
            <label
              htmlFor="sf-headline"
              className="text-xs font-semibold text-slate-700 block mb-1"
            >
              หัวข้อแจ้งเตือนอัปเกรดแพ็กเกจ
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

        <div className="pt-1 flex justify-end">
          <motion.button
            type="submit"
            disabled={isSavingForm}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-xs inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {isSavingForm && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>บันทึกการตั้งค่าหน้าร้าน</span>
          </motion.button>
        </div>
      </form>

      {/* RIGHT: Live Upgrade Card Preview */}
      <div className="lg:col-span-5 space-y-6">
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900">
              พรีวิวข้อความแจ้งเตือนอัปเกรดแพ็กเกจ
            </span>
            <span className="text-[11px] text-slate-500">อัปเดตสดขณะพิมพ์</span>
          </div>

          <div className="rounded-xl bg-slate-900 text-white p-5 space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-sm font-bold leading-snug break-words">
                  {gateHeadline.trim() || 'โควตาแพ็กเกจเต็มแล้ว'}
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
      </div>
          </motion.div>
        )}

        {activeSubTab === 'slips' && (
          <motion.div
            key="subtab-slips"
            id="storefront-panel-slips"
            role="tabpanel"
            aria-labelledby="storefront-tab-slips"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* SLIPOK AUTO-VERIFY & VERIFIED SLIPS FILE LEDGER */}
            <SuperAdminSlipOkSection notify={notify} />
          </motion.div>
        )}

        {activeSubTab === 'branding' && (
          <motion.div
            key="subtab-branding"
            id="storefront-panel-branding"
            role="tabpanel"
            aria-labelledby="storefront-tab-branding"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* BRAND ICON & PWA INSTALL STUDIO */}
            <SuperAdminAppBrandingCard config={config} notify={notify} />

            {/* LANDING PAGE HOW-TO-PLAY MEDIA CAROUSEL MANAGER */}
            <SuperAdminHowToPlayCardsEditor config={config} notify={notify} />
          </motion.div>
        )}

        {activeSubTab === 'videos' && (
          <motion.div
            key="subtab-videos"
            id="storefront-panel-videos"
            role="tabpanel"
            aria-labelledby="storefront-tab-videos"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* GAME TUTORIAL VIDEOS MANAGER (GOOGLE DRIVE, YOUTUBE, DIRECT) */}
            <SuperAdminGameVideosCard config={config} notify={notify} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
