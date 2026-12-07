import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  MessageSquare,
  Play,
  Users,
  Clock,
  Zap,
  BookOpen,
  Sparkles,
  Shield,
  Dice5,
  ArrowRight,
  Link,
  Lock,
} from 'lucide-react';
import { BoardGame } from '../types/boardgame';
import { parseGoogleDriveUrl } from '../utils/googleDriveMedia';
import { GamePluginManifest, PlayableGameSlug } from '../config/gameRegistry';

export type CatalogViewMode = 'compact' | 'detailed';
export type CatalogColumnCount = 1 | 2 | 3;

export interface GameCatalogCardProps {
  game: BoardGame;
  plugin?: GamePluginManifest;
  viewMode: CatalogViewMode;
  columnCount: CatalogColumnCount;
  liveRoomsCount: number;
  isExpanded: boolean;
  hasImageError: boolean;
  isDevUnlocked: boolean;
  isEditingCover: boolean;
  customCoverUrl?: string;
  gdriveInput: string;
  onCoverClick: () => void;
  onImageError: () => void;
  onStartEditCover: () => void;
  onCancelEditCover: () => void;
  onGdriveInputChange: (val: string) => void;
  onSaveCover: () => void;
  onToggleExpandRules: () => void;
  onQuickOpenRules: () => void;
  onEnterGame: (slug: PlayableGameSlug) => void;
  onOpenGameSubForum: (gameSlug: BoardGame['slug']) => void;
  lockedInfo?: { requiredTierName: string } | null;
  onLockedGameClick?: (slug: PlayableGameSlug, requiredTierName: string) => void;
}

