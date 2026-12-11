import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { BookOpen, Lock, Play } from 'lucide-react';
import { BoardGame } from '../types/boardgame';
import { parseGoogleDriveUrl } from '../utils/googleDriveMedia';
import { GamePluginManifest, PlayableGameSlug } from '../config/gameRegistry';
import { useLongPress } from '../hooks/useLongPress';

export interface GameCatalogCardProps {
  game: BoardGame;
  plugin?: GamePluginManifest;
  liveRoomsCount: number;
  hasImageError: boolean;
  customCoverUrl?: string;
  lockedInfo?: { requiredTierName: string } | null;
  dealIndex?: number;
  dealDirection?: number;
  tutorialVideoUrl?: string | null;
  onImageError: () => void;
  onEnterGame: (slug: PlayableGameSlug) => void;
  onLockedGameClick?: (
    slug: PlayableGameSlug,
    requiredTierName: string
  ) => void;
  onOpenPreview: (game: BoardGame) => void;
  onOpenVideoTutorial?: (game: BoardGame) => void;
}

const TILT_SPRING = { stiffness: 260, damping: 24, mass: 0.65 };
const SHEEN_SPRING = { stiffness: 220, damping: 26 };
const DEAL_SPRING = { type: 'spring' as const, stiffness: 340, damping: 27, mass: 0.78 };
const PRESS_SPRING = { type: 'spring' as const, stiffness: 460, damping: 28 };

function splitBilingualGameTitle(
  titleTh: string,
  titleEn?: string
): { thaiTitle: string; englishTitle: string; thaiBaseGlyphCount: number } {
  const match = titleTh.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  const thaiTitle = (match ? match[1] : titleTh).trim();
  const englishTitle = (titleEn || (match ? match[2] : '')).trim();
  const thaiBaseGlyphCount = thaiTitle.replace(
    /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g,
    ''
  ).length;
  return { thaiTitle, englishTitle, thaiBaseGlyphCount };
}

