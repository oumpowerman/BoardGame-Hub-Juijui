import React, { useMemo, useState } from 'react';
import {
  Check,
  FolderOpen,
  Skull,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  DyingMessageEvidenceRound,
  FirestoreRoom,
} from '../../firebase/tableService';
import { getDyingMessageCardById } from '../../data/dyingMessageCards';
import { tableAudio } from '../../utils/tableAudio';
import { DyingMessageEvidenceInspectModal } from './DyingMessageFanDeckHand';
import { resolveCard3DPropDescriptor } from './three3d/dyingMessage3DModels';

interface DyingMessageMobileEvidenceSectionProps {
  room: FirestoreRoom;
  evidenceRounds: DyingMessageEvidenceRound[];
  isGameOver: boolean;
  compactDrawer?: boolean;
}

export const DyingMessageMobileEvidenceSection: React.FC<
  DyingMessageMobileEvidenceSectionProps
> = ({ room, evidenceRounds, isGameOver, compactDrawer = false }) => {
  const [activeTab, setActiveTab] = useState<'latest' | 'all' | number>(
    'latest'
  );
  const [inspectedCardId, setInspectedCardId] = useState<string | null>(null);
  const [inspectedRoundNumber, setInspectedRoundNumber] = useState<number>(1);
  const [cardTags, setCardTags] = useState<
    Record<string, 'likely_real' | 'likely_fake' | null>
  >({});

  const displayedRounds = useMemo(() => {
    if (evidenceRounds.length === 0) return [];
    if (activeTab === 'all') return evidenceRounds;
    if (typeof activeTab === 'number') {
      return evidenceRounds.filter((r) => r.roundNumber === activeTab);
    }
    return [evidenceRounds[evidenceRounds.length - 1]];
  }, [evidenceRounds, activeTab]);

  const handleTagCard = (
    cardId: string,
    tag: 'likely_real' | 'likely_fake' | null,
    e?: React.MouseEvent
  ) => {
    e?.stopPropagation();
    tableAudio.playCardFlip();
    setCardTags((prev) => ({
      ...prev,
      [cardId]: prev[cardId] === tag ? null : tag,
    }));
  };

  const handleOpenInspect = (cardId: string, roundNum: number) => {
    tableAudio.playCardFlip();
    setInspectedCardId(cardId);
    setInspectedRoundNumber(roundNum);
  };

  if (evidenceRounds.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      {/* Night Filter Tabs when multiple rounds exist */}
      {evidenceRounds.length > 1 && (
        <div className="p-2.5 rounded-2xl bg-white border border-amber-200 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-black text-slate-800">
            <FolderOpen className="w-3.5 h-3.5 text-amber-600" />
            <span>แฟ้มหลักฐานแต่ละคืน ({evidenceRounds.length} คืน)</span>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('latest')}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-black cursor-pointer ${
                activeTab === 'latest'
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              คืนล่าสุด (#{evidenceRounds[evidenceRounds.length - 1].roundNumber})
            </button>
            {evidenceRounds.map((r) => (
              <button
                key={r.roundNumber}
                type="button"
                onClick={() => setActiveTab(r.roundNumber)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-black cursor-pointer ${
                  activeTab === r.roundNumber
                    ? 'bg-purple-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                คืนที่ {r.roundNumber}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-black cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              เทียบทุกคืน
            </button>
          </div>
        </div>
      )}

      {displayedRounds.map((evRound) => (
        <div
          key={evRound.roundNumber}
          className={`rounded-3xl bg-white border border-amber-200 space-y-3 shadow-xs ${
            compactDrawer ? 'p-3.5' : 'p-4'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-purple-900 flex items-center gap-1.5">
              <Skull className="w-3.5 h-3.5 text-purple-600 shrink-0" />
              <span>
                เบาะแสมรณะคืนที่ {evRound.roundNumber} จากผู้ตาย:{' '}
                <strong>{evRound.victimName}</strong>
              </span>
            </div>
            <span className="text-[11px] font-bold text-sky-700">
              💡 แตะการ์ดเพื่อส่องโมเดล 3D 360° หรือแปะป้ายทดส่วนตัว
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {evRound.cardIds.map((cardId, idx) => {
              const card = getDyingMessageCardById(cardId);
              if (!card) return null;
              const propDescriptor = resolveCard3DPropDescriptor(card);
              const isEliminated = evRound.eliminatedFakeCardId === cardId;
              const isRealRevealed =
                isGameOver && evRound.realCardId === cardId;
              const currentTag = cardTags[cardId];

              return (
                <div
                  key={cardId}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenInspect(cardId, evRound.roundNumber)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenInspect(cardId, evRound.roundNumber);
                    }
                  }}
                  className={`p-3.5 rounded-2xl border-2 flex flex-col justify-between gap-2.5 text-left cursor-pointer select-none transition-all hover:shadow-md ${
                    isEliminated
                      ? 'bg-slate-100 border-rose-300 opacity-65'
                      : isRealRevealed
                      ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300 shadow-sm'
                      : currentTag === 'likely_real'
                      ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300'
                      : currentTag === 'likely_fake'
                      ? 'bg-rose-50 border-rose-400 opacity-80'
                      : `${card.pastelBg} ${card.pastelBorder}`
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`text-3xl shrink-0 ${
                            isEliminated ? 'grayscale opacity-60' : ''
                          }`}
                        >
                          {card.emoji}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-900 text-sky-300 text-[10px] font-black truncate">
                          🧊 {propDescriptor.labelTh}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-slate-500 shrink-0 tabular-nums">
                        #{idx + 1} · {card.categoryLabel}
                      </span>
                    </div>

                    <div>
                      <div
                        className={`text-sm font-black ${
                          isEliminated || currentTag === 'likely_fake'
                            ? 'text-slate-400 line-through'
                            : card.pastelText
                        }`}
                      >
                        {card.titleTh}
                      </div>
                      <div className="text-xs text-slate-700 font-semibold leading-snug">
                        {card.subtitleTh}
                      </div>
                    </div>

                    <div className="p-2 rounded-xl bg-white/75 border border-black/5 text-[11px] text-slate-600 leading-relaxed">
                      <span className="font-bold text-slate-800 mr-1">
                        คำใบ้:
                      </span>
                      <span>{card.hintPrompt}</span>
                    </div>
                  </div>

                  {isEliminated && (
                    <div className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-[11px] font-extrabold text-center">
                      ✗ หมอชันสูตรตัดหลักฐานเท็จใบนี้แล้ว
                    </div>
                  )}

                  {isRealRevealed && (
                    <div className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-extrabold flex items-center justify-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> เบาะแสจริงของผู้ตาย!
                    </div>
                  )}

                  {!isEliminated && !isGameOver && (
                    <div className="flex items-center gap-1.5 pt-2 border-t border-black/10">
                      <button
                        type="button"
                        onClick={(e) => handleTagCard(cardId, 'likely_real', e)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer flex items-center gap-1 ${
                          currentTag === 'likely_real'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                        }`}
                      >
                        <Check className="w-3 h-3" /> จริง
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleTagCard(cardId, 'likely_fake', e)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer flex items-center gap-1 ${
                          currentTag === 'likely_fake'
                            ? 'bg-rose-600 text-white'
                            : 'bg-rose-100 hover:bg-rose-200 text-rose-900'
                        }`}
                      >
                        <X className="w-3 h-3" /> ปลอม
                      </button>
                      <span className="ml-auto px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[11px] font-black flex items-center gap-1 shadow-2xs">
                        <ZoomIn className="w-3 h-3" /> ส่อง 3D
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      <DyingMessageEvidenceInspectModal
        inspectedCardId={inspectedCardId}
        inspectedRoundNumber={inspectedRoundNumber}
        evidenceRounds={evidenceRounds}
        cardTags={cardTags}
        isGameOver={isGameOver}
        onClose={() => setInspectedCardId(null)}
        onSelectCardId={(cid) => setInspectedCardId(cid)}
        onTagCard={handleTagCard}
      />
    </div>
  );
};
