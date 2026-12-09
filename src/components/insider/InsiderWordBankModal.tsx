import React, { useState, useMemo } from 'react';
import {
  Search,
  Dice5,
  Sparkles,
  Check,
  X,
  BookOpen,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import {
  InsiderWordCategoryId,
  INSIDER_WORD_CATEGORIES,
  ALL_INSIDER_CATEGORY_OPTIONS,
  TOTAL_INSIDER_WORDS_COUNT,
  getRandomInsiderWord,
  searchInsiderWords,
  InsiderWordItem,
} from '../../data/insider';

export interface InsiderWordBankModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectWord: (word: string, categoryLabel: string) => void;
  currentSelectedWord?: string;
  initialCategory?: InsiderWordCategoryId;
}

export const InsiderWordBankModal: React.FC<InsiderWordBankModalProps> = ({
  isOpen,
  onClose,
  onSelectWord,
  currentSelectedWord,
  initialCategory = 'all',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] =
    useState<InsiderWordCategoryId>(initialCategory);
  const [aiTopicInput, setAiTopicInput] = useState('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const filteredWords = useMemo(() => {
    return searchInsiderWords(searchQuery, activeCategory);
  }, [searchQuery, activeCategory]);

  const handleRandomRoll = () => {
    const picked = getRandomInsiderWord(activeCategory, currentSelectedWord);
    onSelectWord(picked.word, picked.categoryLabel);
    onClose();
  };

  const handleAiGenerate = async () => {
    if (isAiGenerating) return;
    setIsAiGenerating(true);
    setAiError(null);
    try {
      const res = await fetch('/api/insider/generate-word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: activeCategory,
          themePrompt: aiTopicInput.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error('API error');
      const data = await res.json();
      if (data.word) {
        onSelectWord(
          data.word,
          data.categoryLabel || 'AI เจเนอเรต (Gemini Flash)'
        );
        onClose();
      } else {
        throw new Error('ไม่สามารถสร้างคำได้');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการคิดคำ');
    } finally {
      setIsAiGenerating(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="คลังคำศัพท์ลับ Insider"
      subtitle={`${TOTAL_INSIDER_WORDS_COUNT} คำมาตรฐาน · คัดพิเศษสำหรับเล่นถาม-ตอบ`}
      icon={<BookOpen className="w-5 h-5 text-amber-950" />}
      maxWidth="3xl"
    >
      <div className="space-y-4">
        {/* Search Bar & Quick Roll Button */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาคำศัพท์ในคลัง 300 คำ (เช่น ชาเขียว, แมว, ชายหาด)..."
              className="w-full pl-9 pr-8 py-2.5 bg-white border border-amber-200/90 rounded-2xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-400 shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleRandomRoll}
            className="px-4 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-amber-950 font-black text-xs rounded-2xl flex items-center justify-center gap-2 shadow-xs cursor-pointer shrink-0 transition"
          >
            <Dice5 className="w-4 h-4" />
            <span>สุ่ม 1 คำในหมวดนี้ทันที</span>
          </button>
        </div>

        {/* Category Pills Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          {ALL_INSIDER_CATEGORY_OPTIONS.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-amber-400 text-amber-950 shadow-2xs'
                    : 'bg-white/80 hover:bg-amber-50 text-slate-700 border border-amber-200/60'
                }`}
              >
                <span>{cat.emoji}</span>
                <span>{cat.labelTh}</span>
              </button>
            );
          })}
        </div>

        {/* Word Grid / Cards Display */}
        <div className="bg-white/90 border border-amber-200/80 rounded-2xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 pb-1 border-b border-amber-100">
            <span>
              พบคำศัพท์ {filteredWords.length} คำ (แตะคำที่ต้องการเพื่อใช้ทันที)
            </span>
            {currentSelectedWord && (
              <span className="text-amber-800 font-extrabold truncate max-w-[200px]">
                คำปัจจุบัน: {currentSelectedWord}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[42vh] overflow-y-auto pr-1">
            {filteredWords.map((item: InsiderWordItem) => {
              const isSelected = item.word === currentSelectedWord;
              return (
                <button
                  key={`${item.categoryId}-${item.word}`}
                  type="button"
                  onClick={() => {
                    onSelectWord(item.word, item.categoryLabel);
                    onClose();
                  }}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer flex flex-col justify-between group ${
                    isSelected
                      ? 'bg-amber-100/90 border-amber-500 text-amber-950 font-black shadow-2xs ring-2 ring-amber-300'
                      : 'bg-stone-50/70 hover:bg-amber-50/80 border-slate-200/80 text-slate-800 hover:border-amber-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-xs font-bold leading-tight group-hover:text-amber-950">
                      {item.word}
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    )}
                  </div>
                  <span className="text-[10px] text-slate-600 mt-1 block">
                    {item.categoryLabel}
                  </span>
                </button>
              );
            })}

            {filteredWords.length === 0 && (
              <div className="col-span-full py-8 text-center text-xs text-slate-500 space-y-2">
                <p>ไม่พบคำที่ตรงกับ &quot;{searchQuery}&quot;</p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="px-3 py-1.5 bg-amber-100 text-amber-900 rounded-xl font-bold"
                >
                  ล้างคำค้นหา
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Gemini AI Word Generation Section */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-50 via-pink-50 to-amber-50 border border-rose-200/80 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-rose-950">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
            <span>หรือให้ AI ช่วยคิดคำใหม่นอกเหนือจาก 300 คำนี้:</span>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-2">
            <input
              type="text"
              value={aiTopicInput}
              onChange={(e) => setAiTopicInput(e.target.value)}
              placeholder="ระบุหัวข้อที่ต้องการ เช่น อวกาศ, ขนมหวาน, ฮีโร่..."
              className="w-full sm:flex-1 px-3 py-2 bg-white border border-rose-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 outline-none focus:border-rose-400"
            />
            <button
              type="button"
              disabled={isAiGenerating}
              onClick={handleAiGenerate}
              className="w-full sm:w-auto px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAiGenerating ? 'กำลังคิดคำ...' : 'คิดคำด้วย AI'}</span>
            </button>
          </div>
          {aiError && (
            <p className="text-[11px] font-bold text-rose-600">{aiError}</p>
          )}
        </div>
      </div>
    </BaseModal>
  );
};
