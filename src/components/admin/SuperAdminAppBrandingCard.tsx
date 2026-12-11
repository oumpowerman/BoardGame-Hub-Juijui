import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Dices,
  Loader2,
  Palette,
  RotateCcw,
  Smartphone,
  Sparkles,
  Upload,
} from 'lucide-react';
import { type CommercialConfigDoc } from '../../firebase/commercialService';
import {
  resetAppBrandingOnServer,
  saveAppBrandingOnServer,
} from '../../services/appBrandingService';
import {
  DEFAULT_PWA_BACKGROUND_COLOR,
  DEFAULT_PWA_SHORT_NAME,
  DEFAULT_PWA_THEME_COLOR,
  buildDefaultAppBrandingMeta,
  resolveAppIconUrl,
  sanitizeHexColor,
  sanitizePwaShortName,
} from '../../types/appBranding';
import {
  type CropStudioSettings,
  type GeneratedIconBundleResult,
  type LoadedCropSourceImage,
  loadImageFileForCrop,
} from '../../utils/appIconCanvasCropper';
import { syncRuntimeAppBranding } from '../../utils/appBrandingRuntime';
import { AppIconCropperModal } from './AppIconCropperModal';

interface SuperAdminAppBrandingCardProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
}

const THEME_SWATCHES = ['#FFFBEB', '#1C1917', '#FFFFFF', '#0F172A', '#92400E'] as const;

export const SuperAdminAppBrandingCard: React.FC<
  SuperAdminAppBrandingCardProps
