import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CorePackageTierId } from '../../utils/packageEntitlement';
import { CountUpNumber, LANDING_EASE } from './LandingMotionPrimitives';

export type ComparisonFeatureKey =
  | 'seats'
  | 'games'
  | 'allGames'
  | 'allGenres'
  | 'hostFree'
  | 'ipadGm'
  | 'eloFriends'
  | 'enterpriseEvent';

interface TierCrestSvgProps {
  tierId: CorePackageTierId;
  isActive: boolean;
  isRecommended?: boolean;
}

export const TierCrestSvg: React.FC<TierCrestSvgProps> = ({
  tierId,
  isActive,
  isRecommended = false,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const animateProps = prefersReducedMotion
    ? {}
    : {
        scale: isActive ? 1.08 : 1,
        y: isActive ? -2 : 0,
        rotate: isActive ? (tierId === 'pro' ? -3 : tierId === 'ultra' ? 2 : 0) : 0,
      };

  return (
    <motion.svg
      viewBox="0 0 48 48"
      className="w-11 h-11 mx-auto overflow-visible"
      aria-hidden="true"
      animate={animateProps}
      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
    >
      {tierId === 'plus' && (
        <g>
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="#ECFDF5"
            stroke={isActive ? '#059669' : '#A7F3D0'}
            strokeWidth="1.6"
          />
          {/* Emerald Starter Meeple */}
          <circle cx="19" cy="17" r="4" fill="#059669" />
          <path
            d="M12.5 32c0-4.2 2.9-7 6.5-7s6.5 2.8 6.5 7H12.5z"
            fill="#047857"
          />
          {/* Single Six-Sided Die */}
          <rect
            x="25"
            y="21"
            width="13"
            height="13"
            rx="3"
            fill="#FFFFFF"
            stroke="#059669"
            strokeWidth="1.5"
          />
          <circle cx="31.5" cy="27.5" r="1.6" fill="#059669" />
        </g>
      )}

      {tierId === 'pro' && (
        <g>
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="#EEF2FF"
            stroke={isActive ? '#4F46E5' : '#C7D2FE'}
            strokeWidth="1.6"
          />
          {/* Back Card */}
          <rect
            x="11"
            y="14"
            width="14"
            height="20"
            rx="2.5"
            transform="rotate(-10 18 24)"
            fill="#C7D2FE"
            stroke="#4F46E5"
            strokeWidth="1.4"
          />
          {/* Front Card */}
          <rect
            x="17"
            y="13"
            width="14"
            height="20"
            rx="2.5"
            transform="rotate(6 24 23)"
            fill="#FFFFFF"
            stroke="#3730A3"
            strokeWidth="1.5"
          />
          <path
            d="M24 19.5l3 3.5-3 3.5-3-3.5 3-3.5z"
            fill="#4F46E5"
          />
          {/* Lucky Die Corner */}
          <rect
            x="27"
            y="25"
            width="11"
            height="11"
            rx="2.5"
            fill="#4F46E5"
          />
          <circle cx="30.5" cy="28.5" r="1.1" fill="#EEF2FF" />
          <circle cx="34.5" cy="32.5" r="1.1" fill="#EEF2FF" />
        </g>
      )}

      {tierId === 'ultra' && (
        <g>
          <circle
            cx="24"
            cy="24"
            r="21"
            fill={isRecommended ? '#FFEDD5' : '#FFF7ED'}
            stroke="#EA580C"
            strokeWidth="1.75"
          />
          <circle
            cx="24"
            cy="24"
            r="16.5"
            fill="none"
            stroke="#FB923C"
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
          />
          {/* Host Vibrant Orange Crown */}
          <path
            d="M12 31L14.5 18.5L20 23.5L24 15L28 23.5L33.5 18.5L36 31H12Z"
            fill="#EA580C"
            stroke="#9A3412"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <rect x="13" y="32.5" width="22" height="3" rx="1.5" fill="#9A3412" />
          <circle cx="24" cy="14" r="1.8" fill="#F43F5E" />
          <circle cx="14" cy="17.5" r="1.4" fill="#F59E0B" />
          <circle cx="34" cy="17.5" r="1.4" fill="#F59E0B" />
        </g>
      )}

      {tierId === 'enterprise' && (
        <g>
          <circle
            cx="24"
            cy="24"
            r="20.5"
            fill="#0F172A"
            stroke={isActive ? '#F43F5E' : '#334155'}
            strokeWidth="1.75"
          />
          {/* Cafe Banquet Pavilion */}
          <path
            d="M12 21L24 13L36 21H12Z"
            fill="#F43F5E"
            stroke="#FDA4AF"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <rect x="15" y="22.5" width="3" height="10" rx="1" fill="#E2E8F0" />
          <rect x="22.5" y="22.5" width="3" height="10" rx="1" fill="#FDA4AF" />
          <rect x="30" y="22.5" width="3" height="10" rx="1" fill="#E2E8F0" />
          <rect x="12.5" y="33.5" width="23" height="2.5" rx="1.25" fill="#94A3B8" />
        </g>
      )}
    </motion.svg>
  );
};

interface FeatureRowIconSvgProps {
  iconKey: ComparisonFeatureKey;
  isHovered: boolean;
}

export const FeatureRowIconSvg: React.FC<FeatureRowIconSvgProps> = ({
  iconKey,
  isHovered,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <motion.div
      animate={
        prefersReducedMotion
          ? {}
          : {
              scale: isHovered ? 1.1 : 1,
              rotate: isHovered ? -4 : 0,
            }
      }
      transition={{ type: 'spring', stiffness: 400, damping: 24 }}
      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
        isHovered
          ? 'bg-amber-50 border-amber-300/90'
          : 'bg-stone-50 border-stone-200/80'
      }`}
    >
      <svg viewBox="0 0 28 28" className="w-5 h-5" aria-hidden="true">
        {iconKey === 'seats' && (
          <g>
            <circle cx="14" cy="14" r="6" fill="#FDE68A" stroke="#92400E" strokeWidth="1.5" />
            <circle cx="14" cy="4.2" r="2.2" fill="#B45309" />
            <circle cx="14" cy="23.8" r="2.2" fill="#B45309" />
            <circle cx="4.2" cy="14" r="2.2" fill="#78716C" />
            <circle cx="23.8" cy="14" r="2.2" fill="#78716C" />
          </g>
        )}

        {iconKey === 'games' && (
          <g>
            <rect
              x="5"
              y="7"
              width="10"
              height="14"
              rx="2"
              transform="rotate(-12 10 14)"
              fill="#FDE68A"
              stroke="#B45309"
              strokeWidth="1.4"
            />
            <rect
              x="12"
              y="6"
              width="10"
              height="14"
              rx="2"
              transform="rotate(8 17 13)"
              fill="#FFFFFF"
              stroke="#92400E"
              strokeWidth="1.5"
            />
            <path d="M17 10.5l2 2.5-2 2.5-2-2.5 2-2.5z" fill="#B45309" />
          </g>
        )}

        {iconKey === 'allGames' && (
          <g>
            <rect
              x="5"
              y="10"
              width="18"
              height="12"
              rx="2.5"
              fill="#FEF3C7"
              stroke="#92400E"
              strokeWidth="1.5"
            />
            <path
              d="M4 10l3-4.5h14L24 10H4z"
              fill="#B45309"
              stroke="#78350F"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M14 13l1.2 2.4 2.6.4-1.9 1.8.5 2.6L14 19l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4L14 13z"
              fill="#D97706"
            />
          </g>
        )}

        {iconKey === 'allGenres' && (
          <g>
            <rect x="4.5" y="4.5" width="8.2" height="8.2" rx="2" fill="#B45309" />
            <rect x="15.3" y="4.5" width="8.2" height="8.2" rx="2" fill="#0F172A" />
            <rect x="4.5" y="15.3" width="8.2" height="8.2" rx="2" fill="#059669" />
            <rect x="15.3" y="15.3" width="8.2" height="8.2" rx="2" fill="#D97706" />
          </g>
        )}

        {iconKey === 'hostFree' && (
          <g>
            <path
              d="M5 19.5L7.5 10.5L11.5 14L14 8L16.5 14L20.5 10.5L23 19.5H5Z"
              fill="#F59E0B"
              stroke="#92400E"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <rect x="6" y="21" width="16" height="2.4" rx="1.2" fill="#78350F" />
          </g>
        )}

        {iconKey === 'ipadGm' && (
          <g>
            <rect
              x="4"
              y="6.5"
              width="20"
              height="15"
              rx="2.5"
              fill="#FFFFFF"
              stroke="#334155"
              strokeWidth="1.5"
            />
            <motion.rect
              x="8.5"
              y="12"
              width="2.2"
              height="4"
              rx="1"
              fill="#B45309"
              animate={
                prefersReducedMotion || !isHovered
                  ? { scaleY: 1 }
                  : { scaleY: [1, 1.5, 0.8, 1.2, 1] }
              }
              transition={{ duration: 0.7, repeat: isHovered ? Infinity : 0 }}
            />
            <motion.rect
              x="12.9"
              y="9.5"
              width="2.2"
              height="9"
              rx="1"
              fill="#D97706"
              animate={
                prefersReducedMotion || !isHovered
                  ? { scaleY: 1 }
                  : { scaleY: [1, 0.65, 1.25, 0.85, 1] }
              }
              transition={{ duration: 0.7, delay: 0.1, repeat: isHovered ? Infinity : 0 }}
            />
            <motion.rect
              x="17.3"
              y="11.5"
              width="2.2"
              height="5"
              rx="1"
              fill="#B45309"
              animate={
                prefersReducedMotion || !isHovered
                  ? { scaleY: 1 }
                  : { scaleY: [1, 1.4, 0.75, 1.3, 1] }
              }
              transition={{ duration: 0.7, delay: 0.2, repeat: isHovered ? Infinity : 0 }}
            />
          </g>
        )}

        {iconKey === 'eloFriends' && (
          <g>
            <path
              d="M8.5 7h11v4.5a5.5 5.5 0 0 1-11 0V7z"
              fill="#FEF3C7"
              stroke="#B45309"
              strokeWidth="1.5"
            />
            <path d="M14 17v4M10 21.5h8" stroke="#92400E" strokeWidth="1.6" strokeLinecap="round" />
            <path
              d="M8.5 8.5H6a1.5 1.5 0 0 0 0 3h2.5M19.5 8.5H22a1.5 1.5 0 0 1 0 3h-2.5"
              fill="none"
              stroke="#D97706"
              strokeWidth="1.4"
            />
          </g>
        )}

        {iconKey === 'enterpriseEvent' && (
          <g>
            <path
              d="M5 12L14 6.5L23 12H5Z"
              fill="#0F172A"
              stroke="#F59E0B"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <rect x="7" y="13.5" width="3" height="7" rx="1" fill="#334155" />
            <rect x="12.5" y="13.5" width="3" height="7" rx="1" fill="#D97706" />
            <rect x="18" y="13.5" width="3" height="7" rx="1" fill="#334155" />
            <rect x="5.5" y="21" width="17" height="2" rx="1" fill="#475569" />
          </g>
        )}
      </svg>
    </motion.div>
  );
};

interface SeatTableGaugeSvgProps {
  seats: number;
  tierId: CorePackageTierId;
  isHighlighted: boolean;
  delayIndex: number;
}

export const SeatTableGaugeSvg: React.FC<SeatTableGaugeSvgProps> = ({
  seats,
  tierId,
  isHighlighted,
  delayIndex,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const clampedSeats = Math.max(1, Math.min(24, Math.round(seats)));
  const innerCount = Math.min(clampedSeats, 10);
  const outerCount = clampedSeats > 10 ? clampedSeats - 10 : 0;

  const tokenColor =
    tierId === 'ultra'
      ? '#EA580C'
      : tierId === 'pro'
      ? '#4F46E5'
      : tierId === 'enterprise'
      ? '#0F172A'
      : '#059669';

  const outerTokenColor = tierId === 'enterprise' ? '#E11D48' : tokenColor;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg
        viewBox="0 0 88 64"
        className="w-[76px] h-[54px] overflow-visible"
        aria-hidden="true"
      >
        {/* Outer banquet table ring when > 10 seats */}
        {outerCount > 0 && (
          <circle
            cx="44"
            cy="32"
            r="26"
            fill="none"
            stroke="#E7E5E4"
            strokeWidth="1"
            strokeDasharray="2 3"
          />
        )}

        {/* Inner wooden board-game tabletop */}
        <circle
          cx="44"
          cy="32"
          r="13.5"
          fill={isHighlighted ? '#FEF3C7' : '#F5EFE6'}
          stroke={tierId === 'enterprise' ? '#334155' : '#D6C3A5'}
          strokeWidth="1.6"
        />
        {/* Tiny center board card */}
        <rect
          x="39.5"
          y="28.5"
          width="9"
          height="7"
          rx="1.5"
          fill="#FFFFFF"
          stroke="#B45309"
          strokeWidth="1"
        />

        {/* Inner Ring Seats */}
        {Array.from({ length: innerCount }).map((_, idx) => {
          const angle = (idx / innerCount) * Math.PI * 2 - Math.PI / 2;
          const cx = 44 + Math.cos(angle) * 19.5;
          const cy = 32 + Math.sin(angle) * 19.5;

          return (
            <motion.circle
              key={`inner-${idx}`}
              cx={cx}
              cy={cy}
              r={innerCount >= 8 ? 2.5 : 3}
              fill={tokenColor}
              stroke="#FFFFFF"
              strokeWidth="0.9"
              initial={prefersReducedMotion ? false : { scale: 0, opacity: 0 }}
              whileInView={{ scale: 1, opacity: 1 }}
              viewport={{ once: false, amount: 0.2 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      type: 'spring',
                      stiffness: 420,
                      damping: 22,
                      delay: delayIndex * 0.05 + idx * 0.025,
                    }
              }
            />
          );
        })}

        {/* Outer Banquet Ring Seats (for Enterprise 20-seat tables) */}
        {Array.from({ length: outerCount }).map((_, idx) => {
          const angle = (idx / outerCount) * Math.PI * 2 - Math.PI / 2 + 0.16;
          const cx = 44 + Math.cos(angle) * 27;
          const cy = 32 + Math.sin(angle) * 27;

          return (
            <motion.circle
              key={`outer-${idx}`}
              cx={cx}
              cy={cy}
              r={2.4}
              fill={outerTokenColor}
              stroke="#FFFFFF"
              strokeWidth="0.9"
              initial={prefersReducedMotion ? false : { scale: 0, opacity: 0 }}
              whileInView={{ scale: 1, opacity: 1 }}
              viewport={{ once: false, amount: 0.2 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      type: 'spring',
                      stiffness: 400,
                      damping: 22,
                      delay: delayIndex * 0.05 + 0.22 + idx * 0.02,
                    }
              }
            />
          );
        })}
      </svg>

      <span className="font-mono font-extrabold text-slate-900 tabular-nums text-xs sm:text-sm whitespace-nowrap">
        <CountUpNumber
          to={seats}
          suffix=" คน"
          durationMs={740}
          delayMs={delayIndex * 60}
          useLocale={false}
        />
      </span>
    </div>
  );
};

interface GameDeckMeterSvgProps {
  unlocked: number;
  total: number;
  tierId: CorePackageTierId;
  isHighlighted: boolean;
  delayIndex: number;
}

export const GameDeckMeterSvg: React.FC<GameDeckMeterSvgProps> = ({
  unlocked,
  total,
  tierId,
  isHighlighted,
  delayIndex,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const safeTotal = Math.max(1, total);
  const clampedUnlocked = Math.max(0, Math.min(safeTotal, unlocked));
  const isFullLibrary = clampedUnlocked >= safeTotal;

  // Render clean mini card tiles representing the full catalog
  const slotCount = safeTotal;
  const tileWidth = 5.4;
  const gap = 2.1;
  const totalWidth = slotCount * tileWidth + (slotCount - 1) * gap;
  const startX = (104 - totalWidth) / 2;

  const activeColor = isFullLibrary
    ? tierId === 'enterprise'
      ? '#0F172A'
      : '#EA580C'
    : tierId === 'pro'
    ? '#4F46E5'
    : '#059669';

  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg
        viewBox="0 0 104 34"
        className="w-[98px] h-[32px] overflow-visible"
        aria-hidden="true"
      >
        {Array.from({ length: slotCount }).map((_, idx) => {
          const isUnlockedCard = idx < clampedUnlocked;
          const x = startX + idx * (tileWidth + gap);
          const archOffset = Math.abs(idx - (slotCount - 1) / 2) * 0.38;
          const y = isUnlockedCard ? 5 + archOffset : 8 + archOffset;
          const height = isUnlockedCard ? 20 : 16;

          return (
            <motion.rect
              key={`deck-${idx}`}
              x={x}
              y={y}
              width={tileWidth}
              height={height}
              rx="1.6"
              fill={
                isUnlockedCard
                  ? isFullLibrary && idx % 2 === 1 && tierId === 'ultra'
                    ? '#F43F5E'
                    : isFullLibrary && idx % 2 === 1 && tierId === 'enterprise'
                    ? '#E11D48'
                    : activeColor
                  : '#F5F5F4'
              }
              stroke={
                isUnlockedCard
                  ? isHighlighted
                    ? '#FED7AA'
                    : 'rgba(255,255,255,0.65)'
                  : '#D6D3D1'
              }
              strokeWidth="0.7"
              initial={prefersReducedMotion ? false : { scaleY: 0.2, opacity: 0.25 }}
              whileInView={{ scaleY: 1, opacity: 1 }}
              viewport={{ once: false, amount: 0.2 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      duration: 0.34,
                      ease: LANDING_EASE,
                      delay: delayIndex * 0.05 + idx * 0.025,
                    }
              }
            />
          );
        })}
      </svg>

      <div className="inline-flex items-center gap-1.5">
        <span
          className={`font-mono font-extrabold tabular-nums text-xs sm:text-sm whitespace-nowrap ${
            tierId === 'ultra'
              ? 'text-orange-600'
              : tierId === 'pro'
              ? 'text-indigo-700'
              : tierId === 'plus'
              ? 'text-emerald-700'
              : 'text-slate-900'
          }`}
        >
          <CountUpNumber
            to={unlocked}
            suffix={` / ${total} เกม`}
            durationMs={780}
            delayMs={delayIndex * 60}
            useLocale={false}
          />
        </span>
      </div>
    </div>
  );
};

interface InclusionSealSvgProps {
  included: boolean;
  isRecommended?: boolean;
  isHighlighted?: boolean;
  delayIndex: number;
}

export const InclusionSealSvg: React.FC<InclusionSealSvgProps> = ({
  included,
  isRecommended = false,
  isHighlighted = false,
  delayIndex,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());

  if (!included) {
    return (
      <svg
        viewBox="0 0 28 28"
        className="w-7 h-7 mx-auto"
        role="img"
        aria-label="ไม่รวมในแพ็กเกจนี้"
      >
        <circle
          cx="14"
          cy="14"
          r="10"
          fill="#FAF8F5"
          stroke="#E7E5E4"
          strokeWidth="1.2"
        />
        <line
          x1="10"
          y1="14"
          x2="18"
          y2="14"
          stroke="#C7C2BA"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <motion.svg
      viewBox="0 0 28 28"
      className="w-7 h-7 mx-auto overflow-visible"
      role="img"
      aria-label="รองรับ"
      animate={
        prefersReducedMotion
          ? {}
          : {
              scale: isHighlighted ? 1.12 : 1,
            }
      }
      transition={{ type: 'spring', stiffness: 380, damping: 24 }}
    >
      <motion.circle
        cx="14"
        cy="14"
        r="11"
        fill={isRecommended || isHighlighted ? '#ECFDF5' : '#F0FDF4'}
        stroke={isHighlighted ? '#059669' : '#A7F3D0'}
        strokeWidth="1.35"
        initial={prefersReducedMotion ? false : { scale: 0.7, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 1 }}
        viewport={{ once: false, amount: 0.2 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.28, ease: LANDING_EASE, delay: delayIndex * 0.04 }
        }
      />
      <motion.path
        d="M9.5 14.4L12.6 17.5L18.8 11"
        fill="none"
        stroke="#047857"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={{ once: false, amount: 0.2 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : {
                pathLength: {
                  duration: 0.36,
                  ease: LANDING_EASE,
                  delay: 0.08 + delayIndex * 0.04,
                },
                opacity: { duration: 0.15, delay: 0.08 + delayIndex * 0.04 },
              }
        }
      />
    </motion.svg>
  );
};
