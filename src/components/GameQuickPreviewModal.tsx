import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Dice5,
  Link,
  Lock,
  MessageSquare,
  Play,
  Shield,
  Sparkles,
  Unlock,
  Users,
  Zap,
} from 'lucide-react';
import { BoardGame } from '../types/boardgame';
import { GamePluginManifest, PlayableGameSlug } from '../config/gameRegistry';
import { parseGoogleDriveUrl } from '../utils/googleDriveMedia';
import { BaseModal } from './ui/BaseModal';

export interface GameQuickPreviewModalProps {
  game: BoardGame | null;
  plugin?: GamePluginManifest;
  liveRoomsCount: number;
  customCoverUrl?: string;
  lockedInfo?: { requiredTierName: string } | null;
  onClose: () => void;
  onEnterGame: (slug: PlayableGameSlug) => void;
  onLockedGameClick?: (
    slug: PlayableGameSlug,
    requiredTierName: string
  ) => void;
  onOpenGameSubForum: (gameSlug: BoardGame['slug']) => void;
  onSaveCustomCover: (slug: string, url: string) => void;
}

export const GameQuickPreviewModal: React.FC<GameQuickPreviewModalProps> = ({
  game,
  plugin,
  liveRoomsCount,
  customCoverUrl,
  lockedInfo = null,
  onClose,
  onEnterGame,
  onLockedGameClick,
  onOpenGameSubForum,
  onSaveCustomCover,
}) => {
  const [isDevCoverUnlocked, setIsDevCoverUnlocked] = useState(false);
  const [isEditingCover, setIsEditingCover] = useState(false);
  const [gdriveInput, setGdriveInput] = useState('');
  const clickTrackerRef = useRef<{ count: number; lastTime: number }>({
    count: 0,
    lastTime: 0,
  });

  if (!game) {
    return (
      <BaseModal isOpen={false} onClose={onClose}>
        {null}
      </BaseModal>
    );
  }

  const isLocked = Boolean(plugin && lockedInfo);
  const activeCoverSource = customCoverUrl || game.coverImage;
  const parsedMedia = parseGoogleDriveUrl(activeCoverSource);

  const handleBannerTripleClick = () => {
    const now = Date.now();
    if (now - clickTrackerRef.current.lastTime < 450) {
      const next = clickTrackerRef.current.count + 1;
      if (next >= 3) {
        setIsDevCoverUnlocked(true);
        clickTrackerRef.current = { count: 0, lastTime: 0 };
      } else {
        clickTrackerRef.current = { count: next, lastTime: now };
      }
    } else {
      clickTrackerRef.current = { count: 1, lastTime: now };
    }
  };

  const handlePrimaryAction = () => {
    if (!plugin) {
      onClose();
      return;
    }
    onClose();
    if (lockedInfo && onLockedGameClick) {
      onLockedGameClick(plugin.slug, lockedInfo.requiredTierName);
      return;
    }
    onEnterGame(plugin.slug);
  };

  return (
    <BaseModal
      isOpen={Boolean(game)}
      onClose={() => {
        setIsEditingCover(false);
        onClose();
      }}
      title={game.titleTh}
      subtitle={`${game.categoryLabel} · ${game.titleEn}`}
      maxWidth="lg"
      accentBarClass="bg-gradient-to-r from-[#B08952] via-[#E5CCA0] to-[#B08952]"
      panelBorderClass="border-[#E2D6C3]"
      headerClassName="bg-[#FAF7F2] border-[#EAE1D3]"
      footerClassName="bg-[#FAF7F2]/95 border-[#EAE1D3]"
      footer={
        <>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenGameSubForum(game.slug);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#F3EDE2] text-[#443627] border border-[#DFD4C2] text-xs font-bold transition-colors cursor-pointer min-h-[42px] whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#9A7440]" />
            <span>คอมมูนิตี้</span>
          </button>

          {plugin && (
            <button
              type="button"
              onClick={handlePrimaryAction}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer min-h-[42px] whitespace-nowrap shadow-xs ${
                isLocked
                  ? 'bg-[#B08952] hover:bg-[#99733F] text-white'
                  : 'bg-[#1C1917] hover:bg-[#2E2925] text-[#FAF7F2]'
              }`}
            >
              {isLocked ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>
                {isLocked && lockedInfo
                  ? `ปลดล็อกแพ็กเกจ ${lockedInfo.requiredTierName}`
                  : 'เข้าสู่โต๊ะเกม'}
              </span>
              {!isLocked && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          )}
        </>
      }
    >
      {/* Cover Preview Banner */}
      <div
        onClick={handleBannerTripleClick}
        className="relative aspect-[16/9] w-full rounded-xl overflow-hidden bg-[#EFE7DA] border border-[#E6DCCB]"
      >
        <img
          src={
            parsedMedia.isDrive ? parsedMedia.directImageUrl : activeCoverSource
          }
          alt={`ภาพหน้าปก ${game.titleTh}`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />

        {isDevCoverUnlocked && !isEditingCover && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setGdriveInput(customCoverUrl || '');
              setIsEditingCover(true);
            }}
            className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/80 text-amber-200 border border-amber-300/40 text-[11px] font-bold cursor-pointer"
          >
            <Unlock className="w-3 h-3" />
            <span>ตั้งค่าปก GDrive</span>
          </button>
        )}

        {isEditingCover && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 bg-[#1C1917]/92 p-4 flex flex-col justify-center gap-2.5"
          >
            <div className="text-xs font-bold text-[#E8CFA0] flex items-center gap-1.5">
              <Link className="w-3.5 h-3.5" />
              <span>ลิงก์ Google Drive หรือ File ID</span>
            </div>
            <input
              type="text"
              value={gdriveInput}
              onChange={(e) => setGdriveInput(e.target.value)}
              placeholder="https://drive.google.com/file/d/..."
              className="w-full px-3 py-2 bg-stone-800 border border-stone-600 rounded-lg text-xs text-white font-mono outline-none focus:border-[#D4B074]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingCover(false)}
                className="px-3 py-1.5 rounded-lg bg-stone-800 text-stone-300 text-xs font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveCustomCover(game.slug, gdriveInput);
                  setIsEditingCover(false);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#C8A46B] text-[#1C1917] text-xs font-bold cursor-pointer"
              >
                บันทึก
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quiet Unboxed Specs Strip */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-600 font-mono tabular-nums pt-0.5">
        <span className="inline-flex items-center gap-1 font-semibold text-[#1C1917]">
          <Users className="w-3.5 h-3.5 text-[#B08952]" />
          {game.minPlayers}–{game.maxPlayers} คน
        </span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-[#B08952]" />
          {game.durationMinutes} นาที
        </span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 font-sans">
          <Zap className="w-3.5 h-3.5 text-[#B08952]" />
          ระดับ: {game.difficulty}
        </span>
        {plugin?.supportsLiveRooms && liveRoomsCount > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-emerald-700">
              เปิดโต๊ะอยู่ {liveRoomsCount} ห้อง
            </span>
          </>
        )}
      </div>

      <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
        {game.shortSummary}
      </p>

      {/* Rules Overview */}
      <div className="space-y-2 p-3.5 rounded-xl bg-white border border-[#EAE1D3]">
        <h4 className="text-xs font-bold text-[#1C1917] inline-flex items-center gap-1.5">
          <Dice5 className="w-3.5 h-3.5 text-[#B08952]" />
          <span>ลำดับการเล่นโดยสรุป</span>
        </h4>
        <ol className="list-decimal list-inside space-y-1.5 text-xs text-stone-600 leading-relaxed">
          {game.rulesOverview.map((rule, idx) => (
            <li key={idx}>{rule}</li>
          ))}
        </ol>
      </div>

      {/* Roles List */}
      {game.rolesList.length > 0 && (
        <div className="space-y-2 p-3.5 rounded-xl bg-white border border-[#EAE1D3]">
          <h4 className="text-xs font-bold text-[#1C1917] inline-flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#B08952]" />
            <span>บทบาทสำคัญในเกม ({game.rolesList.length})</span>
          </h4>
          <div className="space-y-1.5">
            {game.rolesList.map((role, rIdx) => (
              <div
                key={rIdx}
                className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-1.5 text-xs p-2 rounded-lg bg-[#FAF7F2] border border-[#EFE7DA]"
              >
                <span className="font-bold text-[#1C1917] inline-flex items-center gap-1 shrink-0">
                  <Sparkles className="w-3 h-3 text-[#B08952]" />
                  {role.name}
                </span>
                <span
                  aria-hidden="true"
                  className="hidden sm:inline text-stone-400"
                >
                  —
                </span>
                <span className="text-stone-600">{role.ability}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </BaseModal>
  );
};
