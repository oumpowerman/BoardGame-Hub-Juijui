import React, { useState } from 'react';
import {
  Dice5,
  BookOpen,
  Sparkles,
  Edit3,
  RefreshCw,
  Check,
} from 'lucide-react';
import {
  InsiderWordCategoryId,
  ALL_INSIDER_CATEGORY_OPTIONS,
  TOTAL_INSIDER_WORDS_COUNT,
  getRandomInsiderWord,
} from '../../data/insider';
import { InsiderWordBankModal } from './InsiderWordBankModal';

export interface InsiderWordSelectorProps {
  selectedCategory: InsiderWordCategoryId;
  onCategoryChange: (cat: InsiderWordCategoryId) => void;
  customWord?: string;
  onCustomWordChange?: (word: string) => void;
  currentSecretWord?: string;
  onDirectWordPick?: (word: string, categoryLabel: string) => void;
  variant?: 'lobby' | 'master_reroll';
  disabled?: boolean;
}

export const InsiderWordSelector: React.FC<InsiderWordSelectorProps> = ({
  selectedCategory,
  onCategoryChange,
  customWord = '',
  onCustomWordChange,
  currentSecretWord,
  onDirectWordPick,
  variant = 'lobby',
  disabled = false,
}) => {
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [customInput, setCustomInput] = useState(customWord);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  const handleRollRandom = () => {
    const picked = getRandomInsiderWord(selectedCategory, currentSecretWord);
    if (onDirectWordPick) {
      onDirectWordPick(picked.word, picked.categoryLabel);
    } else if (onCustomWordChange) {
      onCustomWordChange(picked.word);
    }
  };

  const handleApplyCustomInput = () => {
    const clean = customInput.trim();
    if (!clean) return;
    if (onDirectWordPick) {
      onDirectWordPick(clean, 'คำที่กำหนดเอง');
      setCustomInput('');
    } else if (onCustomWordChange) {
      onCustomWordChange(clean);
    }
  };

  const handleQuickAiGenerate = async () => {
    if (isGeneratingAi || disabled) return;
    setIsGeneratingAi(true);
    try {
      const res = await fetch('/api/insider/generate-word', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: selectedCategory }),
      });
      if (!res.ok) throw new Error('API Error');
      const data = await res.json();
      if (data.word) {
        if (onDirectWordPick) {
          onDirectWordPick(
            data.word,
            data.categoryLabel || 'AI เจเนอเรต (Gemini Flash)'
          );
        } else if (onCustomWordChange) {
          onCustomWordChange(data.word);
        }
      }
    } catch {
      // Fallback to random bank
      handleRollRandom();
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleSelectFromModal = (word: string, categoryLabel: string) => {
    if (onDirectWordPick) {
      onDirectWordPick(word, categoryLabel);
    } else if (onCustomWordChange) {
      onCustomWordChange(word);
    }
  };

  return (
    <div className="space-y-3">
      {/* Category Dropdown and Action Buttons Row */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
            <span>หมวดหมู่คำศัพท์ลับ ({TOTAL_INSIDER_WORDS_COUNT} คำ):</span>
          </label>
          <button
            type="button"
            disabled={disabled}
            onClick={() => setIsBankModalOpen(true)}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-2.5 py-1 rounded-xl transition cursor-pointer shadow-2xs"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-700" />
            <span>📖 เปิดดูคลัง 300 คำ</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <select
            disabled={disabled}
            value={selectedCategory}
            onChange={(e) =>
              onCategoryChange(e.target.value as InsiderWordCategoryId)
            }
            className="flex-1 px-3 py-2.5 text-xs font-bold bg-white border border-amber-300 rounded-xl text-slate-800 focus:outline-none focus:border-amber-500 shadow-2xs"
          >
            {ALL_INSIDER_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.emoji} {opt.labelTh}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={disabled}
            onClick={handleRollRandom}
            className="px-3.5 py-2.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-amber-950 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs shrink-0"
            title="สุ่มคำศัพท์ใหม่จากคลัง 300 คำ"
          >
            {variant === 'master_reroll' ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>สุ่มเปลี่ยนคำใหม่</span>
              </>
            ) : (
              <>
                <Dice5 className="w-3.5 h-3.5" />
                <span>สุ่มคำตัวอย่าง</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={disabled || isGeneratingAi}
            onClick={handleQuickAiGenerate}
            className="px-3.5 py-2.5 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs shrink-0"
            title="ให้ AI ช่วยคิดคำใหม่สดๆ"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isGeneratingAi ? 'กำลังคิดคำ...' : 'สุ่มด้วย AI'}</span>
          </button>
        </div>
      </div>

      {/* Custom Word Manual Input / Current Word Preview */}
      <div className="p-3 bg-white/90 border border-amber-200/90 rounded-2xl space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700">
          <span className="flex items-center gap-1">
            <Edit3 className="w-3.5 h-3.5 text-slate-500" />
            <span>
              {variant === 'master_reroll'
                ? 'หรือพิมพ์คำศัพท์ลับเอง:'
                : 'หรือพิมพ์กำหนดคำล่วงหน้า (เว้นว่างเพื่อสุ่ม):'}
            </span>
          </span>
          {currentSecretWord && (
            <span className="text-[11px] font-extrabold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-lg">
              คำปัจจุบัน: &quot;{currentSecretWord}&quot;
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            maxLength={50}
            disabled={disabled}
            value={variant === 'lobby' ? customWord : customInput}
            onChange={(e) => {
              if (variant === 'lobby') {
                onCustomWordChange?.(e.target.value);
              } else {
                setCustomInput(e.target.value);
              }
            }}
            placeholder={
              variant === 'master_reroll'
                ? 'พิมพ์คำลับใหม่ เช่น หมูเด้ง, ตลาดพลู...'
                : 'เว้นว่างเพื่อสุ่มจาก 300 คำ หรือพิมพ์คำที่ต้องการ...'
            }
            className="flex-1 px-3 py-2 text-xs font-semibold bg-rose-50/40 border border-rose-200 rounded-xl text-slate-900 focus:outline-none focus:border-rose-400"
          />

          {variant === 'master_reroll' && (
            <button
              type="button"
              disabled={disabled || !customInput.trim()}
              onClick={handleApplyCustomInput}
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-extrabold text-xs rounded-xl flex items-center gap-1 cursor-pointer transition shadow-2xs shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              <span>ใช้คำนี้</span>
            </button>
          )}
        </div>
      </div>

      {/* 300 Words Bank Modal */}
      <InsiderWordBankModal
        isOpen={isBankModalOpen}
        onClose={() => setIsBankModalOpen(false)}
        onSelectWord={handleSelectFromModal}
        currentSelectedWord={currentSecretWord || customWord}
        initialCategory={selectedCategory}
      />
    </div>
  );
};