export const GameCatalogCard: React.FC<GameCatalogCardProps> = ({
  game,
  plugin,
  liveRoomsCount,
  hasImageError,
  customCoverUrl,
  lockedInfo = null,
  dealIndex = 0,
  dealDirection = 1,
  tutorialVideoUrl,
  onImageError,
  onEnterGame,
  onLockedGameClick,
  onOpenPreview,
  onOpenVideoTutorial,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const cardRef = useRef<HTMLDivElement>(null);
  const [isPointerHovering, setIsPointerHovering] = useState<boolean>(false);
  const [tapSweepNonce, setTapSweepNonce] = useState<number>(0);

  const handleCardActivate = () => {
    if (!plugin) {
      onOpenPreview(game);
      return;
    }
    if (lockedInfo && onLockedGameClick) {
      onLockedGameClick(plugin.slug, lockedInfo.requiredTierName);
      return;
    }
    onEnterGame(plugin.slug);
  };

  const hasTutorialVideo = Boolean(tutorialVideoUrl || game.tutorialVideoUrl);

  const { isPressing, progress, handlers: longPressHandlers } = useLongPress({
    thresholdMs: 650,
    moveThresholdPx: 12,
    disabled: !onOpenVideoTutorial,
    onLongPress: () => {
      if (onOpenVideoTutorial) {
        onOpenVideoTutorial(game);
      }
    },
    onClick: () => {
      handleCardActivate();
    },
  });

  // Zero-rerender pointer-tracking motion values for 60fps 3D tilt & gold sheen
  const mouseXNorm = useMotionValue(0);
  const mouseYNorm = useMotionValue(0);
  const sheenPercentX = useMotionValue(50);
  const sheenPercentY = useMotionValue(35);
  const sheenOpacityRaw = useMotionValue(0);

  const rotateX = useSpring(useTransform(mouseYNorm, [-0.5, 0.5], [6, -6]), TILT_SPRING);
  const rotateY = useSpring(useTransform(mouseXNorm, [-0.5, 0.5], [-7, 7]), TILT_SPRING);
  const smoothSheenX = useSpring(sheenPercentX, SHEEN_SPRING);
  const smoothSheenY = useSpring(sheenPercentY, SHEEN_SPRING);
  const sheenOpacity = useSpring(sheenOpacityRaw, { stiffness: 240, damping: 28 });

  const isLocked = Boolean(plugin && lockedInfo);
  const isUltraTier = Boolean(
    lockedInfo?.requiredTierName.toLowerCase().includes('ultra')
  );

  // Champagne-gold specular radial sheen following cursor across the 4:3 cover
  const foilSheenBackground = useMotionTemplate`radial-gradient(240px circle at ${smoothSheenX}% ${smoothSheenY}%, ${
    isLocked && !isUltraTier
      ? 'rgba(246, 232, 204, 0.24), rgba(200, 164, 107, 0.11) 42%, transparent 72%'
      : 'rgba(255, 240, 200, 0.34), rgba(212, 176, 116, 0.16) 40%, transparent 72%'
  })`;

  const borderGleamBackground = useMotionTemplate`radial-gradient(280px circle at ${smoothSheenX}% ${smoothSheenY}%, rgba(212, 176, 116, 0.32), transparent 65%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    longPressHandlers.onPointerMove(e);
    if (prefersReducedMotion || e.pointerType !== 'mouse') return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    mouseXNorm.set(Math.max(-0.5, Math.min(0.5, px - 0.5)));
    mouseYNorm.set(Math.max(-0.5, Math.min(0.5, py - 0.5)));
    sheenPercentX.set(Math.max(0, Math.min(100, px * 100)));
    sheenPercentY.set(Math.max(0, Math.min(100, py * 100)));
    sheenOpacityRaw.set(1);
    if (!isPointerHovering) {
      setIsPointerHovering(true);
    }
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    longPressHandlers.onPointerCancel(e);
    if (e.pointerType !== 'mouse') return;
    mouseXNorm.set(0);
    mouseYNorm.set(0);
    sheenOpacityRaw.set(0);
    setIsPointerHovering(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    longPressHandlers.onPointerDown(e);
    if (prefersReducedMotion) return;
    // Trigger subtle diagonal gold shimmer sweep on touch/tap
    if (e.pointerType !== 'mouse') {
      setTapSweepNonce((n) => n + 1);
    }
  };

  const { thaiTitle, englishTitle, thaiBaseGlyphCount } =
    splitBilingualGameTitle(game.titleTh, game.titleEn);

  const activeCoverSource = customCoverUrl || game.coverImage;
  const parsedMedia = parseGoogleDriveUrl(activeCoverSource);
  const isVideoPreview =
    parsedMedia.isDrive &&
    (activeCoverSource.toLowerCase().includes('video') ||
      activeCoverSource.toLowerCase().endsWith('.mp4') ||
      activeCoverSource.toLowerCase().includes('export=download'));

  // Capped stagger delay so bottom rows still deal briskly without feeling sluggish
  const dealDelay = prefersReducedMotion ? 0 : Math.min(dealIndex * 0.042, 0.28);
  const dirSign = dealDirection === 0 ? 1 : Math.sign(dealDirection);

  return (
    <motion.div
      initial={
        prefersReducedMotion
          ? { opacity: 0 }
          : {
              opacity: 0,
              x: dirSign * 26,
              y: 20,
              scale: 0.94,
              rotateZ: dirSign * -1.4,
            }
      }
      animate={{
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
        rotateZ: 0,
      }}
      transition={
        prefersReducedMotion
          ? { duration: 0.14 }
          : {
              ...DEAL_SPRING,
              delay: dealDelay,
              opacity: { duration: 0.2, delay: dealDelay, ease: 'easeOut' },
            }
      }
      style={{ perspective: 950 }}
      className="h-full min-w-0"
    >
      <motion.div
        ref={cardRef}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleCardActivate();
          }
        }}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onPointerUp={longPressHandlers.onPointerUp}
        onPointerCancel={longPressHandlers.onPointerCancel}
        onContextMenu={longPressHandlers.onContextMenu}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.968 }}
        animate={
          prefersReducedMotion
            ? undefined
            : {
                y: isPointerHovering ? -4 : 0,
                scale: isPointerHovering ? 1.015 : 1,
              }
        }
        transition={PRESS_SPRING}
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
        }
        aria-label={
          isLocked && lockedInfo
            ? `${game.titleTh} แพ็กเกจ ${lockedInfo.requiredTierName} แตะเพื่อดูสิทธิ์ปลดล็อก`
            : `เข้าสู่โต๊ะเกม ${game.titleTh}`
        }
        className={`group relative h-full flex flex-col bg-white rounded-2xl overflow-hidden border cursor-pointer select-none min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08952] ${
          isLocked
            ? 'border-[#E6DDD0] hover:border-[#C8A46B]/85 shadow-[0_6px_20px_-14px_rgba(28,25,23,0.14)] hover:shadow-[0_18px_34px_-16px_rgba(176,137,82,0.34)]'
            : 'border-[#E8DFD1] hover:border-[#B08952] shadow-[0_8px_24px_-14px_rgba(28,25,23,0.16)] hover:shadow-[0_20px_38px_-16px_rgba(176,137,82,0.38)]'
        }`}
      >
        {/* Subtle champagne rim glow on desktop hover */}
        {!prefersReducedMotion && (
          <motion.div
            aria-hidden="true"
            style={{
              opacity: sheenOpacity,
              background: borderGleamBackground,
            }}
            className="pointer-events-none absolute inset-0 z-20 rounded-2xl mix-blend-soft-light"
          />
        )}

        {/* Editorial 4:3 Full-Bleed Poster Artwork */}
        <div className="relative aspect-[4/3] w-full bg-[#F3EDE2] overflow-hidden">
          {isVideoPreview ? (
            <motion.video
              src={parsedMedia.directVideoUrl}
              autoPlay
              loop
              muted
              playsInline
              animate={
                prefersReducedMotion
                  ? undefined
                  : { scale: isPointerHovering ? 1.045 : 1 }
              }
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="w-full h-full object-cover"
            />
          ) : !hasImageError ? (
            <motion.img
              src={
                parsedMedia.isDrive
                  ? parsedMedia.directImageUrl
                  : activeCoverSource
              }
              alt={`ภาพหน้าปกบอร์ดเกม ${game.titleTh}`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={onImageError}
              animate={
                prefersReducedMotion
                  ? undefined
                  : { scale: isPointerHovering ? 1.045 : 1 }
              }
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className={`w-full h-full object-cover ${
                isLocked ? 'saturate-[0.88] brightness-[0.95]' : ''
              }`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F7F1E6] via-[#EFE5D4] to-[#E6D7BE] p-3 text-center">
              <span className="text-xs sm:text-sm font-bold text-[#443627] whitespace-nowrap truncate max-w-full">
                {thaiTitle}
              </span>
              {englishTitle && (
                <span className="text-[11px] font-medium text-[#786A58] truncate max-w-full mt-0.5">
                  ({englishTitle})
                </span>
              )}
            </div>
          )}

          {/* Pointer-tracked Champagne Gold Foil Sheen Overlay (Desktop) */}
          {!prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              style={{
                opacity: sheenOpacity,
                background: foilSheenBackground,
              }}
              className="pointer-events-none absolute inset-0 z-[5]"
            />
          )}

          {/* Diagonal Champagne Gold Shimmer Sweep (Fires once on hover enter or touch tap) */}
          {!prefersReducedMotion && (isPointerHovering || tapSweepNonce > 0) && (
            <motion.div
              key={`${isPointerHovering ? 'hover' : 'idle'}-${tapSweepNonce}`}
              aria-hidden="true"
              initial={{ x: '-130%', opacity: 0 }}
              animate={{ x: '140%', opacity: [0, 0.72, 0] }}
              transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-y-0 -left-1/4 w-1/2 z-[6] -skew-x-24 bg-gradient-to-r from-transparent via-[#FFF2CC]/55 to-transparent"
            />
          )}

          {/* Delicate warm bottom rim vignette for seamless transition into ivory card body */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 z-[7] bg-gradient-to-t from-[#1C1917]/30 via-[#1C1917]/5 to-transparent"
          />

          {/* Top-Left Status Crest: Live Rooms (Unlocked) or Quiet Luxury Tier Crest (Pro / Ultra) */}
          {isLocked && lockedInfo ? (
            <div
              className={`absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold tracking-wide shadow-sm backdrop-blur-xs border ${
                isUltraTier
                  ? 'bg-[#1C1917]/90 text-[#F3D79B] border-[#D4B074]/60'
                  : 'bg-[#292524]/88 text-[#EBD7B7] border-[#C8A46B]/45'
              }`}
            >
              <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#D4B074] shrink-0" />
              <span>{lockedInfo.requiredTierName}</span>
            </div>
          ) : (
            plugin?.supportsLiveRooms &&
            liveRoomsCount > 0 && (
              <div className="absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1C1917]/82 text-[#FBF7F0] border border-white/15 text-[10px] sm:text-[11px] font-semibold font-mono tabular-nums backdrop-blur-xs">
                <span>เปิด {liveRoomsCount} ห้อง</span>
              </div>
            )
          )}

          {/* Top-Right Tutorial Video Quick Trigger */}
          {hasTutorialVideo && onOpenVideoTutorial && (
            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { scale: 1.08 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
              transition={PRESS_SPRING}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenVideoTutorial(game);
              }}
              aria-label={`ดูวิดีโอสอนเล่น ${game.titleTh}`}
              title="ดูวิดีโอสอนเล่น (หรือกดค้างที่การ์ด)"
              className="absolute top-2 right-12 z-10 h-8 px-2.5 rounded-full bg-slate-900/85 hover:bg-slate-950 text-amber-300 hover:text-amber-200 border border-amber-400/50 shadow-xs flex items-center gap-1 cursor-pointer text-[10.5px] font-bold backdrop-blur-xs"
            >
              <Play className="w-3 h-3 fill-amber-300 shrink-0" />
              <span className="hidden sm:inline">วิดีโอ</span>
            </motion.button>
          )}

          {/* Top-Right Discreet Rules & Community Preview Trigger */}
          <motion.button
            type="button"
            whileHover={prefersReducedMotion ? undefined : { scale: 1.08 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
            transition={PRESS_SPRING}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenPreview(game);
            }}
            aria-label={`ดูกติกาและคอมมูนิตี้ ${game.titleTh}`}
            title="ดูกติกา บทบาท และคอมมูนิตี้"
            className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#443627] hover:text-[#1C1917] border border-white/80 shadow-xs flex items-center justify-center cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
          </motion.button>
        </div>

        {/* Long Press 650ms Visual Progress Overlay */}
        {isPressing && (
          <div className="absolute inset-0 z-30 pointer-events-none flex flex-col items-center justify-center bg-black/60 backdrop-blur-xs select-none">
            <div className="relative w-16 h-16 flex items-center justify-center">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  className="stroke-white/20 fill-none"
                  strokeWidth="4"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  className="stroke-amber-400 fill-none"
                  strokeWidth="4"
                  strokeDasharray={2 * Math.PI * 26}
                  strokeDashoffset={2 * Math.PI * 26 * (1 - progress)}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-amber-300">
                <Play className="w-6 h-6 fill-amber-400 translate-x-0.5" />
              </div>
            </div>
            <span className="mt-2 text-xs font-bold text-amber-200 drop-shadow-md">
              กดค้างดูวิดีโอสอนเล่น
            </span>
            <span className="text-[10px] text-white/85 font-mono tabular-nums">
              {Math.round(progress * 100)}%
            </span>
          </div>
        )}

        {/* Crisp Ivory Card Info Body — Single-Line Thai Title + Parenthesized English Subtitle */}
        <div className="flex-1 flex flex-col justify-between px-3 py-2.5 sm:px-3.5 sm:py-3 gap-2 min-w-0">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[10px] sm:text-[11px] font-medium text-[#8C7454] truncate">
              {game.categoryLabel}
            </p>
            <h3
              className={`font-bold text-[#1C1917] leading-snug tracking-tight whitespace-nowrap truncate min-w-0 ${
                thaiBaseGlyphCount >= 12
                  ? 'text-[12px] sm:text-[14.5px]'
                  : 'text-[13px] sm:text-[15px]'
              }`}
              title={game.titleTh}
            >
              {thaiTitle}
            </h3>
            {englishTitle && (
              <p
                className="text-[11px] sm:text-xs font-medium text-[#786A58] leading-tight truncate min-w-0"
                title={`(${englishTitle})`}
              >
                ({englishTitle})
              </p>
            )}
          </div>

          {/* Quiet Unboxed Metadata Footer + Subtle Champagne Action Cue */}
          <div className="pt-2 border-t border-[#F3ECE0] flex items-center justify-between gap-2 text-[11px] sm:text-xs text-stone-500">
            <span className="font-mono tabular-nums truncate">
              {game.minPlayers}–{game.maxPlayers} คน · {game.durationMinutes} นาที
            </span>

            {isLocked ? (
              <motion.span
                animate={
                  prefersReducedMotion
                    ? undefined
                    : { scale: isPointerHovering ? 1.08 : 1 }
                }
                transition={PRESS_SPRING}
                className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#F5EFE4] text-[#9A7440] shrink-0"
              >
                <Lock className="w-3 h-3" />
              </motion.span>
            ) : (
              <motion.span
                animate={
                  prefersReducedMotion
                    ? undefined
                    : {
                        scale: isPointerHovering ? 1.1 : 1,
                        x: isPointerHovering ? 1.5 : 0,
                      }
                }
                transition={PRESS_SPRING}
                className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#1C1917] group-hover:bg-[#9A7440] text-[#FAF7F2] shrink-0"
              >
                <Play className="w-2.5 h-2.5 fill-current translate-x-[0.5px]" />
              </motion.span>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
