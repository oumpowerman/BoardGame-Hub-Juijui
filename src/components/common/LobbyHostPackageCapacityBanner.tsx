import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  FirestoreRoom,
  syncHostActiveRoomCapacity,
} from '../../firebase/tableService';
import { redeemLicenseKeyForUser } from '../../firebase/commercialService';
import { UserProfile } from '../../firebase/userService';
import {
  buildRoomCapacityReachedMessage,
  getEffectivePackageTiers,
  resolveNextHigherPackageTier,
  setRuntimeCommercialSnapshot,
} from '../../utils/packageEntitlement';

interface LobbyHostPackageCapacityBannerProps {
  room: FirestoreRoom;
  playersCount: number;
  gameRuleMaxPlayers: number;
  isHost: boolean;
  currentUser: UserProfile;
  onRoomCapacityExpanded?: (message: string) => void;
}

export const LobbyHostPackageCapacityBanner: React.FC<
  LobbyHostPackageCapacityBannerProps
> = ({
  room,
  playersCount,
  gameRuleMaxPlayers,
  isHost,
  currentUser,
  onRoomCapacityExpanded,
}) => {
  const [showCouponBox, setShowCouponBox] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [redeemSuccess, setRedeemSuccess] = useState<string | null>(null);

  const tiers = getEffectivePackageTiers();
  const effectiveMax = Math.max(
    2,
    Number(room.maxPlayers) || gameRuleMaxPlayers
  );
  const ruleMax = Math.max(
    effectiveMax,
    Number(room.gameRuleMaxPlayers) || gameRuleMaxPlayers
  );
  const isCappedByHostTier = effectiveMax < ruleMax;
  const isRoomFull = playersCount >= effectiveMax;

  const nextTier = resolveNextHigherPackageTier(effectiveMax, tiers);
  const capacityAlertText = buildRoomCapacityReachedMessage({
    currentMaxPlayers: effectiveMax,
    gameRuleMaxPlayers: ruleMax,
    hostTierId: room.hostTierId,
    hostTierName: room.hostTierName,
    hostTierMaxSeats: room.hostTierMaxSeats,
    tiers,
  });

  const handleRedeemCouponInLobby = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = couponInput.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleaned) {
      setRedeemError('กรุณากรอกรหัสคูปองแพ็กเกจ');
      return;
    }

    setRedeemError(null);
    setRedeemSuccess(null);
    setIsRedeeming(true);

    try {
      const { license, updatedUser } = await redeemLicenseKeyForUser(
        currentUser,
        cleaned
      );
      setRuntimeCommercialSnapshot({
        user: updatedUser,
        licenseDoc: license,
      });
      const newMax = await syncHostActiveRoomCapacity(room.id, updatedUser);
      const expandedSeats = newMax || license.maxSeats;
      const msg = `อัปเกรดคูปองสำเร็จ! ขยายความจุโต๊ะนี้เป็นสูงสุด ${expandedSeats} คนเรียบร้อยแล้ว`;
      setRedeemSuccess(msg);
      setCouponInput('');
      setShowCouponBox(false);
      onRoomCapacityExpanded?.(msg);
    } catch (err) {
      setRedeemError(
        err instanceof Error
          ? err.message
          : 'ไม่พบคูปองนี้ หรือคูปองถูกใช้งานเต็มโควตาแล้ว'
      );
    } finally {
      setIsRedeeming(false);
    }
  };

  if (!isRoomFull && !isCappedByHostTier && !redeemSuccess) {
    return null;
  }

  return (
    <div
      className={`rounded-2xl border p-3.5 sm:p-4 space-y-2.5 transition-all ${
        isRoomFull
          ? 'bg-amber-50/95 border-amber-400 text-amber-950 shadow-sm'
          : 'bg-white/90 border-sky-200 text-slate-800'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {isRoomFull ? (
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <Users className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5 text-xs">
            <div className="font-black text-slate-900 tabular-nums">
              {isRoomFull
                ? capacityAlertText
                : `ความจุห้องปัจจุบัน: ${playersCount}/${effectiveMax} คน (แพ็กเกจ ${
                    room.hostTierName || 'ของโฮสต์'
                  } · กติกาเกมรองรับสูงสุด ${ruleMax} คน)`}
            </div>
            {!isRoomFull && isCappedByHostTier && nextTier && (
              <div className="text-[11px] text-slate-600">
                {capacityAlertText}
              </div>
            )}
          </div>
        </div>

        {isHost && isCappedByHostTier && nextTier && (
          <button
            type="button"
            onClick={() => {
              setShowCouponBox((prev) => !prev);
              setRedeemError(null);
            }}
            className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>
              {showCouponBox
                ? 'ซ่อนช่องกรอกคูปอง'
                : `กรอกคูปองขยายโต๊ะเป็น ${Math.min(
                    ruleMax,
                    nextTier.maxSeats
                  )} คน (${nextTier.name})`}
            </span>
          </button>
        )}
      </div>

      {redeemSuccess && (
        <div className="p-2.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-950 text-xs font-extrabold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{redeemSuccess}</span>
        </div>
      )}

      {isHost && showCouponBox && (
        <form
          onSubmit={(e) => void handleRedeemCouponInLobby(e)}
          className="pt-2 border-t border-amber-200/80 space-y-2"
        >
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => {
                setCouponInput(e.target.value);
                if (redeemError) setRedeemError(null);
              }}
              placeholder={`กรอกรหัสคูปองแพ็กเกจ ${
                nextTier?.name || 'Ultra'
              } เพื่อขยายโต๊ะทันที...`}
              className="flex-1 px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs font-mono font-bold text-slate-900 placeholder-slate-400 outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              disabled={isRedeeming}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {isRedeeming ? 'กำลังอัปเกรดโต๊ะ...' : 'ยืนยันคูปองขยายโต๊ะ'}
              </span>
            </button>
          </div>
          {redeemError && (
            <p className="text-xs font-bold text-rose-700">{redeemError}</p>
          )}
        </form>
      )}
    </div>
  );
};
