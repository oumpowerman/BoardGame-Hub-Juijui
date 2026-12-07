import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Film,
  Image as ImageIcon,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CommercialConfigDoc,
  updateCommercialConfig,
} from '../../firebase/commercialService';
import {
  DEFAULT_HOW_TO_PLAY_CARDS,
  HowToPlayMediaCard,
  HowToPlayMediaType,
  resolveHowToPlayMedia,
  sanitizeHowToPlayCards,
} from '../../utils/howToPlayMedia';
import { HowToPlayMediaSurface } from '../landing/LandingHowToPlayShowcase';

interface SuperAdminHowToPlayCardsEditorProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
}

const ACCORDION_EASE = [0.22, 1, 0.36, 1] as const;

export const SuperAdminHowToPlayCardsEditor: React.FC<
  SuperAdminHowToPlayCardsEditorProps
> = ({ config, notify }) => {
  const prefersReducedMotion = useReducedMotion();
  const [cards, setCards] = useState<HowToPlayMediaCard[]>(() =>
    sanitizeHowToPlayCards(config.howToPlayCards)
  );
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    const initial = sanitizeHowToPlayCards(config.howToPlayCards);
    if (initial.length <= 4) {
      return new Set(initial.map((c) => c.id));
    }
    return new Set();
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const nextCards = sanitizeHowToPlayCards(config.howToPlayCards);
    setCards(nextCards);
    setExpandedIds((prev) => {
      const validIds = new Set(nextCards.map((c) => c.id));
      const kept = new Set(Array.from(prev).filter((id) => validIds.has(id)));
      if (kept.size === 0 && nextCards.length <= 4) {
        return new Set(nextCards.map((c) => c.id));
      }
      return kept;
    });
  }, [config.howToPlayCards]);

  const allExpanded =
    cards.length > 0 && cards.every((card) => expandedIds.has(card.id));

  const toggleExpandCard = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleToggleAll = () => {
    if (allExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(cards.map((c) => c.id)));
    }
  };

  const handleUpdateCard = (
    idx: number,
    patch: Partial<HowToPlayMediaCard>
  ) => {
    setCards((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleAddCard = (mediaType: HowToPlayMediaType) => {
    const nextNumber = cards.length + 1;
    const paddedNumber = String(nextNumber).padStart(2, '0');
    const newId = `htp-custom-${Date.now()}-${nextNumber}`;
    const newCard: HowToPlayMediaCard = {
      id: newId,
      stepLabel: `การ์ดที่ ${paddedNumber}`,
      title:
        mediaType === 'video'
          ? 'วิดีโอตัวอย่างการเล่นจริง'
          : 'ภาพบรรยากาศโต๊ะบอร์ดเกม',
      caption: '',
      mediaType,
      mediaUrl: '',
    };
    setCards((prev) => [...prev, newCard]);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.add(newId);
      return next;
    });
  };

  const handleMoveCard = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= cards.length) return;
    setCards((prev) => {
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
  };

  const handleDeleteCard = (idx: number) => {
    if (cards.length <= 1) {
      notify('error', 'ต้องมีการ์ดอย่างน้อย 1 ใบ (หรือกดรีเซ็ตค่าเริ่มต้น)');
      return;
    }
    const targetId = cards[idx]?.id;
    setCards((prev) => prev.filter((_, i) => i !== idx));
    if (targetId) {
      setExpandedIds((prev) => {
        if (!prev.has(targetId)) return prev;
        const next = new Set(prev);
        next.delete(targetId);
        return next;
      });
    }
  };

  const handleResetDefaults = () => {
    const defaults = DEFAULT_HOW_TO_PLAY_CARDS.map((c) => ({ ...c }));
    setCards(defaults);
    setExpandedIds(new Set(defaults.map((c) => c.id)));
    notify(
      'success',
      'โหลดชุดการ์ดตัวอย่างเริ่มต้นแล้ว กด "บันทึกการ์ดวิธีเริ่มเล่น" เพื่อยืนยัน'
    );
  };

  const handleSave = async () => {
    const invalidEntries = cards
      .map((card, idx) => ({
        id: card.id,
        idx,
        valid: resolveHowToPlayMedia(card.mediaUrl, card.mediaType).isValid,
      }))
      .filter((entry) => !entry.valid);

    if (invalidEntries.length > 0) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const entry of invalidEntries) {
          next.add(entry.id);
        }
        return next;
      });
      notify(
        'error',
        `การ์ดใบที่ ${invalidEntries
          .map((e) => e.idx + 1)
          .join(', ')} ยังไม่มีลิงก์รูปหรือวิดีโอที่ถูกต้อง (ต้องเป็น https:// เช่น ลิงก์แชร์ Google Drive)`
      );
      return;
    }

    setIsSaving(true);
    try {
      const cleaned = sanitizeHowToPlayCards(cards);
      await updateCommercialConfig({ howToPlayCards: cleaned });
      notify(
        'success',
        `บันทึกการ์ดสื่อวิธีเริ่มเล่น ${cleaned.length} ใบเรียบร้อย หน้า Landing Page อัปเดตทันที`
      );
    } catch (err) {
      notify(
        'error',
        err instanceof Error
          ? err.message
          : 'ไม่สามารถบันทึกการ์ดวิธีเริ่มเล่นได้'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="lg:col-span-12 w-full rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="min-w-0">
          <div className="text-[11px] font-mono tracking-[0.08em] text-amber-700 font-semibold tabular-nums">
            Landing Page · How-To-Play Carousel · ทั้งหมด {cards.length} ใบ (เพิ่มได้ไม่จำกัด)
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
            การ์ดสื่อวิธีเริ่มเล่น (รูป Google Drive &amp; วิดีโอวนลูป)
          </h3>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            การ์ดทั้งหมดจะไหลสไลด์วนลูปอัตโนมัติในส่วน &ldquo;วิธีเริ่มเล่น&rdquo; ของหน้าแรก
            วางลิงก์แชร์จาก <strong>Google Drive</strong> (ตั้งค่าแชร์เป็น <em>ทุกคนที่มีลิงก์ดูได้</em>) หรือวางลิงก์วิดีโอ <span className="font-mono">.mp4</span> ได้เลย
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {cards.length > 1 && (
            <button
              type="button"
              onClick={handleToggleAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              {allExpanded ? (
                <>
                  <ChevronsDownUp className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span>พับทั้งหมด</span>
                </>
              ) : (
                <>
                  <ChevronsUpDown className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span>กางทั้งหมด</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleAddCard('image')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>เพิ่มการ์ดรูปภาพ</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddCard('video')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Film className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>เพิ่มการ์ดวิดีโอวนลูป</span>
          </button>
        </div>
      </div>

      {/* Collapsible Cards Editor List */}
      <div className="space-y-2.5">
        {cards.map((card, idx) => {
          const resolved = resolveHowToPlayMedia(card.mediaUrl, card.mediaType);
          const hasUrl = card.mediaUrl.trim().length > 0;
          const isExpanded = expandedIds.has(card.id);
          const orderNum = String(idx + 1).padStart(2, '0');

          return (
            <div
              key={card.id}
              className={`rounded-xl border transition-colors ${
                isExpanded
                  ? 'border-amber-300/80 bg-slate-50/70'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              {/* Compact Accordion Header */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
                <button
                  type="button"
                  onClick={() => toggleExpandCard(card.id)}
                  aria-expanded={isExpanded}
                  className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer group"
                >
                  <div className="w-14 h-9 rounded-md overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                    <HowToPlayMediaSurface card={card} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs font-bold text-amber-800 tabular-nums shrink-0">
                        #{orderNum}
                      </span>
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {card.title || 'การ์ดไม่มีชื่อ'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 truncate">
                      <span className="truncate">{card.stepLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        {card.mediaType === 'video' ? (
                          <Film className="w-3 h-3 text-slate-400" />
                        ) : (
                          <ImageIcon className="w-3 h-3 text-slate-400" />
                        )}
                        <span>
                          {card.mediaType === 'video' ? 'วิดีโอ' : 'รูปภาพ'}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      {resolved.isValid ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>พร้อมแสดง</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-medium shrink-0">
                          <AlertCircle className="w-3 h-3" />
                          <span>{hasUrl ? 'ลิงก์ไม่ถูกต้อง' : 'รอลิงก์สื่อ'}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                {/* Row Quick Controls */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveCard(idx, -1)}
                    aria-label={`เลื่อนการ์ดที่ ${idx + 1} ขึ้น`}
                    className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5 text-slate-700" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === cards.length - 1}
                    onClick={() => handleMoveCard(idx, 1)}
                    aria-label={`เลื่อนการ์ดที่ ${idx + 1} ลง`}
                    className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5 text-slate-700" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCard(idx)}
                    aria-label={`ลบการ์ดที่ ${idx + 1}`}
                    className="p-2 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleExpandCard(card.id)}
                    aria-label={isExpanded ? 'พับการ์ด' : 'กางการ์ด'}
                    className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer ml-0.5"
                  >
                    <motion.span
                      className="block"
                      animate={
                        prefersReducedMotion
                          ? undefined
                          : { rotate: isExpanded ? 180 : 0 }
                      }
                      transition={{ duration: 0.2, ease: ACCORDION_EASE }}
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </motion.span>
                  </button>
                </div>
              </div>

              {/* Expandable Form Body */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    key="editor-body"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { height: 0, opacity: 0 }
                    }
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={
                      prefersReducedMotion
                        ? undefined
                        : { height: 0, opacity: 0 }
                    }
                    transition={{ duration: 0.22, ease: ACCORDION_EASE }}
                    className="overflow-hidden"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 px-4 pb-4 pt-3 border-t border-slate-200/80">
                      {/* Left: Live Miniature Preview */}
                      <div className="lg:col-span-4 flex flex-col gap-2">
                        <div className="aspect-[16/10] w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                          <HowToPlayMediaSurface card={card} />
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                          ตัวอย่างสัดส่วนจริง 16:10 · ลำดับ #{orderNum}
                        </div>
                      </div>

                      {/* Right: Fields */}
                      <div className="lg:col-span-8 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              ชนิดสื่อ
                            </label>
                            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-200/70">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateCard(idx, { mediaType: 'image' })
                                }
                                className={`py-1.5 px-2 rounded-md text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                                  card.mediaType === 'image'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                                รูปภาพ
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateCard(idx, { mediaType: 'video' })
                                }
                                className={`py-1.5 px-2 rounded-md text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                                  card.mediaType === 'video'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Film className="w-3.5 h-3.5 shrink-0" />
                                วิดีโอ
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              ป้ายขั้นสั้นๆ
                            </label>
                            <input
                              type="text"
                              value={card.stepLabel}
                              onChange={(e) =>
                                handleUpdateCard(idx, {
                                  stepLabel: e.target.value,
                                })
                              }
                              maxLength={40}
                              placeholder="เช่น ขั้นตอนที่ 01"
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-amber-600"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              หัวข้อการ์ด
                            </label>
                            <input
                              type="text"
                              value={card.title}
                              onChange={(e) =>
                                handleUpdateCard(idx, { title: e.target.value })
                              }
                              maxLength={100}
                              placeholder="ชื่อขั้นตอนหรือตัวอย่าง"
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-amber-600"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            ลิงก์ Google Drive หรือ URL{' '}
                            {card.mediaType === 'video'
                              ? 'วิดีโอ (.mp4 / Drive)'
                              : 'รูปภาพ (Drive / https://)'}
                          </label>
                          <input
                            type="text"
                            value={card.mediaUrl}
                            onChange={(e) =>
                              handleUpdateCard(idx, {
                                mediaUrl: e.target.value,
                              })
                            }
                            maxLength={600}
                            placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-600"
                          />
                          {hasUrl && (
                            <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                              {resolved.isValid ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  <span className="text-emerald-700 font-medium">
                                    {resolved.isGoogleDrive
                                      ? 'ตรวจพบลิงก์ Google Drive อัตโนมัติ พร้อมแสดงผลแล้ว'
                                      : 'ลิงก์ถูกต้องพร้อมแสดงผล'}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                  <span className="text-rose-700 font-medium">
                                    รองรับเฉพาะลิงก์ https:// (เช่น ลิงก์แชร์ Google Drive หรือไฟล์ .mp4)
                                  </span>
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            คำอธิบายสั้นๆ ใต้ภาพ (ไม่บังคับ)
                          </label>
                          <input
                            type="text"
                            value={card.caption}
                            onChange={(e) =>
                              handleUpdateCard(idx, { caption: e.target.value })
                            }
                            maxLength={240}
                            placeholder="คำอธิบาย 1–2 บรรทัดให้ลูกค้าเข้าใจทันที"
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:border-amber-600"
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <button
          type="button"
          onClick={handleResetDefaults}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          รีเซ็ตการ์ดเริ่มต้น ({DEFAULT_HOW_TO_PLAY_CARDS.length} ใบ)
        </button>

        <button
          type="button"
          disabled={isSaving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap tabular-nums"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          บันทึกการ์ดวิธีเริ่มเล่น ({cards.length} ใบ)
        </button>
      </div>
    </section>
  );
};
