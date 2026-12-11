import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Crown,
  ExternalLink,
  KeyRound,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserMinus,
  Users,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { UserProfile } from '../../firebase/userService';
import {
  CommercialConfigDoc,
  SeatQuotaEvaluationResult,
  redeemLicenseKeyForUser,
  releaseSeatFromQuota,
  setQuotaGroupLeader,
} from '../../firebase/commercialService';
import {
  CorePackageTierId,
  getEffectivePackageTiers,
  normalizeCoreTierId,
  resolveUserPackageTier,
} from '../../utils/packageEntitlement';
import { PLAYABLE_GAME_SLUGS } from '../../config/gameSlugs';

export interface LockedGameUpgradeContext {
  gameTitle: string;
  requiredTierName: string;
}

interface PackageSeatManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  config: CommercialConfigDoc;
  quotaStatus: SeatQuotaEvaluationResult;
  isSuperAdmin: boolean;
  onUserUpdated: (profile: UserProfile) => void;
  onOpenAdminDashboard?: () => void;
  lockedGameContext?: LockedGameUpgradeContext | null;
  onJoinRoomByCode?: (code: string) => Promise<void> | void;
}

const TIER_CARD_STYLES: Record<CorePackageTierId, string> = {
  plus: 'bg-amber-50/70 border-amber-200',
  pro: 'bg-sky-50/70 border-sky-200',
  ultra: 'bg-violet-50/70 border-violet-200',
  enterprise: 'bg-emerald-50/70 border-emerald-200',
};

const TIER_ACCENT_TEXT: Record<CorePackageTierId, string> = {
  plus: 'text-amber-900',
  pro: 'text-sky-900',
  ultra: 'text-violet-900',
  enterprise: 'text-emerald-900',
};

export const PackageSeatManagerModal: React.FC<
  PackageSeatManagerModalProps
