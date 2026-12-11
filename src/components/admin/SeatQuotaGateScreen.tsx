import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ShieldAlert,
  KeyRound,
  Users,
  Crown,
  Sparkles,
  LogOut,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  CreditCard,
  Lock,
} from 'lucide-react';
import {
  UserProfile,
  RoomInviteDoc,
  registerOrUpdateUserProfile,
} from '../../firebase/userService';
import {
  CommercialConfigDoc,
  SeatQuotaEvaluationResult,
  parsePricingTiers,
  redeemLicenseKeyForUser,
  verifySuperAdminEmailAndPin,
} from '../../firebase/commercialService';
import {
  signInWithGoogleOAuth,
  signInWithLegacyGooglePopup,
} from '../../firebase/config';
import { loadBrowserSupabaseConfig } from '../../services/supabaseBrowserClient';
import { exchangeEnterpriseSession } from '../../services/enterpriseAuthSession';

interface SeatQuotaGateScreenProps {
  currentUser: UserProfile;
  config: CommercialConfigDoc;
  quotaStatus: SeatQuotaEvaluationResult;
  onUserUpdated: (profile: UserProfile) => void;
  onRecheckQuota: () => Promise<void>;
  onSignOut: () => void;
  roomInvites?: RoomInviteDoc[];
  onJoinRoomByCode?: (code: string) => Promise<void> | void;
  onAcceptRoomInvite?: (invite: RoomInviteDoc) => Promise<void> | void;
}

