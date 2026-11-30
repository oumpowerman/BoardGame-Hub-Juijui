import React, { useState, useEffect } from 'react';
import {
  Hand,
  Smartphone,
  Sparkles,
  Send,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';

const WORD_INSPIRATION_CHIPS = [
  'การเดินทาง',
  'ความทรงจำ',
  'ความฝัน',
  'เวทมนตร์',
  'ความลับ',
  'ฤดูฝน',
  'อวกาศ',
  'กาลเวลา',
  'งานฉลอง',
  'ปริศนา',
  'เสรีภาพ',
  'ธรรมชาติ',
];

export interface DetectiveClubWordEntryStepProps {
  currentRoom: FirestoreRoom;
  activePlayer?: FirestorePlayer;
  isMeActivePlayer: boolean;
  isHost: boolean;
  roundNumber: number;
  isLoading: boolean;
  onSubmitSecretWord: (word: string) => Promise<void>;
  onReassignActivePlayer: () => Promise<void>;
}

export const DetectiveClubWordEntryStep: React.FC<
  DetectiveClubWordEntryStepProps
> = ({
  activePlayer,
  isMeActivePlayer,
  isHost,
  roundNumber,
  isLoading,
  onSubmitSecretWord,
  onReassignActivePlayer,
}) => {
  const [typedWord, setTypedWord] = useState<string>('');
  const [hasPlacedFirstPhysicalCard, setHasPlacedFirstPhysicalCard] =
    useState<boolean>(false);

  useEffect(() => {
    setTypedWord('');
    setHasPlacedFirstPhysicalCard(false);
  }, [roundNumber, activePlayer?.id]);

  const handleWordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedWord.trim() || !hasPlacedFirstPhysicalCard || isLoading) return;
    await onSubmitSecretWord(typedWord.trim());
    setTypedWord('');
  };

  const handlePickRandomIdea = () => {
    const pick =
      WORD_INSPIRATION_CHIPS[
        Math.floor(Math.random() * WORD_INSPIRATION_CHIPS.length)
      ];
    setTypedWord(pick);
  };

  const isActivePlayerMissing = !activePlayer;

  return (
    <div className="space-y-5">
      {/* Step Header */}
      <div className="p-4 bg-amber-500 text-amber-950 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2 font-black text-xs uppercase tracking-wider">
          <span className="px-2 py-1 bg-amber-700 text-white rounded-lg">
            รอบที่ {roundNumber} · STEP 1
          </span>
          <span>ผู้ตั้งโจทย์คิดคำลับ &amp; วางไพ่จริงใบที่ 1</span>
        </div>
        <span className="text-xs font-bold bg-amber-600/30 px-2.5 py-1 rounded-lg">
          ผู้ตั้งโจทย์รอบนี้: {activePlayer?.name || 'ผู้ตั้งโจทย์ (ออฟไลน์)'}
        </span>
      </div>

      {/* Hybrid Physical vs Digital Cue Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl flex items-start gap-3">
          <span className="p-2 bg-amber-400 text-amber-950 rounded-xl shrink-0">
            <Hand className="w-4 h-4" />
          </span>
          <div className="text-xs">
            <span className="font-black text-amber-950 block">
              🃏 ทำบนโต๊ะจริง (Physical Action)
            </span>
            <span className="text-slate-700">
              ทุกคนถือไพ่รูปภาพจริงคนละ 6 ใบ · ผู้ตั้งโจทย์เลือกไพ่ 2 ใบที่เข้าคู่กัน
              แล้ว <strong>วางไพ่ใบที่ 1 หงายลงบนโต๊ะหน้าตัวเองทันที</strong>
            </span>
          </div>
        </div>
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3">
          <span className="p-2 bg-emerald-600 text-white rounded-xl shrink-0">
            <Smartphone className="w-4 h-4" />
          </span>
          <div className="text-xs">
            <span className="font-black text-emerald-950 block">
              📱 กดในมือถือ (Digital Action)
            </span>
            <span className="text-slate-700">
              ผู้ตั้งโจทย์พิมพ์คำศัพท์ลับในแอป แล้วกดส่งสมุดโน้ตดิจิทัลให้ทุกคนในโต๊ะ
              (มี Conspirator 1 คนที่จะได้สมุดหน้าว่าง!)
            </span>
          </div>
        </div>
      </div>

      {isMeActivePlayer ? (
        <form
          onSubmit={handleWordSubmit}
          className="p-6 sm:p-8 bg-white border-2 border-amber-300 rounded-3xl space-y-6 shadow-sm"
        >
          <div className="text-center space-y-2">
            <span className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 font-bold text-2xl flex items-center justify-center mx-auto">
              ✍️
            </span>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              คุณคือผู้ตั้งโจทย์ (Informer) ประจำรอบที่ {roundNumber}!
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
              ดูไพ่รูปภาพจริง 6 ใบในมือคุณ คิดคำศัพท์หรือวลีที่เชื่อมโยงกับไพ่ 2
              ใบในมือคุณได้
              <strong className="text-amber-900 block mt-1">
                ⚠️ ห้ามพูดคำศัพท์ลับออกมาดังๆ เด็ดขาด!
              </strong>
            </p>
          </div>

          <div className="max-w-lg mx-auto space-y-4">
            {/* Step A: Type Secret Word */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-extrabold text-amber-950">
                  1. พิมพ์คำศัพท์ลับประจำรอบ (Secret Word):
                </label>
                <button
                  type="button"
                  onClick={handlePickRandomIdea}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 hover:text-amber-950 bg-amber-100 hover:bg-amber-200 px-2.5 py-1 rounded-lg transition cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>สุ่มไอเดียคำหมวดภาพ</span>
                </button>
              </div>

              <input
                type="text"
                value={typedWord}
                onChange={(e) => setTypedWord(e.target.value)}
                placeholder="พิมพ์คำที่เข้ากับไพ่จริงในมือคุณ เช่น ความฝัน, การเดินทาง..."
                className="w-full px-4 py-3 bg-amber-50/60 border-2 border-amber-300 focus:border-amber-500 rounded-2xl font-bold text-base text-slate-900 placeholder-slate-400 outline-none transition-all shadow-inner"
                autoFocus
              />

              {/* Quick Inspiration Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-slate-500 font-semibold mr-1">
                  ไอเดียยอดฮิต:
                </span>
                {WORD_INSPIRATION_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setTypedWord(chip)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      typedWord === chip
                        ? 'bg-amber-400 border-amber-500 text-amber-950'
                        : 'bg-stone-50 border-slate-200 text-slate-600 hover:bg-amber-50'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Step B: Physical Card #1 Mandatory Confirmation Checkbox */}
            <label
              className={`p-3.5 rounded-2xl flex items-center gap-3 cursor-pointer select-none border-2 transition-colors ${
                hasPlacedFirstPhysicalCard
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                  : 'bg-amber-50/90 border-amber-300 text-amber-950'
              }`}
            >
              <input
                type="checkbox"
                checked={hasPlacedFirstPhysicalCard}
                onChange={(e) =>
                  setHasPlacedFirstPhysicalCard(e.target.checked)
                }
                className="w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
              />
              <span className="text-xs font-bold leading-snug">
                🃏 2. ฉันได้วางไพ่รูปภาพจริงใบที่ 1
                หงายไว้บนโต๊ะหน้าตัวเองเรียบร้อยแล้ว (จำเป็นต้องติ๊กก่อนส่งคำลับ)
              </span>
            </label>

            <button
              type="submit"
              disabled={
                !typedWord.trim() || !hasPlacedFirstPhysicalCard || isLoading
              }
              className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-amber-950 font-black text-sm rounded-2xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>
                ส่งสมุดโน้ตดิจิทัลให้ทุกคน &amp; เริ่มเวียนวางไพ่ใบที่ 1 →
              </span>
            </button>
          </div>
        </form>
      ) : (
        <div className="p-8 sm:p-10 bg-white border border-amber-200 rounded-3xl text-center space-y-4 shadow-sm">
          <span className="w-14 h-14 rounded-3xl bg-amber-100 text-amber-700 font-bold text-3xl flex items-center justify-center mx-auto animate-bounce">
            ⏳
          </span>
          <div className="space-y-1.5">
            <h2 className="text-base sm:text-lg font-black text-slate-900">
              {isActivePlayerMissing
                ? 'ผู้ตั้งโจทย์คนเดิมออกจากห้องไปแล้ว!'
                : `รอผู้ตั้งโจทย์ คุณ ${activePlayer.name} วางไพ่ใบแรกและพิมพ์คำลับ...`}
            </h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              {isActivePlayerMissing
                ? 'โฮสต์สามารถกดปุ่มด้านล่างเพื่อสลับสิทธิ์ผู้ตั้งโจทย์ให้ผู้เล่นคนอื่นในโต๊ะได้ทันที โดยคะแนนสะสมยังคงอยู่ครบ'
                : `ระหว่างรอ ให้คุณดูไพ่รูปภาพจริง 6 ใบในมือตัวเองไว้ก่อน ทันทีที่คุณ ${activePlayer.name} วางไพ่ใบแรกบนโต๊ะและกดส่งคำลับ สมุดโน้ตดิจิทัลจะส่งมาที่หน้าจอมือถือของคุณทันที!`}
            </p>
          </div>

          {isHost && (
            <div
              className={`max-w-md mx-auto p-4 rounded-2xl border flex flex-col items-center gap-2.5 ${
                isActivePlayerMissing
                  ? 'bg-rose-50 border-rose-300 text-rose-950'
                  : 'bg-stone-50 border-amber-200 text-slate-700'
              }`}
            >
              {isActivePlayerMissing && (
                <div className="flex items-center gap-1.5 text-xs font-black text-rose-700">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>ไม่พบผู้ตั้งโจทย์ในห้อง — กดกู้คืนสิทธิ์ด้านล่าง</span>
                </div>
              )}
              <button
                type="button"
                disabled={isLoading}
                onClick={onReassignActivePlayer}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  isActivePlayerMissing
                    ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-sm'
                    : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>สลับผู้ตั้งโจทย์คนใหม่ (กรณีผู้ตั้งโจทย์หลุดจากเกม)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
