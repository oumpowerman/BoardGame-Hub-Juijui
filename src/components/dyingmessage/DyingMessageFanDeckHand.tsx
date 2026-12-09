import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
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
  ZoomIn,
} from 'lucide-react';
import {
  DyingMessageEvidenceRound,
  FirestorePlayer,
} from '../../firebase/tableService';
import { getDyingMessageCardById } from '../../data/dyingMessageCards';
import { tableAudio } from '../../utils/tableAudio';
import { BaseModal } from '../ui/BaseModal';
import { Evidence3DPropTurntable } from './three3d/Evidence3DPropTurntable';
import { resolveCard3DPropDescriptor } from './three3d/dyingMessage3DModels';
import {
  SHOWCASE_PROP_LIST,
  ShowcasePropId,
  getShowcasePropById,
} from './three3d/dyingMessageShowcaseProps';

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
  const [inspectedCardId, setInspectedCardId] = useState<string | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);

  const midIndex = (candidateCardIds.length - 1) / 2;
  const isVictimMode = mode === 'victim_real';

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDownCard = (cardId: string) => {
    clearLongPress();
    longPressTriggeredRef.current = false;
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      tableAudio.playCardFlip();
      setInspectedCardId(cardId);
    }, 430);
  };

  const handleCardTap = (cardId: string) => {
    clearLongPress();
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    tableAudio.playCardFlip();
    onToggleCard(cardId);
  };

  const openInspectModal = (cardId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    clearLongPress();
    tableAudio.playCardFlip();
    setInspectedCardId(cardId);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-black text-slate-800 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-1.5">
          <span>
            {isVictimMode
              ? '🩸 พัดไพ่หลักฐาน 6 ใบ (แตะเลือก 1 ใบ · กดแว่นขยาย/ค้างเพื่อส่อง 3D)'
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
          {layoutMode === 'fan' ? 'สลับมุมมองตารางอ่านเต็ม' : 'สลับมุมมองพัดไพ่'}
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
              const propDesc = resolveCard3DPropDescriptor(card);

              return (
                <motion.div
                  key={cId}
                  role="button"
                  tabIndex={0}
                  onPointerDown={() => handlePointerDownCard(cId)}
                  onPointerUp={clearLongPress}
                  onPointerLeave={clearLongPress}
                  onPointerCancel={clearLongPress}
                  onClick={() => handleCardTap(cId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCardTap(cId);
                    }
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
                    marginLeft: idx === 0 ? 0 : '-12px',
                  }}
                  className={`relative w-30 sm:w-34 aspect-[3/4.2] rounded-2xl p-2.5 border-2 text-left flex flex-col justify-between select-none cursor-pointer shadow-xl ${
                    isSelected
                      ? isVictimMode
                        ? 'bg-purple-50 border-purple-400 ring-4 ring-purple-400/50 shadow-[0_0_25px_rgba(168,85,247,0.65)]'
                        : 'bg-rose-50 border-rose-400 ring-4 ring-rose-400/50 shadow-[0_0_25px_rgba(244,63,94,0.65)]'
                      : `${card.pastelBg} ${card.pastelBorder}`
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-2xl sm:text-3xl leading-none">
                      {card.emoji}
                    </span>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => openInspectModal(cId, e)}
                      aria-label={`ส่องโมเดล 3D ${card.titleTh}`}
                      title="เปิดส่องโมเดล 3D 360° และอ่านคำใบ้เต็ม"
                      className="px-1.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-sky-200 text-[9px] font-black inline-flex items-center gap-0.5 shadow cursor-pointer shrink-0"
                    >
                      <ZoomIn className="w-2.5 h-2.5 text-sky-300" />
                      <span>3D</span>
                    </button>
                  </div>

                  <div className="space-y-0.5 my-1">
                    <span className="inline-block px-1.5 py-0.2 rounded bg-black/10 text-slate-700 text-[9px] font-bold truncate max-w-full">
                      🧊 {propDesc.labelTh}
                    </span>
                    <div className="text-xs font-black text-slate-900 leading-tight line-clamp-2">
                      {card.titleTh}
                    </div>
                    <div className="text-[10px] text-slate-600 leading-tight line-clamp-2">
                      {card.subtitleTh}
                    </div>
                  </div>

                  <div className="text-[9px] font-bold text-slate-500 flex items-center justify-between pt-0.5 border-t border-black/10">
                    <span className="truncate">{card.categoryLabel}</span>
                    <span className="text-sky-700 font-black shrink-0">
                      แตะเลือก
                    </span>
                  </div>

                  {/* Floating Glowing Ghost Pointer / Blood Token or Fake Stamp */}
                  {isSelected && (
                    <motion.div
                      initial={{ scale: 1.6, y: -16, opacity: 0 }}
                      animate={{ scale: 1, y: 0, opacity: 1 }}
                      className={`absolute -top-3.5 -right-2 px-2 py-0.5 rounded-full text-[10px] font-black shadow-lg flex items-center gap-1 ${
                        isVictimMode
                          ? 'bg-purple-600 text-white border border-purple-200'
                          : 'bg-rose-600 text-white border border-rose-200'
                      }`}
                    >
                      <span>
                        {isVictimMode ? '🩸👆 ชี้ใบนี้' : `🎭 ปลอม #${pickOrder}`}
                      </span>
                    </motion.div>
                  )}
                </motion.div>
              );
            })}
          </div>
          <div className="mt-2 text-center text-[11px] font-bold text-slate-300">
            💡 แตะไพ่เพื่อเลือก · แตะปุ่ม <span className="text-sky-300">🔍 3D</span> มุมขวาบนของไพ่ (หรือกดค้าง) เพื่อหมุนดูโมเดล 3D และอ่านคำใบ้เต็ม
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {candidateCardIds.map((cId) => {
            const card = getDyingMessageCardById(cId);
            if (!card) return null;
            const isSelected = selectedIds.includes(cId);
            const propDesc = resolveCard3DPropDescriptor(card);
            return (
              <div
                key={cId}
                role="button"
                tabIndex={0}
                onClick={() => handleCardTap(cId)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCardTap(cId);
                  }
                }}
                className={`p-3.5 rounded-2xl border-2 text-left flex flex-col justify-between gap-2 cursor-pointer transition-all ${
                  isSelected
                    ? isVictimMode
                      ? 'bg-purple-100 border-purple-500 ring-2 ring-purple-300'
                      : 'bg-rose-100 border-rose-500 ring-2 ring-rose-300'
                    : `${card.pastelBg} ${card.pastelBorder}`
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span className="text-2xl shrink-0">{card.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-black text-slate-900">
                        {card.titleTh}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-slate-900 text-sky-300 text-[9px] font-black">
                        🧊 {propDesc.labelTh}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-700 font-semibold leading-snug mt-0.5">
                      {card.subtitleTh}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => openInspectModal(cId, e)}
                    className="px-2 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-sky-200 text-[10px] font-black inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <ZoomIn className="w-3 h-3 text-sky-300" />
                    <span>ส่อง 3D</span>
                  </button>
                </div>

                <div className="p-2 rounded-xl bg-white/75 border border-black/5 text-[11px] text-slate-700 leading-relaxed flex items-start justify-between gap-2">
                  <div>
                    <span className="font-black text-slate-900 mr-1">
                      คำใบ้เต็ม:
                    </span>
                    <span>{card.hintPrompt}</span>
                  </div>
                  {isSelected && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-black shrink-0">
                      {isVictimMode ? '🩸👆 เลือกแล้ว' : '🎭 เลือกแล้ว'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Cards Full Detail & 3D Quick-Preview Strip */}
      {selectedIds.length > 0 && (
        <div
          className={`p-3 rounded-2xl border-2 space-y-2 ${
            isVictimMode
              ? 'bg-purple-50/90 border-purple-300'
              : 'bg-rose-50/90 border-rose-300'
          }`}
        >
          <div className="text-[11px] font-black text-slate-800 flex items-center justify-between">
            <span>
              {isVictimMode
                ? '🩸 การ์ดที่คุณกำลังชี้เป็นเบาะแสจริง:'
                : `🎭 การ์ดหลักฐานเท็จที่คุณเลือก (${selectedIds.length}/2 ใบ):`}
            </span>
            <span className="text-[10px] font-bold text-slate-500">
              ตรวจสอบคำใบ้เต็มก่อนกดยืนยัน
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {selectedIds.map((cId, i) => {
              const card = getDyingMessageCardById(cId);
              if (!card) return null;
              const propDesc = resolveCard3DPropDescriptor(card);
              return (
                <div
                  key={cId}
                  className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2.5 shadow-2xs"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="text-2xl shrink-0">{card.emoji}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-slate-900">
                          {!isVictimMode && `#${i + 1} `}
                          {card.titleTh}
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-900 text-sky-300 text-[9px] font-black">
                          🧊 {propDesc.labelTh}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-700 font-semibold leading-snug">
                        {card.subtitleTh}
                      </p>
                      <p className="text-[10px] text-slate-500 leading-snug mt-0.5">
                        💡 {card.hintPrompt}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => openInspectModal(cId, e)}
                    className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-black inline-flex items-center gap-1 shrink-0 cursor-pointer shadow-2xs"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>ส่อง 3D</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 360° 3D Inspect Modal for Night Fan-Deck Candidate Cards */}
      <DyingMessageEvidenceInspectModal
        inspectedCardId={inspectedCardId}
        inspectedRoundNumber={1}
        evidenceRounds={[]}
        customCardIds={candidateCardIds}
        customContextSubtitle={
          isVictimMode
            ? 'พัดไพ่เบาะแสมรณะของผู้ตาย (เลือกได้ 1 ใบ)'
            : 'พัดไพ่เบาะแสเท็จของฆาตกร (เลือกได้ 2 ใบ)'
        }
        selectedCardIds={selectedIds}
        selectionActionLabel={
          isVictimMode
            ? '🩸👆 เลือกวางโทเคนนิ้วชี้บนใบนี้'
            : '🎭 เลือกใช้เป็นหลักฐานเท็จ'
        }
        onToggleSelectCard={(cid) => {
          tableAudio.playCardFlip();
          onToggleCard(cid);
        }}
        cardTags={{}}
        isGameOver={false}
        onClose={() => setInspectedCardId(null)}
        onSelectCardId={(cid) => setInspectedCardId(cid)}
        onTagCard={() => {}}
      />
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
 * Magnifying-Glass Evidence & 3D Showcase Spotlight Modal (Standardized BaseModal on iPad & Mobile)
 */
export const DyingMessageEvidenceInspectModal: React.FC<{
  inspectedCardId: string | null;
  inspectedRoundNumber: number;
  inspectedShowcaseId?: ShowcasePropId | null;
  evidenceRounds: DyingMessageEvidenceRound[];
  customCardIds?: string[];
  customContextSubtitle?: string;
  selectedCardIds?: string[];
  selectionActionLabel?: string;
  onToggleSelectCard?: (cardId: string) => void;
  cardTags: Record<string, 'likely_real' | 'likely_fake' | null>;
  isGameOver: boolean;
  onClose: () => void;
  onSelectCardId: (cardId: string) => void;
  onSelectShowcaseId?: (showcaseId: ShowcasePropId) => void;
  onTagCard: (
    cardId: string,
    tag: 'likely_real' | 'likely_fake' | null,
    e?: React.MouseEvent
  ) => void;
}> = ({
  inspectedCardId,
  inspectedRoundNumber,
  inspectedShowcaseId = null,
  evidenceRounds,
  customCardIds,
  customContextSubtitle,
  selectedCardIds,
  selectionActionLabel,
  onToggleSelectCard,
  cardTags,
  isGameOver,
  onClose,
  onSelectCardId,
  onSelectShowcaseId,
  onTagCard,
}) => {
  const inspectedCard = inspectedCardId
    ? getDyingMessageCardById(inspectedCardId)
    : null;
  const showcaseEntry = !inspectedCard
    ? getShowcasePropById(inspectedShowcaseId)
    : null;

  const isOpen = Boolean(inspectedCard || showcaseEntry);

  const currentRoundEvidence = evidenceRounds.find(
    (r) => r.roundNumber === inspectedRoundNumber
  );
  const currentRoundCardIds =
    customCardIds && customCardIds.length > 0
      ? customCardIds
      : currentRoundEvidence?.cardIds || [];
  const currentCardIndex = inspectedCardId
    ? currentRoundCardIds.indexOf(inspectedCardId)
    : -1;
  const currentTag = inspectedCardId ? cardTags[inspectedCardId] : null;
  const isInspectedEliminatedFake = Boolean(
    inspectedCardId &&
      currentRoundEvidence?.eliminatedFakeCardId === inspectedCardId
  );
  const isRealTruthRevealed = Boolean(
    isGameOver &&
      inspectedCardId &&
      currentRoundEvidence?.realCardId === inspectedCardId
  );
  const isCardSelectedInDeck = Boolean(
    inspectedCardId && selectedCardIds?.includes(inspectedCardId)
  );

  const showcaseIndex = showcaseEntry
    ? SHOWCASE_PROP_LIST.findIndex((item) => item.id === showcaseEntry.id)
    : -1;

  const modalTitle = inspectedCard
    ? `${inspectedCard.emoji} ${inspectedCard.titleTh} (${inspectedCard.categoryLabel})`
    : showcaseEntry
    ? showcaseEntry.titleTh
    : '';

  const modalSubtitle = inspectedCard
    ? customContextSubtitle
      ? `${customContextSubtitle} · ใบที่ ${currentCardIndex + 1}/${Math.max(
          currentRoundCardIds.length,
          1
        )}`
      : `แว่นขยายส่องหลักฐาน 3D · คืนที่ ${inspectedRoundNumber} (ชิ้นที่ ${
          currentCardIndex + 1
        }/${Math.max(currentRoundCardIds.length, 1)})`
    : showcaseEntry
    ? `วัตถุพยานบนโต๊ะ 3D · ชิ้นที่ ${showcaseIndex + 1}/${
        SHOWCASE_PROP_LIST.length
      } · ${showcaseEntry.categoryLabel}`
    : '';

  const modalFooter = inspectedCard ? (
    <div className="w-full flex flex-wrap items-center justify-between gap-2">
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
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 disabled:opacity-30 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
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
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 disabled:opacity-30 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          ใบถัดไป
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {onToggleSelectCard ? (
        <button
          type="button"
          onClick={() => onToggleSelectCard(inspectedCard.id)}
          className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1.5 shadow-2xs ${
            isCardSelectedInDeck
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-purple-600 hover:bg-purple-700 text-white'
          }`}
        >
          <Check className="w-3.5 h-3.5" />
          <span>
            {isCardSelectedInDeck
              ? 'เลือกใบนี้แล้ว (แตะเพื่อยกเลิก)'
              : selectionActionLabel || 'เลือกการ์ดใบนี้'}
          </span>
        </button>
      ) : (
        !isInspectedEliminatedFake &&
        !isGameOver &&
        evidenceRounds.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => onTagCard(inspectedCard.id, 'likely_real', e)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer flex items-center gap-1.5 ${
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
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer flex items-center gap-1.5 ${
                currentTag === 'likely_fake'
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-100 hover:bg-rose-200 text-rose-900'
              }`}
            >
              <X className="w-3.5 h-3.5" />
              น่าจะปลอม!
            </button>
          </div>
        )
      )}
    </div>
  ) : showcaseEntry ? (
    <div className="w-full flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={showcaseIndex <= 0}
          onClick={() => {
            if (showcaseIndex > 0 && onSelectShowcaseId) {
              onSelectShowcaseId(SHOWCASE_PROP_LIST[showcaseIndex - 1].id);
              tableAudio.playCardFlip();
            }
          }}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 disabled:opacity-30 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          ชิ้นก่อนหน้า
        </button>
        <button
          type="button"
          disabled={showcaseIndex >= SHOWCASE_PROP_LIST.length - 1}
          onClick={() => {
            if (
              showcaseIndex < SHOWCASE_PROP_LIST.length - 1 &&
              onSelectShowcaseId
            ) {
              onSelectShowcaseId(SHOWCASE_PROP_LIST[showcaseIndex + 1].id);
              tableAudio.playCardFlip();
            }
          }}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 disabled:opacity-30 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          ชิ้นถัดไป
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer"
      >
        กลับไปโต๊ะ 3D
      </button>
    </div>
  ) : undefined;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="xl"
      title={modalTitle}
      subtitle={modalSubtitle}
      accentBarClass={
        isInspectedEliminatedFake
          ? 'bg-gradient-to-r from-rose-500 via-red-500 to-amber-500'
          : 'bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-500'
      }
      panelBorderClass={
        isInspectedEliminatedFake
          ? 'border-rose-400'
          : inspectedCard?.pastelBorder ||
            showcaseEntry?.pastelBorder ||
            'border-sky-300'
      }
      headerLeading={
        <div
          className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shadow-xs ${
            isInspectedEliminatedFake ? 'bg-rose-600' : 'bg-sky-500'
          }`}
        >
          <Search className="w-4 h-4" />
        </div>
      }
      footer={modalFooter}
    >
      {inspectedCard && (
        <div className="space-y-3 select-none">
          <div
            className={`p-3.5 sm:p-4 rounded-2xl border-2 text-center space-y-3 shadow-inner relative overflow-hidden ${
              isInspectedEliminatedFake
                ? 'bg-slate-100 border-rose-300'
                : `${inspectedCard.pastelBg} ${inspectedCard.pastelBorder}`
            }`}
          >
            <Evidence3DPropTurntable card={inspectedCard} showCrimeCrowbarPair />

            <div className="space-y-1.5 relative z-10 pt-0.5">
              <div className="inline-flex items-center gap-2 text-xl font-black text-slate-800">
                <span>{inspectedCard.emoji}</span>
                <h4
                  className={`text-lg sm:text-xl font-black ${
                    isInspectedEliminatedFake || currentTag === 'likely_fake'
                      ? 'text-slate-400 line-through'
                      : inspectedCard.pastelText
                  }`}
                >
                  {inspectedCard.titleTh}
                </h4>
              </div>
              <p className="text-xs sm:text-sm text-slate-800 font-bold max-w-md mx-auto leading-relaxed">
                {inspectedCard.subtitleTh}
              </p>
              <div className="mt-1.5 px-3 py-2 rounded-xl bg-white/80 border border-black/10 text-xs text-slate-700 font-semibold max-w-md mx-auto leading-relaxed">
                <span className="font-black text-slate-900 mr-1">
                  คำใบ้สืบสวน:
                </span>
                <span>{inspectedCard.hintPrompt}</span>
              </div>
            </div>
          </div>

          {isRealTruthRevealed && (
            <div className="p-3 rounded-2xl bg-amber-100 border-2 border-amber-400 text-xs text-amber-950 font-black flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                🩸👆 เฉลย: การ์ดใบนี้คือเบาะแสจริงที่วิญญาณผู้ตายชี้ไว้!
              </span>
            </div>
          )}

          {isInspectedEliminatedFake ? (
            <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-300 text-xs text-rose-950 font-bold">
              ✗ หมอชันสูตรยืนยันแล้ว: การ์ดใบนี้คือหลักฐานปลอมที่ฆาตกรใส่ตบตา!
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                สังเกตว่าใครในวงมีลักษณะตรงกับ &ldquo;{inspectedCard.titleTh}&rdquo;
                (สีเสื้อ, ทรงผม, เครื่องประดับ, หรืออวตาร) ที่ผู้ตายชี้ไว้ก่อนหมดสติ!
              </span>
            </div>
          )}
        </div>
      )}

      {showcaseEntry && (
        <div className="space-y-3 select-none">
          <div
            className={`p-3.5 sm:p-4 rounded-2xl border-2 text-center space-y-3 shadow-inner relative overflow-hidden ${showcaseEntry.pastelBg} ${showcaseEntry.pastelBorder}`}
          >
            <Evidence3DPropTurntable
              card={showcaseEntry.virtualCard}
              showcasePropId={showcaseEntry.id}
            />

            <div className="space-y-1 relative z-10 pt-0.5">
              <div className="inline-flex items-center gap-2 text-xl font-black text-slate-800">
                <span>{showcaseEntry.emoji}</span>
                <h4 className={`text-lg sm:text-xl font-black ${showcaseEntry.pastelText}`}>
                  {showcaseEntry.titleTh}
                </h4>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 font-semibold max-w-md mx-auto leading-relaxed">
                {showcaseEntry.subtitleTh}
              </p>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-950 flex items-start gap-2 leading-relaxed">
            <Sparkles className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <span>{showcaseEntry.detailTh}</span>
          </div>
        </div>
      )}
    </BaseModal>
  );
};