> = ({ config, notify }) => {
  const prefersReducedMotion = useReducedMotion();
  const branding = config.appBranding || buildDefaultAppBrandingMeta();

  const [pwaShortName, setPwaShortName] = useState<string>(
    branding.pwaShortName || DEFAULT_PWA_SHORT_NAME
  );
  const [pwaThemeColor, setPwaThemeColor] = useState<string>(
    branding.pwaThemeColor || DEFAULT_PWA_THEME_COLOR
  );
  const [pwaBackgroundColor, setPwaBackgroundColor] = useState<string>(
    branding.pwaBackgroundColor || DEFAULT_PWA_BACKGROUND_COLOR
  );

  const [isLoadingFile, setIsLoadingFile] = useState<boolean>(false);
  const [isSavingIcons, setIsSavingIcons] = useState<boolean>(false);
  const [isSavingMeta, setIsSavingMeta] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [cardError, setCardError] = useState<string | null>(null);

  const [cropModalOpen, setCropModalOpen] = useState<boolean>(false);
  const [cropSource, setCropSource] = useState<LoadedCropSourceImage | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPwaShortName(branding.pwaShortName || DEFAULT_PWA_SHORT_NAME);
    setPwaThemeColor(branding.pwaThemeColor || DEFAULT_PWA_THEME_COLOR);
    setPwaBackgroundColor(
      branding.pwaBackgroundColor || DEFAULT_PWA_BACKGROUND_COLOR
    );
  }, [
    branding.pwaShortName,
    branding.pwaThemeColor,
    branding.pwaBackgroundColor,
  ]);

  useEffect(() => {
    return () => {
      cropSource?.dispose();
    };
  }, [cropSource]);

  const cleanShortName = sanitizePwaShortName(
    pwaShortName,
    DEFAULT_PWA_SHORT_NAME
  );
  const cleanThemeColor = sanitizeHexColor(
    pwaThemeColor,
    DEFAULT_PWA_THEME_COLOR
  );
  const cleanBgColor = sanitizeHexColor(
    pwaBackgroundColor,
    DEFAULT_PWA_BACKGROUND_COLOR
  );

  const isMetaDirty =
    cleanShortName !== (branding.pwaShortName || DEFAULT_PWA_SHORT_NAME) ||
    cleanThemeColor !== (branding.pwaThemeColor || DEFAULT_PWA_THEME_COLOR) ||
    cleanBgColor !==
      (branding.pwaBackgroundColor || DEFAULT_PWA_BACKGROUND_COLOR);

  const shortNameTooLong = cleanShortName.length > 12;

  const handleOpenFilePicker = () => {
    setCardError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCardError(null);
    setIsLoadingFile(true);
    try {
      const loaded = await loadImageFileForCrop(file);
      cropSource?.dispose();
      setCropSource(loaded);
      setCropModalOpen(true);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'ไม่สามารถเปิดไฟล์รูปภาพนี้ได้';
      setCardError(message);
      notify('error', message);
    } finally {
      setIsLoadingFile(false);
    }
  };

  const handleCloseCropper = () => {
    setCropModalOpen(false);
    cropSource?.dispose();
    setCropSource(null);
  };

  const handleConfirmCroppedIcons = async (
    bundle: GeneratedIconBundleResult,
    settings: CropStudioSettings
  ) => {
    setIsSavingIcons(true);
    setCardError(null);
    try {
      const nextBg = sanitizeHexColor(settings.backdropColor, cleanBgColor);
      const res = await saveAppBrandingOnServer({
        pwaShortName: cleanShortName,
        pwaThemeColor: cleanThemeColor,
        pwaBackgroundColor: nextBg,
        icons: bundle.icons,
      });
      setPwaBackgroundColor(res.appBranding.pwaBackgroundColor);
      syncRuntimeAppBranding(res.appBranding);
      handleCloseCropper();
      notify(
        'success',
        'อัปเดตไอคอนแอปทั้ง 5 ขนาด (64/180/192/512/Maskable) และ PWA เรียบร้อยแล้ว'
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกไอคอนแอปได้';
      setCardError(message);
      notify('error', message);
      throw err;
    } finally {
      setIsSavingIcons(false);
    }
  };

  const handleSaveMetaOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingMeta(true);
    setCardError(null);
    try {
      const res = await saveAppBrandingOnServer({
        pwaShortName: cleanShortName,
        pwaThemeColor: cleanThemeColor,
        pwaBackgroundColor: cleanBgColor,
      });
      syncRuntimeAppBranding(res.appBranding);
      notify('success', 'บันทึกชื่อสั้นและสีธีม PWA เรียบร้อยแล้ว');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูล PWA ได้';
      setCardError(message);
      notify('error', message);
    } finally {
      setIsSavingMeta(false);
    }
  };

  const handleConfirmReset = async () => {
    setIsResetting(true);
    setCardError(null);
    try {
      const res = await resetAppBrandingOnServer();
      syncRuntimeAppBranding(res.appBranding);
      setConfirmResetOpen(false);
      notify('success', 'รีเซ็ตไอคอนแอปและข้อมูล PWA กลับเป็นค่าเริ่มต้นแล้ว');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'ไม่สามารถรีเซ็ตไอคอนได้';
      setCardError(message);
      notify('error', message);
    } finally {
      setIsResetting(false);
    }
  };

  const icon64Url = resolveAppIconUrl('64', branding);
  const icon180Url = resolveAppIconUrl('180', branding);
  const icon192Url = resolveAppIconUrl('192', branding);
  const iconMaskableUrl = resolveAppIconUrl('maskable-512', branding);

  return (
    <section className="lg:col-span-12 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Smartphone className="w-4 h-4 text-amber-700 shrink-0" />
            <h2 className="text-base font-bold text-slate-900">
              ไอคอนแอป &amp; แบรนด์ติดตั้ง PWA
            </h2>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                branding.hasCustomIcon
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              {branding.hasCustomIcon ? (
                <>
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>กำลังใช้ไอคอนที่กำหนดเอง</span>
                </>
              ) : (
                <span>ค่าเริ่มต้นระบบ (ลูกเต๋า)</span>
              )}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            อัปโหลดรูปเดียวแล้วครอปเพื่อย่อขนาด PNG จริงเป็น 64×64, 180×180, 192×192 และ 512×512 (พร้อม Maskable Safe Zone) อัปเดตทั้งโลโก้ในแอป แท็บเว็บ และตอนติดตั้ง PWA
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
            aria-label="เลือกไฟล์รูปไอคอนแอป"
          />

          <motion.button
            type="button"
            disabled={isLoadingFile || isSavingIcons || isResetting}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            onClick={handleOpenFilePicker}
            className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {isLoadingFile ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Upload className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{branding.hasCustomIcon ? 'เปลี่ยน & ครอปไอคอนใหม่' : 'อัปโหลด & ครอปไอคอน'}</span>
          </motion.button>

          {branding.hasCustomIcon && !confirmResetOpen && (
            <button
              type="button"
              disabled={isResetting}
              onClick={() => setConfirmResetOpen(true)}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>รีเซ็ตค่าเริ่มต้น</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Error Banner */}
      {cardError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-xs text-rose-800"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span className="font-medium break-words">{cardError}</span>
          </div>
          <button
            type="button"
            onClick={() => setCardError(null)}
            className="font-semibold underline shrink-0 cursor-pointer"
          >
            ปิด
          </button>
        </div>
      )}

      {/* 2-Step Reset Confirmation Bar */}
      {confirmResetOpen && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-amber-950">
            ต้องการล้างไอคอนที่อัปโหลด และคืนค่าชื่อสั้น / สีธีม PWA กลับเป็นค่าเริ่มต้นใช่ไหม?
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isResetting}
              onClick={() => setConfirmResetOpen(false)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-100/50 font-semibold text-amber-950 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={isResetting}
              onClick={() => void handleConfirmReset()}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isResetting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>ยืนยันรีเซ็ต</span>
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: PWA Short Name & Theme Metadata Form */}
        <form
          onSubmit={(e) => void handleSaveMetaOnly(e)}
          className="lg:col-span-5 space-y-4"
        >
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="pwa-short-name"
                className="text-xs font-semibold text-slate-700"
              >
                ชื่อย่อใต้ไอคอนตอนติดตั้ง (PWA Short Name)
              </label>
              <span
                className={`text-[11px] font-mono tabular-nums ${
                  shortNameTooLong ? 'text-amber-700 font-semibold' : 'text-slate-400'
                }`}
              >
                {pwaShortName.trim().length}/24
              </span>
            </div>
            <input
              id="pwa-short-name"
              type="text"
              maxLength={24}
              value={pwaShortName}
              onChange={(e) => setPwaShortName(e.target.value)}
              placeholder={DEFAULT_PWA_SHORT_NAME}
              className="w-full px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
            />
            {shortNameTooLong && (
              <p className="text-[11px] text-amber-700 mt-1">
                แนะนำไม่เกิน 12 ตัวอักษร เพื่อไม่ให้ชื่อใต้ไอคอนถูกตัดบนหน้าจอมือถือ
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="pwa-theme-color"
                className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1 mb-1"
              >
                <Palette className="w-3.5 h-3.5 text-slate-500" />
                <span>Theme Color (แถบบนแอป)</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="pwa-theme-color"
                  type="color"
                  value={cleanThemeColor}
                  onChange={(e) => setPwaThemeColor(e.target.value.toUpperCase())}
                  className="w-10 h-9 p-0.5 rounded-lg border border-slate-300 bg-white cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  maxLength={7}
                  value={pwaThemeColor}
                  onChange={(e) => setPwaThemeColor(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono tabular-nums text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pwa-bg-color"
                className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1 mb-1"
              >
                <Sparkles className="w-3.5 h-3.5 text-slate-500" />
                <span>Splash Background</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="pwa-bg-color"
                  type="color"
                  value={cleanBgColor}
                  onChange={(e) =>
                    setPwaBackgroundColor(e.target.value.toUpperCase())
                  }
                  className="w-10 h-9 p-0.5 rounded-lg border border-slate-300 bg-white cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  maxLength={7}
                  value={pwaBackgroundColor}
                  onChange={(e) => setPwaBackgroundColor(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-300 font-mono tabular-nums text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {THEME_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  title={`ใช้สีธีม ${hex}`}
                  aria-label={`ใช้สีธีม ${hex}`}
                  onClick={() => setPwaThemeColor(hex)}
                  className={`w-6 h-6 rounded-md border cursor-pointer ${
                    cleanThemeColor === hex
                      ? 'ring-2 ring-slate-900 ring-offset-1 border-slate-900'
                      : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={!isMetaDirty || isSavingMeta}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-amber-800 hover:bg-amber-900 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {isSavingMeta && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>บันทึกชื่อสั้น &amp; สีธีม</span>
            </button>
          </div>
        </form>

        {/* Right: Multi-Surface Real-Time Preview Strip */}
        <div className="lg:col-span-7 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900">
              พรีวิวการแสดงผลจริงทุกแพลตฟอร์ม
            </span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500">
              64 · 180 · 192 · 512 px
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* 1. Browser Tab */}
            <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-2">
              <div className="text-[11px] font-semibold text-slate-500">
                แท็บเบราว์เซอร์
              </div>
              <div className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-slate-100 border border-slate-200 min-w-0">
                <div className="w-4 h-4 rounded-sm overflow-hidden bg-[#1C1917] text-[#E8CFA0] flex items-center justify-center shrink-0">
                  {branding.hasCustomIcon ? (
                    <img
                      src={icon64Url}
                      alt="Favicon"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Dices className="w-3 h-3" />
                  )}
                </div>
                <span className="text-[10px] font-semibold text-slate-800 truncate">
                  {cleanShortName}
                </span>
              </div>
              <div className="text-[10px] font-mono tabular-nums text-slate-400">
                64×64 px
              </div>
            </div>

            {/* 2. In-App Navbar */}
            <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-2">
              <div className="text-[11px] font-semibold text-slate-500">
                แถบนำทางในแอป
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="w-7 h-7 rounded-lg overflow-hidden bg-[#1C1917] text-[#E8CFA0] border border-[#C8A46B]/40 flex items-center justify-center shrink-0">
                  {branding.hasCustomIcon ? (
                    <img
                      src={icon64Url}
                      alt="In-app badge"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Dices className="w-3.5 h-3.5" />
                  )}
                </div>
                <span className="text-xs font-extrabold text-slate-900 truncate">
                  Boardgame ฮับ
                </span>
              </div>
              <div className="text-[10px] font-mono tabular-nums text-slate-400">
                64×64 px
              </div>
            </div>

            {/* 3. iOS Home Screen */}
            <div className="rounded-lg bg-white border border-slate-200 p-3 flex flex-col items-center text-center space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500 self-start">
                iOS Home
              </div>
              <div className="w-12 h-12 rounded-[12px] overflow-hidden border border-slate-200 shadow-xs bg-slate-100">
                <img
                  src={icon180Url}
                  alt="Apple Touch Icon 180x180"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="text-[10px] font-semibold text-slate-800 truncate max-w-full">
                {cleanShortName}
              </div>
              <div className="text-[10px] font-mono tabular-nums text-slate-400">
                180×180 px
              </div>
            </div>

            {/* 4. Android Maskable + Desktop PWA */}
            <div className="rounded-lg bg-white border border-slate-200 p-3 flex flex-col items-center text-center space-y-1.5">
              <div className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>PWA Maskable</span>
                <span
                  className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                  style={{ backgroundColor: cleanThemeColor }}
                  title={`Theme ${cleanThemeColor}`}
                />
              </div>
              <div className="flex items-center justify-center gap-2">
                <div className="w-11 h-11 rounded-full overflow-hidden border border-slate-200 shadow-xs bg-slate-100">
                  <img
                    src={iconMaskableUrl}
                    alt="Android Maskable 512x512"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={icon192Url}
                    alt="PWA 192x192"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="text-[10px] font-mono tabular-nums text-slate-400">
                192 / 512 px
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Crop & Pixel-Exact Generator Modal */}
      <AppIconCropperModal
        isOpen={cropModalOpen}
        sourceImage={cropSource}
        initialBackdropColor={cleanBgColor}
        isSaving={isSavingIcons}
        onClose={handleCloseCropper}
        onPickAnotherFile={handleOpenFilePicker}
        onConfirmBundle={handleConfirmCroppedIcons}
      />
    </section>
  );
};
