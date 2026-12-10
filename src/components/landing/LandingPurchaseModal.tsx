import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  MessageCircle,
  QrCode,
  Upload,
} from 'lucide-react';
import { PLAYABLE_GAME_SLUGS } from '../../config/gameSlugs';
import {
  CommercialConfigDoc,
  verifyPaymentSlipWithSlipOk,
} from '../../firebase/commercialService';
import {
  CorePackageTierId,
  getEffectivePackageTiers,
  normalizeCoreTierId,
} from '../../utils/packageEntitlement';
import {
  buildPromptPayQrPayload,
  parsePriceAmountFromLabel,
  parsePromptPayTarget,
} from '../../utils/promptpayQr';
import { compressSlipImageFile } from '../../utils/slipImageCompressor';
import { BaseModal } from '../ui/BaseModal';
import { AnimatedPriceText, CountUpNumber } from './LandingMotionPrimitives';
import { TierCrestSvg } from './PricingSvgPrimitives';

export type PaidPackageTierId = Exclude<CorePackageTierId, 'plus'>;

interface LandingPurchaseModalProps {
  isOpen: boolean;
  selectedTierId: PaidPackageTierId;
  config: CommercialConfigDoc;
  onSelectTierId: (tierId: PaidPackageTierId) => void;
  onClose: () => void;
  onSubmitCouponAndLogin: (couponCode: string) => void;
  onStartFreeInstead: () => void;
}

interface PaidTierPalette {
  accentBar: string;
  headerBg: string;
  panelBorder: string;
  selectedTab: string;
  submitBtn: string;
  statAccent: string;
}

const PAID_TIER_PALETTES: Record<PaidPackageTierId, PaidTierPalette> = {
  pro: {
    accentBar: 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-400',
    headerBg: 'bg-gradient-to-r from-amber-50 via-orange-50/80 to-white',
    panelBorder: 'border-amber-300/90',
    selectedTab:
      'bg-gradient-to-br from-amber-600 to-orange-600 text-white border-amber-700 shadow-sm',
    submitBtn:
      'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white shadow-sm',
    statAccent: 'text-amber-700',
  },
  ultra: {
    accentBar: 'bg-gradient-to-r from-rose-500 via-amber-500 to-violet-500',
    headerBg: 'bg-gradient-to-r from-rose-50 via-amber-50/85 to-violet-50/60',
    panelBorder: 'border-rose-200',
    selectedTab:
      'bg-gradient-to-br from-rose-600 via-amber-600 to-orange-500 text-white border-rose-700 shadow-sm',
    submitBtn:
      'bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white shadow-sm',
    statAccent: 'text-rose-700',
  },
  enterprise: {
    accentBar: 'bg-gradient-to-r from-indigo-500 via-sky-500 to-amber-400',
    headerBg: 'bg-gradient-to-r from-indigo-50 via-sky-50/80 to-amber-50/40',
    panelBorder: 'border-indigo-200',
    selectedTab:
      'bg-gradient-to-br from-indigo-600 to-sky-600 text-white border-indigo-700 shadow-sm',
    submitBtn:
      'bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white shadow-sm',
    statAccent: 'text-indigo-700',
  },
};

const PAID_TIER_IDS: PaidPackageTierId[] = ['pro', 'ultra', 'enterprise'];

