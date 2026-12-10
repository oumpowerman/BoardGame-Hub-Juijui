import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Check, Eye, EyeOff, Sparkles, Users } from 'lucide-react';
import { FirestorePlayer, PlayerRoleCard } from '../../firebase/tableService';
import { AVALON_ROLES_META, AvalonRoleMeta } from '../../data/avalonRules';
import {
  ALL_AVALON_ROLES,
  AvalonManualRoleValidation,
} from '../../firebase/table/avalonService';
import { AvalonRoleIcon } from './AvalonRoleIcon';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';

export interface AvalonRoleCard3DProps {
  myPlayer: FirestorePlayer | undefined;
  players: FirestorePlayer[];
  readyIds: string[];
  roleMeta: AvalonRoleMeta | undefined;
  visionList: FirestorePlayer[];
  isManualMode: boolean;
  manualValidation?: AvalonManualRoleValidation;
  onSelectManualRole?: (role: PlayerRoleCard) => Promise<void>;
  onConfirmRoleRevealed: () => Promise<void>;
  isLoading: boolean;
  onPlayFlipSound?: () => void;
}

export const AvalonRoleCard3D: React.FC<AvalonRoleCard3DProps> = ({
  myPlayer,
  players,
  readyIds,
  roleMeta,
  visionList,
  isManualMode,
  manualValidation,
  onSelectManualRole,
  onConfirmRoleRevealed,
  isLoading,
  onPlayFlipSound,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const isGood = roleMeta?.faction === 'good';
  const readySet = new Set(readyIds);
  const hasRevealed = Boolean(
    (myPlayer && readySet.has(myPlayer.id)) || myPlayer?.roleAcknowledged
  );

  const readyCount = players.filter((p) => readySet.has(p.id)).length;
  const waitingPlayers = players.filter((p) => !readySet.has(p.id));
  const hasManualConflict = Boolean(
    isManualMode && manualValidation && !manualValidation.isValid
  );

  const toggleFlip = () => {
    onPlayFlipSound?.();
    setIsFlipped((prev) => !prev);
  };

  return (
    <div className="space-y-6">
      {/* Top Explanation */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center space-y-1.5"
      >
        <div className="text-xs font-bold text-emerald-800 tracking-wide">
          ตรวจสอบบทบาทลับ · รอผู้เล่นทุกคนยืนยันพร้อม
        </div>
        <h3 className="text-lg sm:text-xl font-black text-slate-900">
          ตรวจสอบบทบาทและนิมิตลับของคุณ
        </h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          แตะที่ไพ่เพื่อเปิดดูบทบาทลับ ระวังอย่าให้ผู้เล่นคนอื่นที่โต๊ะแอบมองหน้าจอของคุณ
        </p>
      </motion.div>

      {/* Manual Role Selector with Live Quota & Duplicate Guard */}
      {isManualMode && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="p-4 bg-gradient-to-r from-amber-50 to-emerald-50 border border-amber-200 rounded-3xl space-y-3 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-950">
            <span>🎴 เลือกบทบาทตามไพ่จริงที่คุณจับได้ที่โต๊ะ</span>
            <span className="text-emerald-800 font-semibold">
              ของคุณ: {roleMeta ? roleMeta.nameTh : 'ยังไม่ได้เลือก'}
            </span>
          </div>

          {manualValidation && !manualValidation.isValid && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs space-y-1">
              <div className="font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>บทบาทในโหมดไพ่จริงยังไม่ตรงตามสำรับ</span>
              </div>
              {manualValidation.overQuotaRoles.length > 0 && (
                <p>
                  เลือกเกินโควตา:{' '}
                  <strong>
                    {manualValidation.overQuotaRoles
                      .map((r) => `${r.label} (${r.count}/${r.max})`)
                      .join(', ')}
                  </strong>
                </p>
              )}
              {manualValidation.missingRoles.length > 0 && (
                <p>
                  ยังขาด:{' '}
                  <strong>
                    {manualValidation.missingRoles
                      .map((r) => `${r.label} (${r.count}/${r.expected})`)
                      .join(', ')}
                  </strong>
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ALL_AVALON_ROLES.map((roleKey) => {
              const meta = AVALON_ROLES_META[roleKey];
              const isSelected = myPlayer?.role === roleKey;
              const isRoleGood = meta.faction === 'good';
              const maxQuota = manualValidation?.quotas[roleKey] ?? 0;
              const currentCount = manualValidation?.counts[roleKey] ?? 0;
              const isOver = currentCount > maxQuota;
              const isDisabledInDeck = maxQuota === 0 && !isSelected;

              return (
                <motion.button
                  key={roleKey}
                  type="button"
                  disabled={isDisabledInDeck || isLoading}
                  whileHover={isDisabledInDeck ? undefined : { scale: 1.02 }}
                  whileTap={isDisabledInDeck ? undefined : { scale: 0.96 }}
                  onClick={() => {
                    onPlayFlipSound?.();
                    onSelectManualRole?.(roleKey);
                  }}
                  className={`p-2.5 min-h-[76px] rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    isOver
                      ? 'bg-rose-100 border-rose-500 text-rose-950 ring-2 ring-rose-300'
                      : isSelected
                      ? isRoleGood
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-950 ring-2 ring-emerald-300 shadow-sm'
                        : 'bg-rose-100 border-rose-500 text-rose-950 ring-2 ring-rose-300 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <AvalonRoleIcon roleId={roleKey} size="xs" />
                    <span
                      className={`text-[11px] font-mono font-extrabold tabular-nums ${
                        isOver
                          ? 'text-rose-700'
                          : currentCount === maxQuota && maxQuota > 0
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {currentCount}/{maxQuota}
                    </span>
                  </div>
                  <div className="mt-1">
                    <div className="text-xs font-black truncate">
                      {meta.nameTh}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {isRoleGood ? 'ฝ่ายอัศวิน' : 'ฝ่ายปีศาจ'}
                      {isOver ? ' · ซ้ำเกิน!' : ''}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* 3D Fantasy Card Arena */}
      <div className="flex flex-col items-center justify-center py-2">
        <div
          style={{ perspective: '1200px' }}
          className="w-72 sm:w-80 h-96 sm:h-[420px] cursor-pointer"
          onClick={toggleFlip}
        >
          <motion.div
            className="w-full h-full relative rounded-3xl shadow-xl select-none"
            style={{ transformStyle: 'preserve-3d' }}
            animate={{ rotateY: isFlipped ? 180 : 0 }}
            transition={{
              duration: 0.6,
              type: 'spring',
              damping: 22,
              stiffness: 220,
            }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {/* Card Back (Hidden) */}
            <div
              style={{ backfaceVisibility: 'hidden' }}
              className="absolute inset-0 rounded-3xl bg-gradient-to-br from-slate-800 via-slate-900 to-amber-950 border-4 border-amber-400/80 p-6 flex flex-col items-center justify-between text-amber-100 shadow-2xl overflow-hidden"
            >
              <div className="text-center space-y-1">
                <span className="text-[11px] font-mono tracking-widest text-amber-300 font-bold uppercase">
                  THE RESISTANCE: AVALON
                </span>
                <h4 className="text-sm font-black text-amber-200/90">
                  ไพ่บทบาทลับประจำตัว
                </h4>
              </div>

              <div className="relative">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
                  className="w-32 h-32 rounded-full border border-dashed border-amber-400/40 absolute -inset-2"
                />
                <div className="w-28 h-28 rounded-full bg-gradient-to-b from-amber-500/20 to-slate-950 border-2 border-amber-400 flex items-center justify-center text-5xl shadow-inner">
                  ⚔️
                </div>
              </div>

              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400/20 border border-amber-400/60 text-amber-200 text-xs font-bold">
                  <Eye className="w-4 h-4 text-amber-300" />
                  <span>แตะเพื่อพลิกดูบทบาท</span>
                </div>
                <p className="text-[11px] text-amber-200/70">
                  แตะอีกครั้งเพื่อคว่ำไพ่กลับ
                </p>
              </div>
            </div>

            {/* Card Front (Revealed Face Up) */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
              className={`absolute inset-0 rounded-3xl border-4 p-6 flex flex-col items-center justify-between shadow-2xl overflow-hidden ${
                isGood
                  ? 'bg-gradient-to-b from-emerald-100 via-white to-amber-50 border-emerald-400 text-emerald-950'
                  : 'bg-gradient-to-b from-rose-100 via-white to-amber-50 border-rose-400 text-rose-950'
              }`}
            >
              <div className="w-full flex items-center justify-between border-b pb-2 border-current/20">
                <span className="text-xs font-extrabold">
                  {isGood ? '🛡️ ฝ่ายอัศวิน (Good)' : '🔥 ฝ่ายปีศาจ (Evil)'}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFlip();
                  }}
                  className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
                  title="คว่ำไพ่กลับ"
                  aria-label="คว่ำไพ่กลับ"
                >
                  <EyeOff className="w-4 h-4" />
                </button>
              </div>

              <div className="text-center space-y-2">
                <div className="flex items-center justify-center py-2">
                  <AvalonRoleIcon roleId={roleMeta?.roleId} size="lg" />
                </div>

                <div>
                  <h3 className="text-xl sm:text-2xl font-black tracking-tight">
                    {roleMeta?.nameTh || 'ไม่ทราบบทบาท'}
                  </h3>
                  <p className="text-xs font-mono font-bold text-slate-500">
                    {roleMeta?.nameEn}
                  </p>
                </div>
              </div>

              <div className="w-full p-3 rounded-2xl bg-white/90 border border-current/20 text-center">
                <p className="text-xs font-bold text-slate-800 leading-snug">
                  {roleMeta?.description}
                </p>
              </div>

              <div className="text-[11px] text-slate-500">
                แตะไพ่อีกครั้งเพื่อคว่ำกลับ
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Secret Vision Panel */}
      <AnimatePresence>
        {isFlipped && visionList.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className={`p-5 rounded-3xl border-2 space-y-3 shadow-sm ${
              isGood
                ? 'bg-gradient-to-r from-emerald-50 via-white to-amber-50 border-emerald-300'
                : 'bg-gradient-to-r from-rose-50 via-white to-amber-50 border-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles
                className={`w-4 h-4 ${
                  isGood ? 'text-emerald-600' : 'text-rose-600'
                }`}
              />
              <h4 className="text-xs sm:text-sm font-black text-slate-900">
                นิมิตลับเฉพาะบทบาทของคุณ ({visionList.length} คน)
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visionList.map((target) => (
                <div
                  key={target.id}
                  className="p-3 bg-white/90 rounded-2xl border border-slate-200 flex items-center justify-between gap-2"
                >
                  <span className="text-xs sm:text-sm font-black text-slate-800 truncate">
                    {isGood ? '👁️' : '🗡️'} {target.name}
                  </span>
                  <span className="text-[11px] font-bold text-slate-600 shrink-0">
                    {myPlayer?.role === 'avalon_percival'
                      ? 'Merlin หรือ Morgana'
                      : isGood
                      ? 'ฝ่ายปีศาจ'
                      : 'พวกพ้องปีศาจ'}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Synchronized Ready Gate Bar & Confirmation CTA */}
      <div className="p-4 rounded-3xl bg-white border border-emerald-200 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-extrabold text-slate-800 inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-emerald-700" />
            ความพร้อมของผู้เล่นทุกคน
          </span>
          <span className="font-mono font-black text-emerald-800 tabular-nums">
            พร้อมแล้ว {readyCount} / {players.length} คน
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {players.map((p) => {
            const isReady = readySet.has(p.id);
            return (
              <span
                key={p.id}
                className={`px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1 ${
                  isReady
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                {isReady ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <span className="text-[10px]">⏳</span>
                )}
                <span className="truncate max-w-[110px]">{p.name}</span>
              </span>
            );
          })}
        </div>

        <WaitingPlayersNotice
          waitingPlayers={waitingPlayers}
          totalCount={players.length}
          completedCount={readyCount}
          completedLabel="ยืนยันพร้อมแล้ว"
          waitingLabel="เหลือยังไม่กดพร้อม"
          allReadyLabel="ทุกคนพร้อมครบแล้ว กำลังเข้าสู่เกม..."
        />

        <button
          type="button"
          disabled={(hasRevealed && !hasManualConflict) || hasManualConflict || isLoading}
          onClick={() => void onConfirmRoleRevealed()}
          className={`w-full min-h-[48px] px-6 py-3 font-black text-xs sm:text-sm rounded-2xl transition-all shadow-sm cursor-pointer inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed ${
            hasManualConflict
              ? 'bg-rose-100 text-rose-800 border border-rose-300'
              : hasRevealed
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
          }`}
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>
            {hasManualConflict
              ? 'แก้ไขบทบาทที่ซ้ำกันให้ครบถูกต้องก่อนยืนยัน'
              : hasRevealed
              ? waitingPlayers.length > 0
                ? `ยืนยันแล้ว · กำลังรออีก ${waitingPlayers.length} คน...`
                : 'ทุกคนพร้อมครบแล้ว กำลังเข้าสู่เกม...'
              : 'ฉันเข้าใจบทบาทแล้ว (ยืนยันพร้อม)'}
          </span>
        </button>
      </div>
    </div>
  );
};