> = ({
  isOpen,
  onClose,
  currentUser,
  config,
  quotaStatus,
  isSuperAdmin,
  onUserUpdated,
  onOpenAdminDashboard,
  lockedGameContext = null,
  onJoinRoomByCode,
}) => {
  const [licenseInput, setLicenseInput] = useState<string>(
    currentUser.licenseKey || ''
  );
  const [friendRoomCodeInput, setFriendRoomCodeInput] = useState<string>('');
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [showSeatList, setShowSeatList] = useState<boolean>(!lockedGameContext);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    setFriendRoomCodeInput('');
    setLicenseInput(currentUser.licenseKey || '');
    setShowSeatList(!lockedGameContext);
  }, [isOpen, lockedGameContext, currentUser.licenseKey]);

  const handleJoinFriendRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendRoomCodeInput.trim().toUpperCase();
    if (cleaned.length !== 4 || !onJoinRoomByCode) return;
    setIsBusy(true);
    setStatusMsg(null);
    try {
      await onJoinRoomByCode(cleaned);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ไม่พบห้องรหัสนี้ กรุณาตรวจสอบรหัส 4 หลักอีกครั้ง',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const effectiveTiers = getEffectivePackageTiers(config);
  const resolvedTier = resolveUserPackageTier(currentUser, config, isSuperAdmin);
  const currentCoreTierId = normalizeCoreTierId(currentUser.packageTier);
  const totalPlayableGames = PLAYABLE_GAME_SLUGS.length;
  const unlockedGameCount = resolvedTier.allowAllGames
    ? totalPlayableGames
    : resolvedTier.allowedGames.length;

  const canManageSeats = isSuperAdmin || quotaStatus.isCurrentUserLeader;
  const activeLicenseKey =
    quotaStatus.scope === 'license'
      ? quotaStatus.licenseDoc?.licenseKey
      : undefined;

  const handleReleaseSeat = async (targetUid: string, targetName: string) => {
    setIsBusy(true);
    setStatusMsg(null);
    try {
      await releaseSeatFromQuota(targetUid, activeLicenseKey);
      setStatusMsg({
        type: 'success',
        text: `ถอดที่นั่งของ "${targetName}" เรียบร้อยแล้ว เพื่อนคนใหม่สามารถเข้าแทนที่นั่งว่างได้ทันที`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'ไม่สามารถถอดที่นั่งได้ในขณะนี้',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleTransferLeader = async (
    targetUid: string,
    targetName: string
  ) => {
    setIsBusy(true);
    setStatusMsg(null);
    try {
      await setQuotaGroupLeader(targetUid, activeLicenseKey);
      setStatusMsg({
        type: 'success',
        text: `ตั้ง "${targetName}" เป็นหัวหน้ากลุ่มแพ็กเกจเรียบร้อยแล้ว`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'ไม่สามารถโอนสิทธิ์หัวหน้ากลุ่มได้',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleRedeemKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licenseInput.trim()) return;
    setIsBusy(true);
    setStatusMsg(null);
    try {
      const { license, updatedUser } = await redeemLicenseKeyForUser(
        currentUser,
        licenseInput
      );
      onUserUpdated(updatedUser);
      setStatusMsg({
        type: 'success',
        text: `อัปเกรดเป็นแพ็กเกจ "${license.packageName}" (สูงสุด ${license.maxSeats.toLocaleString()} ที่นั่ง) สำเร็จแล้ว`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'รหัสแพ็กเกจไม่ถูกต้อง',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const modalTitle = lockedGameContext
    ? `ปลดล็อกเกม ${lockedGameContext.gameTitle}`
    : `แพ็กเกจ & สิทธิ์ที่นั่ง (${resolvedTier.name})`;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      icon={
        lockedGameContext ? (
          <Lock className="w-4 h-4 text-amber-700" />
        ) : (
          <Sparkles className="w-4 h-4 text-amber-700" />
        )
      }
      maxWidth="2xl"
      className="!bg-white !bg-none !border-slate-200 !text-slate-900"
    >
      <div className="space-y-5">
        {/* Contextual Banner + Direct 4-Digit Friend Room Join when triggered from a locked game card */}
        {lockedGameContext && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-3">
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold">
                  เกม “{lockedGameContext.gameTitle}” เปิดให้สร้างห้องเองตั้งแต่แพ็กเกจ{' '}
                  {lockedGameContext.requiredTierName} ขึ้นไป
                </div>
                <div className="text-amber-800">
                  หากเพื่อนที่มีแพ็กเกจ {lockedGameContext.requiredTierName} / Ultra เปิดห้องไว้แล้ว
                  กรอกรหัสห้อง 4 หลักด้านล่างเพื่อเข้าเล่นในห้องของเพื่อนได้ทันทีโดยไม่ต้องใช้คูปองตัวเอง!
                </div>
              </div>
            </div>

            {onJoinRoomByCode && (
              <form
                onSubmit={(e) => void handleJoinFriendRoomSubmit(e)}
                className="p-2.5 rounded-xl bg-white border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <KeyRound className="w-4 h-4 text-amber-700 shrink-0" />
                  <span className="font-extrabold text-slate-900 truncate">
                    มีรหัสห้อง 4 หลักจากโฮสต์เพื่อน?
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    value={friendRoomCodeInput}
                    onChange={(e) =>
                      setFriendRoomCodeInput(
                        e.target.value.replace(/[^0-9]/g, '')
                      )
                    }
                    placeholder="รหัส 4 หลัก"
                    className="w-28 min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-50/70 border border-amber-300 text-center font-mono font-black text-sm tracking-widest text-slate-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={friendRoomCodeInput.trim().length !== 4 || isBusy}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-extrabold text-xs cursor-pointer shrink-0"
                  >
                    เข้าห้องเพื่อนทันที
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Current Plan Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-slate-600">แพ็กเกจปัจจุบัน:</span>
            <span className="font-bold text-slate-900">
              {isSuperAdmin ? 'Super Admin (ปลดล็อกทั้งหมด)' : resolvedTier.name}
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono tabular-nums text-[11px] text-slate-600">
            <span>
              ปลดล็อก {unlockedGameCount}/{totalPlayableGames} เกม
            </span>
            <span>·</span>
            <span>
              โควตา {quotaStatus.currentSeats}/{quotaStatus.maxSeats} ที่นั่ง
            </span>
          </div>
        </div>

        {/* Feedback Banner */}
        {statusMsg && (
          <div
            className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              statusMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* 4-Tier Package Comparison Grid */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-800">
            เปรียบเทียบแพ็กเกจทั้ง 4 ระดับ (ยึดสิทธิ์ตามโฮสต์ที่สร้างห้อง)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {effectiveTiers.map((tier) => {
              const coreId = normalizeCoreTierId(tier.id);
              const isCurrent = !isSuperAdmin && currentCoreTierId === coreId;
              const isRecommendedForLock = Boolean(
                lockedGameContext &&
                  tier.name.toLowerCase() ===
                    lockedGameContext.requiredTierName.toLowerCase()
              );
              const gamesCount = tier.allowAllGames
                ? totalPlayableGames
                : tier.allowedGames.length;

              return (
                <div
                  key={tier.id}
                  className={`p-3.5 rounded-xl border transition-colors ${
                    TIER_CARD_STYLES[coreId]
                  } ${
                    isRecommendedForLock
                      ? 'ring-2 ring-amber-400 shadow-xs'
                      : isCurrent
                      ? 'ring-2 ring-slate-900/20'
                      : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-bold flex items-center gap-1.5 ${TIER_ACCENT_TEXT[coreId]}`}
                      >
                        <span>{tier.name}</span>
                        {isCurrent && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/90 text-slate-800 border border-slate-200">
                            ใช้อยู่
                          </span>
                        )}
                        {isRecommendedForLock && !isCurrent && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500 text-white">
                            แนะนำ
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        {tier.description}
                      </div>
                    </div>
                    <div className="text-xs font-bold font-mono tabular-nums text-slate-900 whitespace-nowrap shrink-0">
                      {tier.priceLabel}
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-black/5 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-700">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3 text-slate-500" />
                      สูงสุด {tier.maxSeats.toLocaleString()} คน/ห้อง
                    </span>
                    <span className="font-semibold">
                      {tier.allowAllGames
                        ? `ครบทุกเกม (${totalPlayableGames}/${totalPlayableGames})`
                        : `${gamesCount}/${totalPlayableGames} เกม`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Redeem License Key Box */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <KeyRound className="w-4 h-4 text-amber-600" />
            <span>กรอกรหัสคูปองแพ็กเกจ (License Key) เพื่อปลดล็อกทันที</span>
          </div>

          <form onSubmit={handleRedeemKey} className="flex gap-2">
            <input
              type="text"
              value={licenseInput}
              onChange={(e) => setLicenseInput(e.target.value.toUpperCase())}
              placeholder="กรอกรหัส เช่น PRO-6, ULTRA-10, ENT-20"
              className="flex-1 px-3 py-2 rounded-lg bg-white border border-slate-300 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:border-slate-900"
            />
            <button
              type="submit"
              disabled={isBusy}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-xs cursor-pointer shrink-0 whitespace-nowrap"
            >
              ใช้รหัสคูปอง
            </button>
          </form>

          {(config.contactLineId ||
            config.contactUrl ||
            config.paymentPromptPayId) && (
            <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <div className="flex flex-wrap items-center gap-2">
                {config.contactLineId && (
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                    LINE: <strong className="font-mono">{config.contactLineId}</strong>
                  </span>
                )}
                {config.paymentPromptPayId && (
                  <span className="text-slate-500">· {config.paymentPromptPayId}</span>
                )}
              </div>
              {config.contactUrl && /^https?:\/\//i.test(config.contactUrl.trim()) && (
                <a
                  href={config.contactUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline whitespace-nowrap"
                >
                  <span>ติดต่อแอดมิน</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Collapsible Active Seats Manager (Progressive Disclosure) */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <button
            type="button"
            aria-expanded={showSeatList}
            onClick={() => setShowSeatList((v) => !v)}
            className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-100/80 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span>
                จัดการรายชื่อผู้ครองที่นั่งในแพ็กเกจ ({quotaStatus.currentSeats}/
                {quotaStatus.maxSeats})
              </span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${
                showSeatList ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showSeatList && (
            <div className="p-3.5 space-y-2 bg-white border-t border-slate-200">
              <div className="text-[11px] text-slate-500">
                {canManageSeats
                  ? 'คุณสามารถถอดชื่อเพื่อสลับเพื่อนคนใหม่เข้าโควตาได้'
                  : 'คุณสามารถคืนที่นั่งของตัวเองได้'}
              </div>

              {quotaStatus.activeMembers.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                  ยังไม่มีผู้เล่นครองที่นั่งในแพ็กเกจนี้
                </div>
              ) : (
                quotaStatus.activeMembers.map((member, index) => {
                  const isMe = member.uid === currentUser.uid;
                  const canKickThisMember = canManageSeats || isMe;

                  return (
                    <div
                      key={member.uid}
                      className="px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono tabular-nums text-[11px] font-bold text-slate-400">
                          #{index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                            <span>{member.name}</span>
                            {isMe && (
                              <span className="text-[10px] font-semibold text-sky-700">
                                (คุณ)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {member.isLeader
                              ? 'หัวหน้ากลุ่มแพ็กเกจ'
                              : 'ใช้งานอยู่ในโควตา'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canManageSeats && !member.isLeader && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleTransferLeader(member.uid, member.name)
                            }
                            className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold cursor-pointer"
                          >
                            ตั้งหัวหน้า
                          </button>
                        )}

                        {canKickThisMember && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleReleaseSeat(member.uid, member.name)
                            }
                            className="px-2.5 py-1 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserMinus className="w-3 h-3" />
                            <span>{isMe ? 'คืนที่นั่ง' : 'ถอดออก'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Super Admin Shortcut */}
        {isSuperAdmin && onOpenAdminDashboard && (
          <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
              <div className="text-xs min-w-0">
                <strong className="font-bold text-indigo-950 block">
                  สิทธิ์ Super Admin เปิดอยู่
                </strong>
                <span className="text-indigo-700">
                  ปรับแพ็กเกจ ล็อก/ปลดล็อกเกม และออกคูปองได้ใน Dashboard
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdminDashboard();
              }}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>เปิด Dashboard</span>
            </button>
          </div>
        )}
      </div>
    </BaseModal>
  );
};
