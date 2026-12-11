import React, { useState, useEffect, useMemo } from 'react';
import {
  Video,
  Save,
  Loader2,
  Search,
  ExternalLink,
  CheckCircle2,
  Trash2,
  Sparkles,
  Play,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { CommercialConfigDoc, updateCommercialConfig } from '../../firebase/commercialService';
import { BOARD_GAMES } from '../../data/seedData';
import { parseTutorialVideoUrl } from '../../utils/googleDriveMedia';
import { GameVideoTutorialModal } from '../GameVideoTutorialModal';
import { BoardGame } from '../../types/boardgame';

interface SuperAdminGameVideosCardProps {
  config: CommercialConfigDoc;
  notify: (type: 'success' | 'error', text: string) => void;
}

export const SuperAdminGameVideosCard: React.FC<SuperAdminGameVideosCardProps> = ({
  config,
  notify,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [videoMap, setVideoMap] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [testModalGame, setTestModalGame] = useState<BoardGame | null>(null);

  useEffect(() => {
    setVideoMap(config.gameTutorialVideos || {});
  }, [config.gameTutorialVideos]);

  const handleUrlChange = (slug: string, url: string) => {
    setVideoMap((prev) => ({
      ...prev,
      [slug]: url,
    }));
  };

  const handleClearUrl = (slug: string) => {
    setVideoMap((prev) => {
      const next = { ...prev };
      delete next[slug];
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Clean up whitespace and empty strings
      const cleanedMap: Record<string, string> = {};
      for (const [slug, raw] of Object.entries(videoMap)) {
        const trimmed = (raw || '').trim();
        if (trimmed) {
          cleanedMap[slug] = trimmed;
        }
      }

      await updateCommercialConfig({
        gameTutorialVideos: cleanedMap,
      });

      notify('success', 'บันทึกลิงก์วิดีโอสอนเล่นบอร์ดเกมเรียบร้อยแล้ว');
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกลิงก์วิดีโอได้'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return BOARD_GAMES;
    return BOARD_GAMES.filter(
      (g) =>
        g.titleTh.toLowerCase().includes(q) ||
        (g.titleEn && g.titleEn.toLowerCase().includes(q)) ||
        g.slug.toLowerCase().includes(q) ||
        g.categoryLabel.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const configuredCount = useMemo(() => {
    return Object.values(videoMap).filter((v) => Boolean((v || '').trim())).length;
  }, [videoMap]);

  return (
    <div className="lg:col-span-12 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6">
      {/* Header and stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-700 flex items-center justify-center shrink-0">
              <Video className="w-4 h-4" />
            </span>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              จัดการวิดีโอสอนเล่นบอร์ดเกม (Tutorial Videos)
            </h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
            ใส่ลิงก์ <strong>Google Drive</strong> (ไฟล์ที่เปิดสิทธิ์ดูได้),{' '}
            <strong>YouTube</strong> หรือไฟล์วิดีโอตรง (<strong>.mp4</strong>) เมื่อตั้งค่าแล้ว
            ผู้เล่นสามารถกดค้าง 650ms ที่การ์ดเกมในคลังเพื่อเปิดดูวิดีโอได้ทันที
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="text-right hidden sm:block">
            <span className="text-[11px] text-slate-400 block font-medium">สถานะ</span>
            <span className="text-xs font-bold text-slate-800 font-mono tabular-nums">
              ตั้งค่าแล้ว {configuredCount} / {BOARD_GAMES.length} เกม
            </span>
          </div>

          <motion.button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-xs inline-flex items-center gap-2 whitespace-nowrap cursor-pointer shadow-xs"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>บันทึกลิงก์วิดีโอทั้งหมด</span>
          </motion.button>
        </div>
      </div>

      {/* Search Bar & Instruction Pill */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อบอร์ดเกม (ไทย/อังกฤษ/slug)..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:border-slate-800 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>ระบบแปลงลิงก์ Google Drive และ YouTube เป็นวิดีโอพรีวิวให้อัตโนมัติ</span>
        </div>
      </div>

      {/* Games List Grid */}
      <div className="space-y-3">
        {filteredGames.map((game) => {
          const currentUrl = videoMap[game.slug] || '';
          const parsed = parseTutorialVideoUrl(currentUrl);

          return (
            <div
              key={game.slug}
              className="p-3.5 sm:p-4 rounded-xl border border-slate-200/90 hover:border-slate-300 bg-slate-50/60 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3.5"
            >
              {/* Game Meta */}
              <div className="flex items-center gap-3 min-w-0 md:w-64 shrink-0">
                <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-200 border border-slate-300/60 shrink-0">
                  <img
                    src={game.coverImage}
                    alt={game.titleTh}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {game.titleTh}
                  </h3>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                    <span className="font-mono text-slate-400">{game.slug}</span>
                    <span>•</span>
                    <span className="text-amber-700 font-medium">{game.categoryLabel}</span>
                  </div>
                </div>
              </div>

              {/* URL Input & Format Status */}
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={currentUrl}
                    onChange={(e) => handleUrlChange(game.slug, e.target.value)}
                    placeholder="วางลิงก์ Google Drive, YouTube หรือ URL ไฟล์วิดีโอ..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-800 transition-colors font-mono"
                  />
                  {currentUrl && (
                    <button
                      type="button"
                      onClick={() => handleClearUrl(game.slug)}
                      title="ล้างลิงก์"
                      aria-label="ล้างลิงก์"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Status indicator row */}
                <div className="flex items-center gap-2 flex-wrap text-[11px]">
                  {currentUrl ? (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold tabular-nums ${parsed.sourceBadgeColor}`}
                    >
                      {parsed.isPlayable ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                      ) : null}
                      <span>{parsed.sourceLabel}</span>
                    </span>
                  ) : (
                    <span className="text-slate-400 text-[10.5px]">
                      ยังไม่ได้ระบุวิดีโอ (ผู้เล่นจะเห็นข้อความแนะนำให้แอดมินเพิ่มวิดีโอ)
                    </span>
                  )}
                </div>
              </div>

              {/* Preview Button */}
              <div className="flex items-center gap-2 shrink-0 md:self-center">
                <button
                  type="button"
                  onClick={() => setTestModalGame(game)}
                  title="ทดสอบดูหน้าต่างวิดีโอที่ผู้เล่นจะเห็น"
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 inline-flex items-center gap-1.5 cursor-pointer shadow-2xs min-h-[38px]"
                >
                  <Play className="w-3.5 h-3.5 text-amber-600 fill-amber-600" />
                  <span>ทดสอบพรีวิว</span>
                </button>
                {parsed.isPlayable && parsed.directUrl && (
                  <a
                    href={parsed.directUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="เปิดลิงก์ในแท็บใหม่"
                    className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Test Preview Modal for Admin */}
      {testModalGame && (
        <GameVideoTutorialModal
          isOpen={Boolean(testModalGame)}
          game={testModalGame}
          videoUrl={videoMap[testModalGame.slug]}
          onClose={() => setTestModalGame(null)}
        />
      )}
    </div>
  );
};
