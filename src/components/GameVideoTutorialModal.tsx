import React from 'react';
import { Play, ExternalLink, VideoOff, Users, Clock, Sparkles } from 'lucide-react';
import { BoardGame } from '../types/boardgame.ts';
import { BaseModal } from './ui/BaseModal.tsx';
import { parseTutorialVideoUrl } from '../utils/googleDriveMedia.ts';

export interface GameVideoTutorialModalProps {
  isOpen: boolean;
  game: BoardGame | null;
  videoUrl?: string | null;
  onClose: () => void;
  onEnterGame?: (game: BoardGame) => void;
}

export const GameVideoTutorialModal: React.FC<GameVideoTutorialModalProps> = ({
  isOpen,
  game,
  videoUrl,
  onClose,
  onEnterGame,
}) => {
  if (!game) return null;

  const resolvedVideoUrl = videoUrl || game.tutorialVideoUrl || '';
  const parsed = parseTutorialVideoUrl(resolvedVideoUrl);

  const headerLeading = (
    <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-amber-500/30 shrink-0 shadow-xs">
      <img
        src={game.coverImage}
        alt={game.titleTh}
        className="w-full h-full object-cover"
        loading="lazy"
      />
    </div>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      tone="dark"
      maxWidth="3xl"
      headerLeading={headerLeading}
      title={
        <span className="flex items-center gap-2">
          <span>วิดีโอสอนเล่น: {game.titleTh}</span>
        </span>
      }
      subtitle={
        <span className="flex items-center gap-2">
          <span className="text-amber-400 font-semibold">{game.categoryLabel}</span>
          <span className="text-slate-500">•</span>
          <span className="inline-flex items-center gap-1 text-slate-300">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <span className="tabular-nums">
              {game.minPlayers}-{game.maxPlayers} คน
            </span>
          </span>
          <span className="text-slate-500">•</span>
          <span className="inline-flex items-center gap-1 text-slate-300">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span className="tabular-nums">{game.durationMinutes} นาที</span>
          </span>
        </span>
      }
      footer={
        <div className="w-full flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            {parsed.isPlayable && parsed.directUrl && (
              <a
                href={parsed.directUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/70 cursor-pointer min-h-[40px] sm:min-h-[36px]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>เปิดลิงก์ต้นทาง</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 cursor-pointer min-h-[40px] sm:min-h-[36px]"
            >
              ปิด
            </button>
          </div>

          {onEnterGame && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEnterGame(game);
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-amber-950 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:from-amber-300 hover:to-amber-400 shadow-md shadow-amber-500/20 active:scale-[0.98] cursor-pointer min-h-[44px] sm:min-h-[38px]"
            >
              <Play className="w-4 h-4 fill-amber-950" />
              <span>เริ่มเล่นเกมนี้เลย</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {/* Source Badge Bar */}
        <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold tabular-nums ${parsed.sourceBadgeColor}`}
            >
              <Sparkles className="w-3 h-3" />
              <span>แหล่งที่มา: {parsed.sourceLabel}</span>
            </span>
          </div>

          <span className="text-[11px] text-slate-400">
            กดค้างที่การ์ดเพื่อเปิดดูวิดีโอสอนเล่นได้ทุกเมื่อ
          </span>
        </div>

        {/* Video Player Container */}
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-950/90 border border-slate-800 shadow-2xl flex items-center justify-center">
          {parsed.isPlayable ? (
            parsed.isIframe ? (
              <iframe
                src={parsed.embedUrl}
                title={`วิดีโอสอนเล่น ${game.titleTh}`}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : (
              <video
                src={parsed.embedUrl}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain bg-black"
              >
                <track kind="captions" />
                เบราว์เซอร์ไม่รองรับการเล่นแท็กวิดีโอ
              </video>
            )
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-6 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <VideoOff className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-bold text-slate-200">
                  ยังไม่มีวิดีโอสอนเล่นสำหรับเกมนี้
                </h4>
                <p className="text-xs text-slate-400 max-w-md">
                  คุณสามารถเพิ่มลิงก์ Google Drive, YouTube หรือไฟล์วิดีโอตรง (.mp4) ได้ในแผงควบคุม
                  Super Admin
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Game summary */}
        <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-3.5 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
              เกี่ยวกับเกม
            </span>
            <span className="text-xs text-slate-400 font-mono">({game.id})</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{game.shortSummary}</p>
        </div>
      </div>
    </BaseModal>
  );
};