export const GameCatalogCard: React.FC<GameCatalogCardProps> = ({
  game,
  plugin,
  viewMode,
  columnCount,
  liveRoomsCount,
  isExpanded,
  hasImageError,
  isDevUnlocked,
  isEditingCover,
  customCoverUrl,
  gdriveInput,
  onCoverClick,
  onImageError,
  onStartEditCover,
  onCancelEditCover,
  onGdriveInputChange,
  onSaveCover,
  onToggleExpandRules,
  onQuickOpenRules,
  onEnterGame,
  onOpenGameSubForum,
  lockedInfo = null,
  onLockedGameClick,
}) => {
  const isCompact = viewMode === 'compact';
  const isLocked = Boolean(plugin && lockedInfo);
  const handlePrimaryPlayClick = () => {
    if (!plugin) return;
    if (lockedInfo && onLockedGameClick) {
      onLockedGameClick(plugin.slug, lockedInfo.requiredTierName);
      return;
    }
    onEnterGame(plugin.slug);
  };

  const activeCoverSource = customCoverUrl || game.coverImage;
  const parsedMedia = parseGoogleDriveUrl(activeCoverSource);
  const isVideoPreview =
    parsedMedia.isDrive &&
    (activeCoverSource.toLowerCase().includes('video') ||
      activeCoverSource.toLowerCase().endsWith('.mp4') ||
      activeCoverSource.toLowerCase().includes('export=download'));

  const compactRadiusClass =
    columnCount === 3
      ? 'rounded-xl sm:rounded-2xl'
      : columnCount === 2
      ? 'rounded-2xl'
      : 'rounded-2xl sm:rounded-3xl';

  const cardFrameClass = isCompact
    ? `${compactRadiusClass} border border-slate-200/90 hover:border-amber-300 shadow-2xs hover:shadow-sm`
    : `rounded-3xl ${
        plugin
          ? plugin.catalogCardBorderClass
          : 'border border-rose-100/90 shadow-xs hover:shadow-md'
      }`;

  return (
    <article
      className={`flex flex-col justify-between bg-white overflow-hidden transition-all duration-200 min-w-0 ${cardFrameClass}`}
    >
      <div>
        {/* Cover Image / Google Drive Looping Preview Container */}
        <div
          onClick={onCoverClick}
          className="relative aspect-[16/9] w-full bg-rose-50 overflow-hidden group cursor-pointer"
          title="คลิกติดกัน 3 ครั้งเพื่อปลดล็อกตั้งค่า GDrive ปกเกม"
        >
          {isEditingCover ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 z-20 bg-slate-900/95 p-3 sm:p-5 flex flex-col justify-center space-y-2.5"
            >
              <div className="text-[11px] sm:text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <Link className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">ลิงก์ Google Drive หรือ File ID</span>
              </div>
              <input
                type="text"
                value={gdriveInput}
                onChange={(e) => onGdriveInputChange(e.target.value)}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full px-2.5 py-1.5 sm:px-3 sm:py-2 bg-slate-800 border border-slate-600 rounded-lg text-xs text-white placeholder-slate-400 outline-none focus:border-amber-400 font-mono"
                autoFocus
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={onCancelEditCover}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold rounded-lg cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={onSaveCover}
                  className="px-3 py-1 bg-amber-400 hover:bg-amber-300 text-amber-950 text-[11px] font-black rounded-lg cursor-pointer shadow-xs"
                >
                  บันทึก
                </button>
              </div>
            </div>
          ) : null}

          {isVideoPreview ? (
            <video
              src={parsedMedia.directVideoUrl}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover"
            />
          ) : !hasImageError ? (
            <img
              src={
                parsedMedia.isDrive
                  ? parsedMedia.directImageUrl
                  : activeCoverSource
              }
              alt={`ภาพหน้าปกบอร์ดเกม ${game.titleTh}`}
              referrerPolicy="no-referrer"
              onError={onImageError}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-rose-100 via-amber-50 to-pink-100 p-3 text-center">
              <span className="text-xs sm:text-base font-bold text-rose-900 line-clamp-2">
                {game.titleTh}
              </span>
            </div>
          )}

          {/* Google Drive Link Config Button (Dev mode only) */}
          {isDevUnlocked && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStartEditCover();
              }}
              className="absolute top-2 right-2 px-2 py-0.5 bg-black/75 hover:bg-black/90 backdrop-blur-md text-white border border-white/30 text-[10px] font-bold rounded-md shadow-md transition cursor-pointer inline-flex items-center gap-1 z-10"
              title="ปรับแต่งรูปหน้าปกหรือวิดีโอวนลูปจาก Google Drive"
            >
              <Link className="w-3 h-3 text-amber-300" />
              <span>GDrive</span>
            </button>
          )}

          {/* Locked Game Cover Indicator */}
          {isLocked && lockedInfo && !isEditingCover && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePrimaryPlayClick();
              }}
              className="absolute inset-0 z-10 bg-slate-950/40 hover:bg-slate-950/50 transition-colors flex flex-col items-center justify-center p-2 cursor-pointer"
              title={`ปลดล็อกเกมนี้ที่แพ็กเกจ ${lockedInfo.requiredTierName}`}
            >
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-amber-400/40 text-amber-200 text-[10px] sm:text-xs font-bold shadow-md backdrop-blur-xs">
                <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">
                  {columnCount === 3
                    ? lockedInfo.requiredTierName
                    : `ปลดล็อกที่ ${lockedInfo.requiredTierName}`}
                </span>
              </span>
            </button>
          )}

          {/* Cover Overlays: Shown ONLY in Detailed Mode */}
          {!isCompact && (
            <>
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent pointer-events-none" />

              {plugin?.catalogBannerText &&
                plugin.catalogBannerClass &&
                columnCount !== 3 && (
                  <div
                    className={`absolute top-2.5 left-3 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-xs font-extrabold rounded-xl shadow-xs max-w-[82%] truncate ${plugin.catalogBannerClass}`}
                  >
                    {plugin.catalogBannerText}
                  </div>
                )}

              <div className="absolute bottom-2.5 left-3 right-3 sm:bottom-3 sm:left-4 sm:right-4 flex items-end justify-between gap-2 text-white pointer-events-none">
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-xs text-amber-200 font-semibold drop-shadow-xs truncate">
                    {game.categoryLabel} · {game.titleEn}
                  </p>
                  <h2 className="text-sm sm:text-xl font-bold tracking-tight drop-shadow-sm truncate">
                    {game.titleTh}
                  </h2>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Compact Mode Title Below Cover (Clean, Zero Overlap) */}
        {isCompact && (
          <div
            className={
              columnCount === 3
                ? 'px-1.5 pt-1.5 pb-1 sm:px-3 sm:pt-2.5 sm:pb-1.5'
                : columnCount === 2
                ? 'px-2.5 pt-2 pb-1.5 sm:px-3.5 sm:pt-2.5 sm:pb-2'
                : 'px-4 pt-3 pb-2 sm:px-5 sm:pt-3.5 sm:pb-2.5 flex items-baseline justify-between gap-3'
            }
          >
            <h2
              className={`font-bold text-slate-900 tracking-tight truncate ${
                columnCount === 3
                  ? 'text-[11px] sm:text-sm leading-tight'
                  : columnCount === 2
                  ? 'text-xs sm:text-base leading-snug'
                  : 'text-base sm:text-lg leading-snug'
              }`}
              title={game.titleTh}
            >
              {game.titleTh}
            </h2>

            {columnCount === 1 ? (
              <div className="flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap shrink-0">
                <span className="hidden sm:inline">{game.categoryLabel}</span>
                {plugin?.supportsLiveRooms && liveRoomsCount > 0 && (
                  <span className="font-semibold text-emerald-700 font-mono tabular-nums">
                    · เปิด {liveRoomsCount} ห้อง
                  </span>
                )}
              </div>
            ) : (
              plugin?.supportsLiveRooms &&
              liveRoomsCount > 0 && (
                <p className="text-[10px] sm:text-xs font-semibold text-emerald-700 font-mono tabular-nums truncate mt-0.5">
                  เปิด {liveRoomsCount} ห้อง
                </p>
              )
            )}
          </div>
        )}

        {/* Detailed Mode Card Body */}
        {!isCompact && (
          <div
            className={
              columnCount === 3
                ? 'p-2 sm:p-4 space-y-2'
                : 'p-4 sm:p-6 space-y-4'
            }
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-slate-600 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                <Users className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                {game.minPlayers}–{game.maxPlayers} คน
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                {game.durationMinutes} นาที
              </span>
              {columnCount !== 3 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-sans">
                    <Zap className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    ความยาก: {game.difficulty}
                  </span>
                </>
              )}
              {plugin?.supportsLiveRooms && plugin.catalogLiveCountPrefix && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-bold ${
                      plugin.catalogLiveCountColorClass || 'text-emerald-700'
                    }`}
                  >
                    {plugin.catalogLiveCountPrefix}: {liveRoomsCount} ห้อง
                  </span>
                </>
              )}
            </div>

            <p
              className={`text-slate-600 leading-relaxed ${
                columnCount === 3 ? 'text-xs line-clamp-3' : 'text-sm'
              }`}
            >
              {game.shortSummary}
            </p>

            {/* Expandable Rules & Secret Roles Section */}
            <div className="pt-2 border-t border-rose-100">
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={onToggleExpandRules}
                className="w-full flex items-center justify-between py-1 text-xs font-semibold text-rose-700 hover:text-rose-900 transition-colors cursor-pointer select-none"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <BookOpen className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span className="truncate">
                    กติกา & บทบาท ({game.rolesList.length})
                  </span>
                </span>
                <motion.span
                  animate={{ rotate: isExpanded ? 180 : 0 }}
                  transition={{ duration: 0.22, ease: 'easeInOut' }}
                  className="inline-flex items-center justify-center shrink-0"
                >
                  <ChevronDown className="w-4 h-4 text-rose-500" />
                </motion.span>
              </button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    key="rules-accordion-content"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2.5 space-y-3 text-xs text-slate-700 bg-rose-50/50 p-3 sm:p-4 rounded-xl border border-rose-100">
                      <div>
                        <h3 className="font-bold text-rose-900 mb-1.5 inline-flex items-center gap-1.5">
                          <Dice5 className="w-3.5 h-3.5 text-rose-600" />
                          <span>สรุปลำดับการเล่น</span>
                        </h3>
                        <ol className="list-decimal list-inside space-y-1 text-slate-600 pl-1">
                          {game.rulesOverview.map((rule, idx) => (
                            <li key={idx} className="leading-relaxed">
                              {rule}
                            </li>
                          ))}
                        </ol>
                      </div>

                      <div className="pt-2 border-t border-rose-200/60">
                        <h3 className="font-bold text-rose-900 mb-1.5 inline-flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5 text-rose-600" />
                          <span>บทบาทตัวละครในเกม</span>
                        </h3>
                        <div className="space-y-2">
                          {game.rolesList.map((role, rIdx) => (
                            <div
                              key={rIdx}
                              className="flex flex-col sm:flex-row sm:items-baseline gap-1 bg-white/70 p-2 rounded-lg border border-rose-100/80"
                            >
                              <span className="font-bold text-slate-900 shrink-0 inline-flex items-center gap-1">
                                <Sparkles className="w-3 h-3 text-amber-500" />
                                {role.name}
                              </span>
                              <span
                                className="hidden sm:inline text-slate-400"
                                aria-hidden="true"
                              >
                                —
                              </span>
                              <span className="text-slate-600">
                                {role.ability}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>

      {/* Action Footer: Slim half-height strip on 3-column mobile, standard on 1-2 col & sm+ */}
      {isCompact ? (
        columnCount === 3 ? (
          <div className="px-1.5 pb-1.5 pt-0.5 sm:px-3 sm:pb-2.5 sm:pt-1 grid grid-cols-2 gap-1 sm:gap-1.5">
            {plugin ? (
              <button
                type="button"
                onClick={handlePrimaryPlayClick}
                aria-label={
                  isLocked && lockedInfo
                    ? `ปลดล็อก ${game.titleTh} ที่แพ็กเกจ ${lockedInfo.requiredTierName}`
                    : `เข้าสู่โต๊ะ ${game.titleTh}`
                }
                title={
                  isLocked && lockedInfo
                    ? `ปลดล็อกที่ ${lockedInfo.requiredTierName}`
                    : 'เข้าสู่โต๊ะ'
                }
                className={`h-6 sm:h-8 px-1 md:px-2.5 rounded-md sm:rounded-xl border font-bold text-[11px] sm:text-xs inline-flex items-center justify-center gap-1 shadow-2xs active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                  isLocked
                    ? 'bg-slate-900 hover:bg-slate-800 text-amber-200 border-slate-800'
                    : plugin.catalogCtaClass
                }`}
              >
                {isLocked ? (
                  <Lock className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <Play className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 fill-current shrink-0" />
                )}
                <span className="hidden md:inline truncate">
                  {isLocked && lockedInfo
                    ? `ปลดล็อก (${lockedInfo.requiredTierName})`
                    : 'เข้าสู่โต๊ะ'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onQuickOpenRules}
                aria-label={`อ่านกติกา ${game.titleTh}`}
                title="อ่านกติกา"
                className="h-6 sm:h-8 px-1 md:px-2.5 rounded-md sm:rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-[11px] sm:text-xs inline-flex items-center justify-center gap-1 active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap min-w-0"
              >
                <BookOpen className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden md:inline truncate">กติกา</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenGameSubForum(game.slug)}
              aria-label={`คอมมูนิตี้ ${game.titleTh}`}
              title="คอมมู"
              className="h-6 sm:h-8 px-1 md:px-2.5 rounded-md sm:rounded-xl border border-sky-200/80 bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold text-[11px] sm:text-xs inline-flex items-center justify-center gap-1 active:scale-[0.97] transition-colors cursor-pointer whitespace-nowrap min-w-0"
            >
              <MessageSquare className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-sky-600 shrink-0" />
              <span className="hidden md:inline truncate">คอมมู</span>
            </button>
          </div>
        ) : columnCount === 2 ? (
          <div className="px-2 pb-2 pt-1 sm:px-3.5 sm:pb-3 sm:pt-1.5 grid grid-cols-2 gap-1.5 sm:gap-2">
            {plugin ? (
              <button
                type="button"
                onClick={handlePrimaryPlayClick}
                aria-label={
                  isLocked && lockedInfo
                    ? `ปลดล็อก ${game.titleTh} ที่แพ็กเกจ ${lockedInfo.requiredTierName}`
                    : `เข้าสู่โต๊ะ ${game.titleTh}`
                }
                className={`h-8 sm:h-9 px-2 sm:px-3 rounded-xl border font-bold text-[11px] sm:text-xs inline-flex items-center justify-center gap-1 shadow-2xs active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                  isLocked
                    ? 'bg-slate-900 hover:bg-slate-800 text-amber-200 border-slate-800'
                    : plugin.catalogCtaClass
                }`}
              >
                {isLocked ? (
                  <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current shrink-0" />
                )}
                <span className="sm:hidden">
                  {isLocked ? 'ปลดล็อก' : 'เล่น'}
                </span>
                <span className="hidden sm:inline truncate">
                  {isLocked && lockedInfo
                    ? `ปลดล็อก (${lockedInfo.requiredTierName})`
                    : 'เข้าสู่โต๊ะ'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onQuickOpenRules}
                aria-label={`อ่านกติกา ${game.titleTh}`}
                className="h-8 sm:h-9 px-2 sm:px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-[11px] sm:text-xs inline-flex items-center justify-center gap-1 active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap min-w-0"
              >
                <BookOpen className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span>กติกา</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenGameSubForum(game.slug)}
              aria-label={`คอมมูนิตี้ ${game.titleTh}`}
              className="h-8 sm:h-9 px-2 sm:px-3 rounded-xl border border-sky-200/80 bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold text-[11px] sm:text-xs inline-flex items-center justify-center gap-1 active:scale-[0.97] transition-colors cursor-pointer whitespace-nowrap min-w-0"
            >
              <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-600 shrink-0" />
              <span>คอมมู</span>
            </button>
          </div>
        ) : (
          <div className="px-4 pb-3 pt-1.5 sm:px-5 sm:pb-4 flex items-center justify-between gap-3">
            {plugin ? (
              <button
                type="button"
                onClick={handlePrimaryPlayClick}
                className={`h-9 sm:h-10 px-4 sm:px-5 rounded-xl border font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shadow-2xs hover:scale-[1.01] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isLocked
                    ? 'bg-slate-900 hover:bg-slate-800 text-amber-200 border-slate-800'
                    : plugin.catalogCtaClass
                }`}
              >
                {isLocked ? (
                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                )}
                <span>
                  {isLocked && lockedInfo
                    ? `ปลดล็อก (${lockedInfo.requiredTierName})`
                    : 'เข้าสู่โต๊ะ'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onQuickOpenRules}
                className="h-9 sm:h-10 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>อ่านกติกา</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenGameSubForum(game.slug)}
              className="h-9 sm:h-10 px-4 rounded-xl border border-sky-200/80 bg-sky-50 hover:bg-sky-100 text-sky-800 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>คอมมู</span>
            </button>
          </div>
        )
      ) : (
        <div
          className={`bg-amber-50/50 border-t border-amber-100 ${
            columnCount === 3
              ? 'p-1.5 sm:p-3 grid grid-cols-2 gap-1 sm:gap-1.5'
              : columnCount === 2
              ? 'px-2.5 py-2.5 sm:px-5 sm:py-3.5 grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-1.5 sm:gap-2'
              : 'px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2'
          }`}
        >
          {plugin ? (
            <button
              type="button"
              onClick={handlePrimaryPlayClick}
              aria-label={
                isLocked && lockedInfo
                  ? `ปลดล็อก ${game.titleTh} ที่แพ็กเกจ ${lockedInfo.requiredTierName}`
                  : plugin.catalogCtaLabel
              }
              className={`inline-flex items-center justify-center gap-1 font-extrabold border shadow-xs hover:scale-[1.01] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer min-w-0 ${
                columnCount === 3
                  ? 'h-6 sm:h-8 px-1.5 md:px-2.5 rounded-md sm:rounded-xl text-[11px] sm:text-xs'
                  : columnCount === 2
                  ? 'h-8 sm:h-10 px-2 sm:px-4 rounded-xl text-[11px] sm:text-sm sm:shrink-0'
                  : 'h-10 px-4 sm:px-5 rounded-xl text-xs sm:text-sm shrink-0'
              } ${
                isLocked
                  ? 'bg-slate-900 hover:bg-slate-800 text-amber-200 border-slate-800'
                  : plugin.catalogCtaClass
              }`}
            >
              {isLocked ? (
                <Lock
                  className={`${
                    columnCount === 3
                      ? 'w-2.5 h-2.5 sm:w-3.5 sm:h-3.5'
                      : 'w-3.5 h-3.5'
                  } text-amber-400 shrink-0`}
                />
              ) : (
                <Play
                  className={`${
                    columnCount === 3
                      ? 'w-2.5 h-2.5 sm:w-3.5 sm:h-3.5'
                      : 'w-3.5 h-3.5'
                  } fill-current shrink-0`}
                />
              )}
              {columnCount === 3 ? (
                <span className="hidden md:inline truncate">
                  {isLocked && lockedInfo
                    ? `ปลดล็อก (${lockedInfo.requiredTierName})`
                    : 'เข้าสู่โต๊ะ'}
                </span>
              ) : columnCount === 2 ? (
                <>
                  <span className="sm:hidden">
                    {isLocked ? 'ปลดล็อก' : 'เล่น'}
                  </span>
                  <span className="hidden sm:inline truncate">
                    {isLocked && lockedInfo
                      ? `ปลดล็อกที่ ${lockedInfo.requiredTierName}`
                      : plugin.catalogCtaLabel}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {isLocked && lockedInfo
                      ? `ปลดล็อกที่แพ็กเกจ ${lockedInfo.requiredTierName}`
                      : plugin.catalogCtaLabel}
                  </span>
                  {!isLocked && <ArrowRight className="w-4 h-4 shrink-0" />}
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleExpandRules}
              aria-label={`กติกา ${game.titleTh}`}
              className={`inline-flex items-center justify-center gap-1 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200/70 border border-slate-200 transition-colors whitespace-nowrap cursor-pointer min-w-0 ${
                columnCount === 3
                  ? 'h-6 sm:h-8 px-1.5 md:px-2.5 rounded-md sm:rounded-xl text-[11px] sm:text-xs'
                  : columnCount === 2
                  ? 'h-8 sm:h-10 px-2 sm:px-3.5 rounded-xl text-[11px] sm:text-xs sm:shrink-0'
                  : 'h-10 px-3.5 rounded-xl text-xs shrink-0'
              }`}
            >
              <BookOpen
                className={`${
                  columnCount === 3
                    ? 'w-2.5 h-2.5 sm:w-3.5 sm:h-3.5'
                    : 'w-3.5 h-3.5'
                } shrink-0`}
              />
              {columnCount === 3 ? (
                <span className="hidden md:inline">กติกา</span>
              ) : columnCount === 2 ? (
                <>
                  <span className="sm:hidden">กติกา</span>
                  <span className="hidden sm:inline">คู่มือกติกา</span>
                </>
              ) : (
                <span>คู่มือกติกาและข้อมูลบทบาท</span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenGameSubForum(game.slug)}
            aria-label={`คอมมูนิตี้ ${game.titleTh}`}
            className={`inline-flex items-center justify-center gap-1 font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200/80 transition-colors whitespace-nowrap cursor-pointer min-w-0 ${
              columnCount === 3
                ? 'h-6 sm:h-8 px-1.5 md:px-2.5 rounded-md sm:rounded-xl text-[11px] sm:text-xs'
                : columnCount === 2
                ? 'h-8 sm:h-10 px-2 sm:px-3.5 rounded-xl text-[11px] sm:text-xs sm:shrink-0'
                : 'h-10 px-3.5 rounded-xl text-xs shrink-0'
            }`}
          >
            <MessageSquare
              className={`${
                columnCount === 3
                  ? 'w-2.5 h-2.5 sm:w-3.5 sm:h-3.5'
                  : 'w-3.5 h-3.5'
              } text-sky-600 shrink-0`}
            />
            {columnCount === 3 ? (
              <span className="hidden md:inline">คอมมู</span>
            ) : columnCount === 2 ? (
              <>
                <span className="sm:hidden">คอมมู</span>
                <span className="hidden sm:inline">คอมมูนิตี้พูดคุย</span>
              </>
            ) : (
              <span>คอมมูนิตี้พูดคุย</span>
            )}
          </button>
        </div>
      )}
    </article>
  );
};