export const SeatQuotaGateScreen: React.FC<SeatQuotaGateScreenProps> = ({
  currentUser,
  config,
  quotaStatus,
  onUserUpdated,
  onRecheckQuota,
  onSignOut,
  roomInvites = [],
  onJoinRoomByCode,
  onAcceptRoomInvite,
}) => {
  const [licenseInput, setLicenseInput] = useState<string>(
    currentUser.licenseKey || ''
  );
  const [isRedeeming, setIsRedeeming] = useState<boolean>(false);
  const [isRechecking, setIsRechecking] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Admin Emergency Unlock Drawer
  const [showAdminUnlock, setShowAdminUnlock] = useState<boolean>(false);
  const [adminEmail, setAdminEmail] = useState<string>('');
  const [adminPin, setAdminPin] = useState<string>('');
  const [isAdminLoggingIn, setIsAdminLoggingIn] = useState<boolean>(false);

  const [friendRoomCodeInput, setFriendRoomCodeInput] = useState<string>('');
  const [isJoiningRoom, setIsJoiningRoom] = useState<boolean>(false);

  const pricingTiers = parsePricingTiers(config.pricingTiersJson);
  const isBanned = quotaStatus.reason === 'banned';

  const handleJoinFriendRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendRoomCodeInput.trim().toUpperCase();
    if (cleaned.length !== 4 || !onJoinRoomByCode) return;
    setIsJoiningRoom(true);
    setFeedbackMsg(null);
    try {
      await onJoinRoomByCode(cleaned);
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ไม่พบห้องรหัสนี้ กรุณาตรวจสอบรหัส 4 หลักจากโฮสต์อีกครั้ง',
      });
    } finally {
      setIsJoiningRoom(false);
    }
  };

  const handleRedeemKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licenseInput.trim()) {
      setFeedbackMsg({
        type: 'error',
        text: 'กรุณากรอกรหัสแพ็กเกจ (License Key) ที่ได้รับจากแอดมิน',
      });
      return;
    }
    setIsRedeeming(true);
    setFeedbackMsg(null);
    try {
      const { license, updatedUser } = await redeemLicenseKeyForUser(
        currentUser,
        licenseInput
      );
      onUserUpdated(updatedUser);
      setFeedbackMsg({
        type: 'success',
        text: `เปิดใช้งานแพ็กเกจ "${license.packageName}" (${license.activeMemberUids.length}/${license.maxSeats} ที่นั่ง) สำเร็จ!`,
      });
      await onRecheckQuota();
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถเปิดใช้งานรหัสแพ็กเกจได้',
      });
    } finally {
      setIsRedeeming(false);
    }
  };

  const handleRetrySeatClaim = async () => {
    setIsRechecking(true);
    setFeedbackMsg(null);
    try {
      await onRecheckQuota();
    } finally {
      setIsRechecking(false);
    }
  };

  const handleAdminGoogleLogin = async () => {
    setIsAdminLoggingIn(true);
    setFeedbackMsg(null);
    try {
      const sbCfg = await loadBrowserSupabaseConfig();
      if (sbCfg.authEnabled) {
        await signInWithGoogleOAuth();
        return;
      }

      const gUser = await signInWithLegacyGooglePopup();
      const emailLower = (gUser.email || '').trim().toLowerCase();
      const allowlist = (config.adminEmails || []).map((e) =>
        e.trim().toLowerCase()
      );
      if (!emailLower || !allowlist.includes(emailLower)) {
        setFeedbackMsg({
          type: 'error',
          text: `อีเมล "${gUser.email || '-'}" ไม่ใช่บัญชี Super Admin ที่ได้รับอนุญาต`,
        });
        return;
      }
      await exchangeEnterpriseSession({
        firebaseIdToken: gUser.idToken,
        uid: gUser.uid,
        accountName: gUser.displayName || 'SuperAdmin',
        email: emailLower,
      });
      const updated = await registerOrUpdateUserProfile(
        gUser.uid,
        gUser.displayName || 'SuperAdmin',
        {
          email: emailLower,
          isSuperAdmin: true,
          allowAutoSuffix: true,
        }
      );
      onUserUpdated(updated);
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถล็อกอิน Google สำหรับแอดมินได้ กรุณาใช้อีเมลแอดมิน + PIN ด้านล่าง',
      });
    } finally {
      setIsAdminLoggingIn(false);
    }
  };

  const handleAdminPinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAdminLoggingIn(true);
    setFeedbackMsg(null);
    try {
      const { claimInitialSuperAdminPin } = await import('../../firebase/commercialService');
      let result = await verifySuperAdminEmailAndPin(adminEmail, adminPin);
      if (!result.ok && result.requiresInitialClaim) {
        result = await claimInitialSuperAdminPin(adminEmail, adminPin);
      }
      if (!result.ok) {
        setFeedbackMsg({
          type: 'error',
          text: result.error || 'อีเมลแอดมินหรือรหัส PIN แอดมินไม่ถูกต้อง',
        });
        return;
      }
      const updated = await registerOrUpdateUserProfile(
        currentUser.uid,
        currentUser.accountName,
        {
          email: adminEmail.trim().toLowerCase(),
          isSuperAdmin: true,
          allowAutoSuffix: true,
        }
      );
      onUserUpdated(updated);
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'เกิดข้อผิดพลาดในการตรวจสอบสิทธิ์แอดมิน',
      });
    } finally {
      setIsAdminLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white px-4 py-8 flex flex-col justify-between">
      {/* Top Bar */}
      <header className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center text-amber-300 font-black">
            👑
          </span>
          <div>
            <span className="font-display font-black text-lg text-white block leading-none">
              TabletopNexus · ระบบโควตาที่นั่งแพ็กเกจ
            </span>
            <span className="text-xs text-slate-300">
              บัญชีของคุณ: <strong className="text-amber-300">{currentUser.accountName}</strong> ({currentUser.friendCode})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdminUnlock((prev) => !prev)}
            className="px-3 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-amber-300 flex items-center gap-1.5 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>สำหรับผู้ดูแลระบบ (Super Admin)</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-extrabold text-rose-200 flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>สลับบัญชี / ออกจากระบบ</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl w-full mx-auto my-auto py-6 space-y-6">
        {/* Host-Entitlement Guest Join Card (For normal users invited by an ULTRA/PRO host) */}
        {!isBanned && (onJoinRoomByCode || roomInvites.length > 0) && (
          <div className="rounded-3xl bg-emerald-950/95 border-2 border-emerald-400/80 p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-400/20 border border-emerald-400/40 text-emerald-300 text-xs font-extrabold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>เพื่อนที่มีรหัส PRO / ULTRA ชวนคุณเล่นใช่ไหม?</span>
                </div>
                <h2 className="text-base sm:text-lg font-black text-white">
                  เข้าแจมโต๊ะของโฮสต์ด้วยรหัสห้อง 4 หลักได้ทันที (ไม่ต้องมีรหัสแพ็กเกจส่วนตัว)
                </h2>
                <p className="text-xs text-emerald-200/90">
                  ใช้โควตาที่นั่งจากห้องของเพื่อนที่เป็นโฮสต์ (สูงสุด 8–12 คน) กรอกรหัสห้อง 4 หลักหรือกดรับคำเชิญด้านล่างเพื่อเข้าห้องได้เลย
                </p>
              </div>

              {onJoinRoomByCode && (
                <form
                  onSubmit={(e) => void handleJoinFriendRoomSubmit(e)}
                  className="flex items-center gap-2 shrink-0"
                >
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
                    className="w-28 sm:w-32 min-h-[44px] px-3 py-2 rounded-xl bg-slate-900 border border-emerald-400/60 text-center font-mono font-black text-base tracking-widest text-white placeholder:text-slate-400 placeholder:font-sans placeholder:tracking-normal placeholder:text-xs focus:outline-none focus:border-emerald-300"
                  />
                  <button
                    type="submit"
                    disabled={friendRoomCodeInput.trim().length !== 4 || isJoiningRoom}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-emerald-950 font-black text-xs sm:text-sm cursor-pointer shrink-0"
                  >
                    {isJoiningRoom ? 'กำลังค้นหา...' : 'เข้าโต๊ะเพื่อน'}
                  </button>
                </form>
              )}
            </div>

            {roomInvites.length > 0 && (
              <div className="pt-3 border-t border-emerald-400/30 space-y-2">
                <div className="text-xs font-extrabold text-emerald-300">
                  คำเชิญเข้าโต๊ะล่าสุดจากเพื่อนของคุณ:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {roomInvites.map((inv) => (
                    <div
                      key={inv.id}
                      className="p-3 rounded-2xl bg-white/10 border border-emerald-400/40 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white truncate">
                          #{inv.roomCode} · {inv.roomName}
                        </div>
                        <div className="text-[11px] text-emerald-200 truncate">
                          ชวนโดย {inv.fromName}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onAcceptRoomInvite?.(inv)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 text-xs font-black cursor-pointer shrink-0"
                      >
                        เข้าร่วมโต๊ะ
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Hero Gate Alert Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-slate-900/90 border-2 border-amber-400/60 p-6 sm:p-8 shadow-2xl space-y-6"
        >
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-7 h-7 text-amber-300" />
              </div>
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-black">
                  <span>
                    {isBanned
                      ? '🚫 บัญชีนี้ถูกระงับการใช้งานชั่วคราว'
                      : `🔒 โควตาที่นั่งเต็มแล้ว (${quotaStatus.currentSeats}/${quotaStatus.maxSeats} Active Accounts)`}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  {isBanned
                    ? 'บัญชีของคุณถูกระงับสิทธิ์การเข้าใช้งาน'
                    : config.gateHeadline ||
                      `โควตาแพ็กเกจพื้นฐานเต็มแล้ว (${quotaStatus.currentSeats}/${quotaStatus.maxSeats} แอคเคาท์)`}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
                  {isBanned
                    ? 'กรุณาติดต่อผู้ดูแลระบบ (Super Admin) เพื่อตรวจสอบสถานะบัญชีของคุณ'
                    : config.gateMessage}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isRechecking}
              onClick={handleRetrySeatClaim}
              className="px-4 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-2 cursor-pointer shrink-0 shadow-lg"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRechecking ? 'animate-spin' : ''}`}
              />
              <span>เช็กที่นั่งว่างอีกครั้ง</span>
            </button>
          </div>

          {feedbackMsg && (
            <div
              className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-bold flex items-center gap-2 ${
                feedbackMsg.type === 'success'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-rose-500/20 border-rose-400 text-rose-200'
              }`}
            >
              {feedbackMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedbackMsg.text}</span>
            </div>
          )}

          {/* 2-Column Action Area: Left = Active Seats Roster, Right = Redeem License Key */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Current Active Accounts in the Quota */}
            <div className="lg:col-span-6 p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-black text-amber-300">
                  <Users className="w-4 h-4" />
                  <span>
                    รายชื่อผู้ครองที่นั่งปัจจุบัน ({quotaStatus.currentSeats}/
                    {quotaStatus.maxSeats} คน)
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {quotaStatus.scope === 'license'
                    ? `รหัสกลุ่ม: ${quotaStatus.licenseDoc?.licenseKey}`
                    : 'แพ็กเกจพื้นฐาน 4 ที่นั่ง'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {quotaStatus.activeMembers.map((member, idx) => (
                  <div
                    key={member.uid}
                    className="p-3 rounded-xl bg-slate-900 border border-slate-700/80 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-mono text-xs font-black flex items-center justify-center shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">
                          {member.name}
                        </div>
                        <div className="text-[10px] text-emerald-400 font-bold">
                          {member.isLeader
                            ? '👑 หัวหน้ากลุ่ม (สลับที่นั่งได้)'
                            : '🟢 ครองที่นั่งอยู่'}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
                💡 <strong>วิธีสลับเพื่อนเข้าแทนโควตา 4 คน:</strong> ให้เพื่อนที่เป็น{' '}
                <strong className="text-amber-300">หัวหน้ากลุ่ม (#1)</strong> กดปุ่ม{' '}
                <em>"จัดการที่นั่งแพ็กเกจ"</em> บนแถบเมนูด้านบน แล้วกดถอดชื่อคนที่ไม่ได้เล่นออก 1 คน จากนั้นคุณกดปุ่ม{' '}
                <strong className="text-sky-300">"เช็กที่นั่งว่างอีกครั้ง"</strong> ด้านบนได้เลย!
              </p>
            </div>

            {/* Right: Enter License Key / Upgrade Code */}
            <div className="lg:col-span-6 p-5 rounded-2xl bg-gradient-to-br from-amber-500/15 via-rose-500/10 to-purple-500/15 border border-amber-400/40 space-y-4">
              <div className="flex items-center gap-2 text-sm font-black text-amber-300">
                <KeyRound className="w-4 h-4" />
                <span>มีรหัสแพ็กเกจอัปเกรด (License Key) แล้วใช่ไหม?</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                กรอกรหัสแพ็กเกจที่คุณได้รับจากแอดมิน (เช่น แพ็กเกจ 8 ที่นั่ง หรือ 12 ที่นั่ง) เพื่อปลดล็อกเข้าเล่นพร้อมกันทั้งแก๊งทันที
              </p>

              <form onSubmit={handleRedeemKey} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={licenseInput}
                  onChange={(e) => setLicenseInput(e.target.value.toUpperCase())}
                  placeholder="เช่น PARTY-8 หรือ VIP-12"
                  className="flex-1 px-4 py-3 rounded-xl bg-slate-950 border border-amber-400/50 text-white font-mono text-sm font-black placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <button
                  type="submit"
                  disabled={isRedeeming}
                  className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm cursor-pointer shrink-0 shadow-md"
                >
                  {isRedeeming ? 'กำลังตรวจสอบ...' : '🔑 ใช้รหัสปลดล็อก'}
                </button>
              </form>

              {/* Contact / Payment Info set by Super Admin */}
              <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center gap-2.5">
                  <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 block">
                      ติดต่อแอดมินเพื่อซื้อ/อัปเกรด
                    </span>
                    <strong className="text-emerald-300 truncate block">
                      LINE: {config.contactLineId || '@tabletopnexus'}
                    </strong>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center gap-2.5">
                  <CreditCard className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 block">
                      พร้อมเพย์ / ช่องทางชำระเงิน
                    </span>
                    <strong className="text-amber-300 truncate block">
                      {config.paymentPromptPayId || 'ติดต่อแอดมิน'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Pricing Package Tiers */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
              <Sparkles className="w-4 h-4" />
              <span>แพ็กเกจที่นั่งสำหรับแก๊งเพื่อน ครอบครัว และร้านบอร์ดเกม</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {pricingTiers.map((tier) => (
                <div
                  key={tier.id}
                  className={`rounded-2xl p-5 border flex flex-col justify-between space-y-4 ${
                    tier.highlight
                      ? 'bg-gradient-to-b from-amber-500/20 to-slate-900 border-amber-400 shadow-lg'
                      : 'bg-slate-950/70 border-slate-800'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-black">
                        {tier.badgeText}
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-400">
                        {tier.maxSeats} Seats
                      </span>
                    </div>
                    <h3 className="text-base font-black text-white">
                      {tier.name}
                    </h3>
                    <div className="text-lg font-black text-amber-300">
                      {tier.priceLabel}
                    </div>
                    <ul className="space-y-1.5 pt-2 text-xs text-slate-300">
                      {tier.features.map((f, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-emerald-400 font-black">✓</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Collapsible Super Admin Login Drawer */}
        {showAdminUnlock && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-slate-900 border border-amber-400/50 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-amber-300">
                <Lock className="w-4 h-4" />
                <span>เข้าสู่ระบบ Super Admin (สำหรับเจ้าของระบบ)</span>
              </div>
              <button
                type="button"
                onClick={handleAdminGoogleLogin}
                disabled={isAdminLoggingIn}
                className="px-4 py-2 rounded-xl bg-white text-slate-900 hover:bg-amber-100 font-black text-xs cursor-pointer shadow"
              >
                G ล็อกอินด้วย Google อีเมลแอดมิน
              </button>
            </div>

            <form
              onSubmit={handleAdminPinLogin}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <input
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="อีเมลแอดมิน (เช่น jengwaachanel@gmail.com)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <input
                type="password"
                maxLength={32}
                value={adminPin}
                onChange={(e) =>
                  setAdminPin(e.target.value.slice(0, 32))
                }
                placeholder="รหัส PIN แอดมิน (ครั้งแรกจะเป็นการตั้งใหม่)"
                className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono"
              />
              <button
                type="submit"
                disabled={isAdminLoggingIn}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer"
              >
                เข้าสู่หน้า Super Admin Dashboard
              </button>
            </form>
          </motion.div>
        )}
      </main>
    </div>
  );
};
