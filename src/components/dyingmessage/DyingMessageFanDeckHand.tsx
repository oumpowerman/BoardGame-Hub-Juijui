import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  LayoutGrid,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DyingMessageEvidenceRound,
  FirestorePlayer,
} from '../../firebase/tableService';
import { getDyingMessageCardById } from '../../data/dyingMessageCards';
import { tableAudio } from '../../utils/tableAudio';
import { Evidence3DPropTurntable } from './three3d/Evidence3DPropTurntable';

interface DyingMessageEvidenceFanDeckProps {
  candidateCardIds: string[];
  selectedIds: string[];
  mode: 'victim_real' | 'killer_fake';
  onToggleCard: (cardId: string) => void;
}

export const DyingMessageEvidenceFanDeck: React.FC<
  DyingMessageEvidenceFanDeckProps
> = ({ candidateCardIds, selectedIds, mode, onToggleCard }) => {
  const [layoutMode, setLayoutMode] = useState<'fan' | 'grid'>('fan');
  const midIndex = (candidateCardIds.length - 1) / 2;
  const isVictimMode = mode === 'victim_real';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
          <span>
            {isVictimMode
              ? '🩸 พัดไพ่หลักฐาน 6 ใบ (เลือกวางโทเคนนิ้วชี้วิญญาณ 1 ใบ)'
              : `🎭 พัดไพ่หลักฐานเท็จ 6 ใบ (เลือกสับขาหลอก ${selectedIds.length}/2 ใบ)`}
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            setLayoutMode((prev) => (prev === 'fan' ? 'grid' : 'fan'))
          }
          className="h-8 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          {layoutMode === 'fan' ? 'พัดไพ่' : 'ตาราง'}
        </button>
      </div>

      {layoutMode === 'fan' ? (
        <div
          className={`relative pt-8 pb-5 px-2 rounded-3xl border-2 overflow-x-auto ${
            isVictimMode
              ? 'bg-gradient-to-b from-purple-950 via-slate-900 to-slate-950 border-purple-400/60'
              : 'bg-gradient-to-b from-rose-950 via-slate-900 to-slate-950 border-rose-400/60'
          }`}
        >
          <div className="flex items-end justify-center min-w-fit mx-auto px-4 py-1">
            {candidateCardIds.map((cId, idx) => {
              const card = getDyingMessageCardById(cId);
              if (!card) return null;
              const isSelected = selectedIds.includes(cId);
              const pickOrder = selectedIds.indexOf(cId) + 1;
              const offset = idx - midIndex;
              const fanAngle = offset * 5.2;
              const fanArcY = Math.abs(offset) * 5;

              return (
                <motion.button
                  key={cId}
                  type="button"
                  onClick={() => {
                    tableAudio.playCardFlip();
                    onToggleCard(cId);
                  }}
                  initial={{ opacity: 0, y: 24, scale: 0.85 }}
                  animate={{
                    opacity: 1,
                    rotate: isSelected ? 0 : fanAngle,
                    y: isSelected ? -24 : fanArcY,
                    scale: isSelected ? 1.1 : 1,
                  }}
                  whileHover={{
                    y: isSelected ? -26 : fanArcY - 10,
                    scale: 1.06,
                  }}
                  whileTap={{ scale: 0.95 }}
                  transition={{
                    type: 'spring',
                    stiffness: 330,
                    damping: 22,
                  }}
                  style={{
                    zIndex: isSelected ? 30 : idx + 1,
                    marginLeft: idx === 0 ? 0 : '-14px',
                  }}
                  className={`relative w-28 sm:w-32 aspect-[3/4] rounded-2xl p-2.5 border-2 text-left flex flex-col justify-between select-none cursor-pointer shadow-xl ${
                    isSelected
                      ? isVictimMode
                        ? 'bg-purple-50 border-purple-400 ring-4 ring-purple-400/50 shadow-[0_0_25px_rgba(168,85,247,0.65)]'
                        : 'bg-rose-50 border-rose-400 ring-4 ring-rose-400/50 shadow-[0_0_25px_rgba(244,63,94,0.65)]'
                      : `${card.pastelBg} ${card.pastelBorder}`
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-3xl">{card.emoji}</span>
                    <span className="text-[9px] font-mono font-bold text-slate-500">
                      {card.categoryLabel}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <div className="text-xs font-black text-slate-900 leading-tight line-clamp-2">
                      {card.titleTh}
                    </div>
                    <div className="text-[10px] text-slate-600 leading-tight line-clamp-2">
                      {card.subtitleTh}
                    </div>
                  </div>

                  {/* Floating Glowing Ghost Pointer / Blood Token or Fake Stamp */}
                  {isSelected && (
                    <motion.div
                      initial={{ scale: 1.6, y: -16, opacity: 0 }}
                      animate={{ scale: 1, y: 0, opacity: 1 }}
                      className={`absolute -top-3.5 -right-2.5 px-2 py-0.5 rounded-full text-[10px] font-black shadow-lg flex items-center gap-1 ${
                        isVictimMode
                          ? 'bg-purple-600 text-white border border-purple-200'
                          : 'bg-rose-600 text-white border border-rose-200'
                      }`}
                    >
                      <span>{isVictimMode ? '🩸👆 ชี้ใบนี้' : `🎭 ปลอม #${pickOrder}`}</span>
                    </motion.div>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {candidateCardIds.map((cId) => {
            const card = getDyingMessageCardById(cId);
            if (!card) return null;
            const isSelected = selectedIds.includes(cId);
            return (
              <button
                key={cId}
                type="button"
                onClick={() => {
                  tableAudio.playCardFlip();
                  onToggleCard(cId);
                }}
                className={`p-3.5 rounded-2xl border-2 text-left flex items-start gap-3 cursor-pointer ${
                  isSelected
                    ? isVictimMode
                      ? 'bg-purple-100 border-purple-500 ring-2 ring-purple-300'
                      : 'bg-rose-100 border-rose-500 ring-2 ring-rose-300'
                    : `${card.pastelBg} ${card.pastelBorder}`
                }`}
              >
                <span className="text-2xl shrink-0">{card.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-slate-900">
                    {card.titleTh}
                  </div>
                  <div className="text-[11px] text-slate-600 leading-snug">
                    {card.subtitleTh}
                  </div>
                </div>
                {isSelected && (
                  <span className="text-base shrink-0">
                    {isVictimMode ? '🩸👆' : '🎭'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/**
 * Arc-Fanned Suspect Arrest Hand on Mobile (`พัดไพ่ชี้ตัวผู้ต้องสงสัย Fan-Deck`)
 */
export const DyingMessageSuspectVoteFanDeck: React.FC<{
  suspects: FirestorePlayer[];
  selectedTargetId: string | undefined;
  isLoading: boolean;
  onCastVote: (targetId: string) => void;
}> = ({ suspects, selectedTargetId, isLoading, onCastVote }) => {
  const midIndex = (suspects.length - 1) / 2;

  return (
    <div className="space-y-2.5">
      <div className="text-xs font-black text-rose-800 text-center flex items-center justify-center gap-1.5">
        <Crosshair className="w-3.5 h-3.5 text-rose-600" />
        <span>พัดแฟ้มผู้ต้องสงสัย Fan-Deck · แตะเลือกยื่นหมายจับ!</span>
      </div>

      <div className="relative pt-7 pb-4 px-2 rounded-3xl bg-gradient-to-b from-slate-900 via-[#151c2c] to-slate-950 border border-rose-500/40 overflow-x-auto">
        <div className="flex items-end justify-center min-w-fit mx-auto px-4 py-1">
          {suspects.map((suspect, idx) => {
            const isSelected = selectedTargetId === suspect.id;
            const offset = idx - midIndex;
            const fanAngle = offset * 5.2;
            const fanArcY = Math.abs(offset) * 5;

            return (
              <motion.button
                key={suspect.id}
                type="button"
                disabled={isLoading}
                onClick={() => {
                  tableAudio.playCardFlip();
                  onCastVote(suspect.id);
                }}
                animate={{
                  rotate: isSelected ? 0 : fanAngle,
                  y: isSelected ? -20 : fanArcY,
                  scale: isSelected ? 1.1 : 1,
                }}
                whileHover={{
                  y: isSelected ? -22 : fanArcY - 8,
                  scale: 1.05,
                }}
                whileTap={{ scale: 0.95 }}
                transition={{
                  type: 'spring',
                  stiffness: 330,
                  damping: 22,
                }}
                style={{
                  zIndex: isSelected ? 30 : idx + 1,
                  marginLeft: idx === 0 ? 0 : '-12px',
                }}
                className={`relative w-24 sm:w-28 aspect-[3/4] rounded-2xl p-2.5 border-2 flex flex-col items-center justify-between text-center select-none cursor-pointer shadow-xl ${
                  isSelected
                    ? 'bg-rose-600 border-amber-300 text-white shadow-[0_0_24px_rgba(244,63,94,0.65)]'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-100'
                }`}
              >
                <span className="text-[9px] font-mono font-bold uppercase opacity-75">
                  SUSPECT #{idx + 1}
                </span>

                <div className="w-11 h-11 rounded-full bg-amber-100 border-2 border-amber-300 flex items-center justify-center font-black text-amber-950 text-xs overflow-hidden">
                  {suspect.avatarUrl ? (
                    <img
                      src={suspect.avatarUrl}
                      alt={suspect.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    suspect.name.slice(0, 2).toUpperCase()
                  )}
                </div>

                <div className="w-full">
                  <div className="text-xs font-black truncate">
                    {suspect.name}
                  </div>
                  <div className="text-[9px] font-bold opacity-85">
                    {isSelected ? '🚨 ล็อกหมายจับ!' : 'แตะชี้ตัว'}
                  </div>
                </div>

                {isSelected && (
                  <span className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center font-black text-xs shadow">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/**
 * Magnifying-Glass Evidence Spotlight Modal (Pop-up on iPad Central Board)
 */
export const DyingMessageEvidenceInspectModal: React.FC<{
  inspectedCardId: string | null;
  inspectedRoundNumber: number;
  evidenceRounds: DyingMessageEvidenceRound[];
  cardTags: Record<string, 'likely_real' | 'likely_fake' | null>;
  isGameOver: boolean;
  onClose: () => void;
  onSelectCardId: (cardId: string) => void;
  onTagCard: (
    cardId: string,
    tag: 'likely_real' | 'likely_fake' | null,
    e?: React.MouseEvent
  ) => void;
}> = ({
  inspectedCardId,
  inspectedRoundNumber,
  evidenceRounds,
  cardTags,
  isGameOver,
  onClose,
  onSelectCardId,
  onTagCard,
}) => {
  if (!inspectedCardId) return null;
  const inspectedCard = getDyingMessageCardById(inspectedCardId);
  if (!inspectedCard) return null;

  const currentRoundEvidence = evidenceRounds.find(
    (r) => r.roundNumber === inspectedRoundNumber
  );
  const currentRoundCardIds = currentRoundEvidence?.cardIds || [];
  const currentCardIndex = currentRoundCardIds.indexOf(inspectedCardId);
  const currentTag = cardTags[inspectedCardId];
  const isInspectedEliminatedFake =
    currentRoundEvidence?.eliminatedFakeCardId === inspectedCardId;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 select-none"
      >
        <motion.div
          initial={{ scale: 0.9, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.9, y: 20 }}
          onClick={(e) => e.stopPropagation()}
          className={`max-w-xl w-full rounded-3xl p-6 sm:p-7 border-4 shadow-2xl relative flex flex-col justify-between gap-4 bg-white text-slate-900 ${
            isInspectedEliminatedFake
              ? 'border-rose-400'
              : inspectedCard.pastelBorder
          }`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-10 h-10 rounded-2xl text-white flex items-center justify-center shadow-xs ${
                  isInspectedEliminatedFake ? 'bg-rose-600' : 'bg-sky-500'
                }`}
              >
                <Search className="w-5 h-5" />
              </div>
              <div>
                <span
                  className={`text-xs font-mono font-bold uppercase ${
                    isInspectedEliminatedFake ? 'text-rose-700' : 'text-sky-700'
                  }`}
                >
                  แว่นขยายส่องหลักฐาน · คืนที่ {inspectedRoundNumber} (ชิ้นที่{' '}
                  {currentCardIndex + 1}/{currentRoundCardIds.length})
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  หมวดหมู่: {inspectedCard.categoryLabel}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className={`p-4 sm:p-5 rounded-3xl border-2 text-center space-y-3 shadow-inner relative overflow-hidden ${
              isInspectedEliminatedFake
                ? 'bg-slate-100 border-rose-300'
                : `${inspectedCard.pastelBg} ${inspectedCard.pastelBorder}`
            }`}
          >
            <Evidence3DPropTurntable card={inspectedCard} showCrimeCrowbarPair />

            <div className="space-y-1 relative z-10 pt-1">
              <div className="inline-flex items-center gap-2 text-xl font-black text-slate-800">
                <span>{inspectedCard.emoji}</span>
                <h4
                  className={`text-xl sm:text-2xl font-black ${
                    isInspectedEliminatedFake || currentTag === 'likely_fake'
                      ? 'text-slate-400 line-through'
                      : inspectedCard.pastelText
                  }`}
                >
                  {inspectedCard.titleTh}
                </h4>
              </div>
              <p className="text-sm text-slate-700 font-semibold max-w-md mx-auto leading-relaxed">
                {inspectedCard.subtitleTh}
              </p>
            </div>
          </div>

          {isInspectedEliminatedFake ? (
            <div className="p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-300 text-xs text-rose-950 font-bold">
              ✗ หมอชันสูตรยืนยันแล้ว: การ์ดใบนี้คือหลักฐานปลอมที่ฆาตกรใส่ตบตา!
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                สังเกตว่าใครในวงมีลักษณะตรงกับ &ldquo;{inspectedCard.titleTh}&rdquo;
                (สีเสื้อ, ทรงผม, เครื่องประดับ, หรืออวตาร) ที่ผู้ตายชี้ไว้ก่อนหมดสติ!
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentCardIndex <= 0}
                onClick={() => {
                  if (currentCardIndex > 0) {
                    onSelectCardId(currentRoundCardIds[currentCardIndex - 1]);
                    tableAudio.playCardFlip();
                  }
                }}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 disabled:opacity-30 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                ใบก่อน
              </button>
              <button
                type="button"
                disabled={currentCardIndex >= currentRoundCardIds.length - 1}
                onClick={() => {
                  if (currentCardIndex < currentRoundCardIds.length - 1) {
                    onSelectCardId(currentRoundCardIds[currentCardIndex + 1]);
                    tableAudio.playCardFlip();
                  }
                }}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 disabled:opacity-30 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                ใบถัดไป
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!isInspectedEliminatedFake && !isGameOver && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => onTagCard(inspectedCard.id, 'likely_real', e)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer flex items-center gap-1.5 ${
                    currentTag === 'likely_real'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  น่าจะจริง!
                </button>
                <button
                  type="button"
                  onClick={(e) => onTagCard(inspectedCard.id, 'likely_fake', e)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer flex items-center gap-1.5 ${
                    currentTag === 'likely_fake'
                      ? 'bg-rose-600 text-white'
                      : 'bg-rose-100 hover:bg-rose-200 text-rose-900'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                  น่าจะปลอม!
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