export const LandingPurchaseModal: React.FC<LandingPurchaseModalProps> = ({
  isOpen,
  selectedTierId,
  config,
  onSelectTierId,
  onClose,
  onSubmitCouponAndLogin,
  onStartFreeInstead,
}) => {
  const [copiedField, setCopiedField] = useState<
    'promptpay' | 'line' | 'coupon' | null
  >(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isVerifyingSlip, setIsVerifyingSlip] = useState(false);
  const [slipError, setSlipError] = useState<string | null>(null);
  const [verifiedCoupon, setVerifiedCoupon] = useState<{
    code: string;
    transRef: string;
    amount: number;
    autoActivated: boolean;
  } | null>(null);

  const paidTiers = useMemo(() => {
    const all = getEffectivePackageTiers(config);
    return all.filter((t) =>
      PAID_TIER_IDS.includes(normalizeCoreTierId(t.id) as PaidPackageTierId)
    );
  }, [config]);

  const activeTier = useMemo(() => {
    return (
      paidTiers.find((t) => normalizeCoreTierId(t.id) === selectedTierId) ||
      paidTiers[0]
    );
  }, [paidTiers, selectedTierId]);

  const activeCoreId: PaidPackageTierId = activeTier
    ? (normalizeCoreTierId(activeTier.id) as PaidPackageTierId)
    : 'ultra';
  const palette = PAID_TIER_PALETTES[activeCoreId] || PAID_TIER_PALETTES.ultra;

  const totalGames = PLAYABLE_GAME_SLUGS.length;
  const unlockedGamesCount = activeTier
    ? activeTier.allowAllGames
      ? totalGames
      : PLAYABLE_GAME_SLUGS.filter((slug) =>
          (activeTier.allowedGames || []).includes(slug)
        ).length
    : 0;

  const expectedAmount = activeTier
    ? parsePriceAmountFromLabel(activeTier.priceLabel)
    : 0;

  const parsedPromptPay = useMemo(() => {
    return (
      parsePromptPayTarget(config.paymentPromptPayTarget) ||
      parsePromptPayTarget(config.paymentPromptPayId)
    );
  }, [config.paymentPromptPayTarget, config.paymentPromptPayId]);

  const emvPayload = useMemo(() => {
    if (!parsedPromptPay) return null;
    return buildPromptPayQrPayload(parsedPromptPay.normalized, expectedAmount);
  }, [parsedPromptPay, expectedAmount]);

  useEffect(() => {
    let active = true;
    if (!isOpen || !emvPayload) {
      setQrDataUrl('');
      return;
    }
    void QRCode.toDataURL(emvPayload, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, emvPayload]);

  useEffect(() => {
    setSlipError(null);
    setVerifiedCoupon(null);
  }, [selectedTierId, isOpen]);

  const promptPayFallbackText = config.paymentPromptPayId?.trim() || '';
  const lineIdValue = config.contactLineId?.trim() || '';
  const safeExternalContactUrl = /^https?:\/\//i.test(
    (config.contactUrl || '').trim()
  )
    ? config.contactUrl.trim()
    : '';

  const handleCopy = async (
    text: string,
    field: 'promptpay' | 'line' | 'coupon'
  ) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2200);
    } catch {
      // Clipboard API may be blocked in restricted iframe; ignore silently
    }
  };

  const handleSlipFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!/^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(file.type)) {
      setSlipError('รองรับเฉพาะไฟล์รูปสลิป JPG, PNG หรือ WEBP');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setSlipError('ไฟล์รูปมีขนาดใหญ่เกิน 15 MB กรุณาเลือกไฟล์ที่เล็กลง');
      return;
    }

    setSlipError(null);
    setVerifiedCoupon(null);
    setIsVerifyingSlip(true);

    try {
      const compressed = await compressSlipImageFile(file);
      if (compressed.compressedBytes > 4 * 1024 * 1024) {
        setSlipError('ไม่สามารถบีบอัดไฟล์รูปให้อยู่ในขนาดที่รองรับได้ กรุณาแคปภาพใหม่');
        return;
      }

      const res = await verifyPaymentSlipWithSlipOk({
        tierId: activeCoreId,
        imageDataUrl: compressed.dataUrl,
        mimeType: compressed.mimeType,
      });

      if (!res.ok || !res.licenseCode) {
        setSlipError(res.message || 'ตรวจสอบสลิปไม่สำเร็จ');
        return;
      }

      setVerifiedCoupon({
        code: res.licenseCode,
        transRef: res.transRef || '',
        amount: res.amount || expectedAmount,
        autoActivated: Boolean(res.autoActivated),
      });
      setCouponInput(res.licenseCode);
    } catch (err) {
      setSlipError(
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดระหว่างตรวจสอบสลิป'
      );
    } finally {
      setIsVerifyingSlip(false);
    }
  };

  const handleCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = couponInput.trim().toUpperCase().replace(/\s+/g, '');
    if (cleaned.length < 4) {
      setCouponError('กรอกรหัสคูปองอย่างน้อย 4 ตัวอักษร');
      return;
    }
    setCouponError(null);
    onSubmitCouponAndLogin(cleaned);
  };

  if (!activeTier) return null;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="sm:max-w-xl"
      ariaLabelledBy="purchase-modal-title"
      accentBarClass={palette.accentBar}
      headerClassName={palette.headerBg}
      panelBorderClass={palette.panelBorder}
      headerLeading={
        <TierCrestSvg
          tierId={activeCoreId}
          isActive={true}
          isRecommended={activeCoreId === 'ultra'}
        />
      }
      title={`แพ็กเกจ ${activeTier.name}`}
      subtitle={`${activeTier.priceLabel} · ${activeTier.maxSeats} ที่นั่ง · ${unlockedGamesCount}/${totalGames} เกม`}
      footer={
        <>
          <button
            type="button"
            onClick={onStartFreeInstead}
            className="text-xs font-semibold text-stone-600 hover:text-emerald-700 cursor-pointer whitespace-nowrap"
          >
            ทดลองเล่น Plus ฟรี
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-stone-600 hover:text-slate-900 hover:bg-stone-100 cursor-pointer whitespace-nowrap"
          >
            ปิด
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        {/* Tier Switcher */}
        <div className="grid grid-cols-3 gap-2">
          {paidTiers.map((tier) => {
            const id = normalizeCoreTierId(tier.id) as PaidPackageTierId;
            const isSelected = id === selectedTierId;
            const tierPalette = PAID_TIER_PALETTES[id];
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => onSelectTierId(id)}
                className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                  isSelected
                    ? tierPalette.selectedTab
                    : 'bg-white text-slate-800 border-stone-200 hover:border-stone-400'
                }`}
              >
                <div className="text-xs font-extrabold">{tier.name}</div>
                <div
                  className={`text-xs font-mono tabular-nums mt-0.5 ${
                    isSelected ? 'text-white/90' : 'text-stone-500'
                  }`}
                >
                  {tier.priceLabel}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Tier Compact Stat Strip */}
        <div className="grid grid-cols-3 divide-x divide-stone-200/80 bg-white border border-stone-200/90 rounded-xl p-2.5 text-center shadow-2xs">
          <div className="px-2">
            <div className="text-[11px] text-stone-500 font-medium">ราคา</div>
            <div className="text-sm font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
              <AnimatedPriceText
                key={`price-${activeTier.id}`}
                label={activeTier.priceLabel}
                durationMs={420}
              />
            </div>
          </div>
          <div className="px-2">
            <div className="text-[11px] text-stone-500 font-medium">
              ที่นั่ง
            </div>
            <div className="text-sm font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
              <CountUpNumber
                key={`seats-${activeTier.id}`}
                to={activeTier.maxSeats}
                suffix=" คน"
                durationMs={420}
                useLocale={false}
              />
            </div>
          </div>
          <div className="px-2">
            <div className="text-[11px] text-stone-500 font-medium">คลังเกม</div>
            <div
              className={`text-sm font-extrabold font-mono tabular-nums mt-0.5 ${palette.statAccent}`}
            >
              <CountUpNumber
                key={`games-${activeTier.id}`}
                to={unlockedGamesCount}
                suffix={`/${totalGames} เกม`}
                durationMs={420}
                useLocale={false}
              />
            </div>
          </div>
        </div>

        {/* Step 1: Real EMVCo PromptPay QR Code */}
        <div className="bg-gradient-to-r from-amber-50/80 to-white border border-amber-200/90 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
              <QrCode className="w-4 h-4 text-amber-700 shrink-0" />
              <span>1. สแกนพร้อมเพย์</span>
            </div>
            {expectedAmount > 0 && (
              <span className="text-xs font-mono font-extrabold text-amber-900 tabular-nums">
                ยอดโอน {expectedAmount.toLocaleString()} บาท
              </span>
            )}
          </div>

          {parsedPromptPay && qrDataUrl ? (
            <div className="flex flex-col sm:flex-row items-center gap-3.5 bg-white border border-amber-200/80 rounded-xl p-3">
              <div className="shrink-0 p-2 rounded-xl bg-white border border-slate-200 shadow-2xs flex flex-col items-center">
                <div className="text-[10px] font-extrabold tracking-wider text-sky-900 uppercase mb-1">
                  PromptPay
                </div>
                <img
                  src={qrDataUrl}
                  alt={`PromptPay QR ${expectedAmount} บาท`}
                  className="w-32 h-32 object-contain"
                />
              </div>

              <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
                {config.paymentPromptPayAccountName?.trim() && (
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {config.paymentPromptPayAccountName.trim()}
                  </div>
                )}
                <div className="font-mono text-sm font-extrabold text-slate-900 tabular-nums">
                  {parsedPromptPay.displayText}
                </div>
                <div className="text-[11px] text-stone-500">
                  สแกนจ่ายผ่านแอปธนาคารได้ทันที ยอดถูกล็อกอัตโนมัติ
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(parsedPromptPay.normalized, 'promptpay')
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 hover:text-amber-950 cursor-pointer pt-0.5"
                >
                  {copiedField === 'promptpay' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span className="text-emerald-700">คัดลอกเลขแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>คัดลอกเลขพร้อมเพย์</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-amber-200/70 rounded-lg px-3 py-2.5">
              <span className="font-mono text-xs sm:text-sm font-bold text-slate-900 select-all">
                {promptPayFallbackText || 'ติดต่อรับเลขพร้อมเพย์ทาง LINE'}
              </span>
              {promptPayFallbackText && (
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(promptPayFallbackText, 'promptpay')
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 hover:text-amber-950 cursor-pointer whitespace-nowrap"
                >
                  {copiedField === 'promptpay' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span className="text-emerald-700">คัดลอกแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>คัดลอก</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Step 2: SlipOK Instant Verify Upload OR LINE Fallback */}
        {config.slipOkEnabled ? (
          <div className="bg-gradient-to-r from-emerald-50/80 to-white border border-emerald-200/90 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
                <Upload className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>2. อัปโหลดสลิปเปิดสิทธิ์ทันที (SlipOK)</span>
              </div>
              {safeExternalContactUrl && (
                <a
                  href={safeExternalContactUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 whitespace-nowrap"
                >
                  แจ้งทาง LINE
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleSlipFileChange}
              className="hidden"
            />

            {verifiedCoupon ? (
              <div className="bg-emerald-100/80 border border-emerald-300 rounded-xl p-3 text-emerald-950 space-y-2.5">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold">
                      {verifiedCoupon.autoActivated
                        ? 'เปิดใช้งานแพ็กเกจให้บัญชีของคุณทันทีแล้ว!'
                        : 'ตรวจสลิปผ่าน! รับรหัสคูปองของคุณ'}
                    </div>
                    <div className="text-[11px] text-emerald-800 font-mono tabular-nums truncate">
                      Ref: {verifiedCoupon.transRef} ·{' '}
                      {verifiedCoupon.amount.toLocaleString()} ฿
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-emerald-200 rounded-lg px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-stone-500">
                      รหัสคูปอง (คัดลอกไว้แชร์เพื่อนในกลุ่มได้)
                    </div>
                    <div className="font-mono text-sm font-extrabold tracking-wider text-slate-900 select-all">
                      {verifiedCoupon.code}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopy(verifiedCoupon.code, 'coupon')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      {copiedField === 'coupon' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          <span>คัดลอกแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>คัดลอกรหัส</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSubmitCouponAndLogin(verifiedCoupon.code)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      {verifiedCoupon.autoActivated
                        ? 'เข้าเล่นเลย'
                        : 'เข้าสู่ระบบเปิดสิทธิ์'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={isVerifyingSlip}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-dashed border-emerald-400/90 bg-white hover:bg-emerald-50/60 disabled:opacity-60 flex items-center justify-center gap-2 text-xs font-bold text-emerald-900 cursor-pointer"
              >
                {isVerifyingSlip ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                    <span>กำลังบีบอัดและตรวจสอบสลิป...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-emerald-700" />
                    <span>เลือกรูปสลิปโอนเงิน ({expectedAmount.toLocaleString()} บาท)</span>
                  </>
                )}
              </button>
            )}

            {slipError && (
              <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{slipError}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-gradient-to-r from-emerald-50/75 to-white border border-emerald-200/90 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
              <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>2. ส่งสลิปทาง LINE รับคูปอง</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-emerald-200/70 rounded-lg px-3 py-2">
              <span className="font-mono text-sm font-bold text-slate-900 select-all">
                {lineIdValue || 'ติดต่อผู้ดูแลระบบ'}
              </span>
              <div className="flex items-center gap-3">
                {lineIdValue && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(lineIdValue, 'line')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                  >
                    {copiedField === 'line' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span className="text-emerald-700">คัดลอกแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>คัดลอก</span>
                      </>
                    )}
                  </button>
                )}
                {safeExternalContactUrl && (
                  <a
                    href={safeExternalContactUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 whitespace-nowrap"
                  >
                    เปิดแชท
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Coupon Code */}
        <form
          onSubmit={handleCouponSubmit}
          className="bg-gradient-to-r from-violet-50/65 via-white to-amber-50/55 border border-violet-200/90 rounded-xl p-3.5 space-y-2"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <KeyRound className="w-4 h-4 text-violet-700 shrink-0" />
            <span>3. กรอกรหัสคูปองเปิดสิทธิ์ทันที</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => {
                setCouponInput(e.target.value);
                if (couponError) setCouponError(null);
              }}
              placeholder="ULTRA-8899-ABCD"
              autoComplete="off"
              className="flex-1 px-3 py-2 rounded-lg border border-stone-300 bg-white font-mono text-sm uppercase tracking-wider text-slate-900 placeholder:text-stone-400 focus:outline-none focus:border-violet-600"
            />
            <button
              type="submit"
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${palette.submitBtn}`}
            >
              ใช้คูปอง
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          {couponError && (
            <p className="text-xs font-semibold text-rose-700">{couponError}</p>
          )}
        </form>
      </div>
    </BaseModal>
  );
};
