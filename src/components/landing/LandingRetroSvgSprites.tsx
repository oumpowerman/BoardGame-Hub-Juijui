import React from 'react';
import { motion } from 'motion/react';

export type GhostVariant = 'red' | 'cyan' | 'pink' | 'orange';
export type DiceFaceValue = 1 | 2 | 3 | 4 | 5 | 6;
export type CardSuitKind = 'heart' | 'diamond' | 'spade' | 'crown';

const GHOST_COLORS: Record<GhostVariant, { body: string; shade: string }> = {
  red: { body: '#FB7185', shade: '#E11D48' },
  cyan: { body: '#22D3EE', shade: '#0891B2' },
  pink: { body: '#F472B6', shade: '#DB2777' },
  orange: { body: '#FB923C', shade: '#EA580C' },
};

const DICE_PIP_COORDS: Record<DiceFaceValue, Array<[number, number]>> = {
  1: [[24, 24]],
  2: [
    [15, 15],
    [33, 33],
  ],
  3: [
    [15, 15],
    [24, 24],
    [33, 33],
  ],
  4: [
    [15, 15],
    [33, 15],
    [15, 33],
    [33, 33],
  ],
  5: [
    [15, 15],
    [33, 15],
    [24, 24],
    [15, 33],
    [33, 33],
  ],
  6: [
    [15, 14],
    [33, 14],
    [15, 24],
    [33, 24],
    [15, 34],
    [33, 34],
  ],
};

export const RetroJoypadSvg: React.FC<{
  className?: string;
  isActivated?: boolean;
}> = ({ className = 'w-32 h-20', isActivated = false }) => (
  <svg viewBox="0 0 128 84" className={className} aria-hidden="true">
    {/* Electric Combo Lightning Bolts when clicked */}
    {isActivated && (
      <g>
        <path
          d="M28 2L18 14h8l-4 10 14-13h-8L28 2z"
          fill="#FACC15"
          stroke="#B45309"
          strokeWidth="1"
        />
        <path
          d="M100 2L90 14h8l-4 10 14-13h-8L100 2z"
          fill="#38BDF8"
          stroke="#0369A1"
          strokeWidth="1"
        />
        <rect x="60" y="0" width="8" height="4" fill="#F43F5E" />
      </g>
    )}

    {/* Cable stub */}
    <rect x="61" y="4" width="6" height="12" rx="2" fill="#475569" />
    {/* Controller main shell */}
    <path
      d="M34 16h60a24 24 0 0 1 24 24v8a22 22 0 0 1-22 22c-10 0-16-6-20-12H52c-4 6-10 12-20 12A22 22 0 0 1 10 48v-8a24 24 0 0 1 24-24z"
      fill={isActivated ? '#FEF3C7' : '#F1F5F9'}
      stroke="#1E293B"
      strokeWidth="3"
    />
    {/* Inner dark faceplate */}
    <rect
      x="43"
      y="26"
      width="42"
      height="28"
      rx="6"
      fill={isActivated ? '#F59E0B' : '#94A3B8'}
      opacity={isActivated ? 0.35 : 0.45}
    />
    {/* Left circle well + Cross D-Pad */}
    <circle
      cx="33"
      cy="42"
      r="15"
      fill="#CBD5E1"
      stroke="#475569"
      strokeWidth="1.5"
    />
    <path
      d="M29 31h8v7h7v8h-7v7h-8v-7h-7v-8h7v-7z"
      fill={isActivated ? '#0F172A' : '#1E293B'}
    />
    <circle
      cx="33"
      cy="42"
      r="2.5"
      fill={isActivated ? '#FACC15' : '#475569'}
    />

    {/* Center Select / Start diagonal pills */}
    <rect
      x="51"
      y="43"
      width="10"
      height="4"
      rx="2"
      transform="rotate(-24 56 45)"
      fill="#334155"
    />
    <rect
      x="65"
      y="43"
      width="10"
      height="4"
      rx="2"
      transform="rotate(-24 70 45)"
      fill="#334155"
    />

    {/* Right circular button pad */}
    <circle
      cx="95"
      cy="42"
      r="15.5"
      fill="#E2E8F0"
      stroke="#475569"
      strokeWidth="1.5"
    />
    {/* 4 Colorful SNES Arcade Buttons */}
    <circle
      cx="95"
      cy={isActivated ? 34 : 32.5}
      r={isActivated ? 5 : 4.5}
      fill="#38BDF8"
      stroke="#0369A1"
      strokeWidth="1.3"
    />
    <circle
      cx="104.5"
      cy={isActivated ? 43.5 : 42}
      r={isActivated ? 5 : 4.5}
      fill="#FB7185"
      stroke="#BE123C"
      strokeWidth="1.3"
    />
    <circle
      cx="95"
      cy={isActivated ? 53 : 51.5}
      r={isActivated ? 5 : 4.5}
      fill="#FACC15"
      stroke="#A16207"
      strokeWidth="1.3"
    />
    <circle
      cx="85.5"
      cy={isActivated ? 43.5 : 42}
      r={isActivated ? 5 : 4.5}
      fill="#34D399"
      stroke="#047857"
      strokeWidth="1.3"
    />
  </svg>
);

export const PixelPacManSvg: React.FC<{
  className?: string;
  isActivated?: boolean;
}> = ({ className = 'w-28 h-18', isActivated = false }) => (
  <svg
    viewBox="0 0 112 68"
    className={className}
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <motion.g
      animate={isActivated ? { x: [0, 26, 0] } : { x: 0 }}
      transition={{ duration: 0.55, ease: 'easeInOut' }}
    >
      {/* Classic 8-bit Pac-Man pixel body */}
      <rect x="16" y="8" width="24" height="6" fill="#FACC15" />
      <rect x="10" y="14" width="36" height="6" fill="#FACC15" />
      <rect x="6" y="20" width="32" height="6" fill="#FACC15" />
      <rect
        x="6"
        y="26"
        width={isActivated ? 42 : 24}
        height="8"
        fill="#FACC15"
      />
      <rect
        x="6"
        y="34"
        width={isActivated ? 42 : 24}
        height="8"
        fill="#FACC15"
      />
      <rect x="6" y="42" width="32" height="6" fill="#FACC15" />
      <rect x="10" y="48" width="36" height="6" fill="#FACC15" />
      <rect x="16" y="54" width="24" height="6" fill="#FACC15" />
      {/* Pixel eye & highlight */}
      <rect x="24" y="14" width="6" height="6" fill="#0F172A" />
      <rect x="14" y="16" width="5" height="4" fill="#FEF08A" />
    </motion.g>

    {/* 8-Bit Glowing Power Pellets & Cherry Dot */}
    {!isActivated ? (
      <g>
        <rect x="58" y="30" width="8" height="8" fill="#FDBA74" />
        <rect x="76" y="30" width="8" height="8" fill="#38BDF8" />
        <rect x="94" y="28" width="12" height="12" fill="#FB7185" />
        <rect x="97" y="31" width="4" height="4" fill="#FFE4E6" />
      </g>
    ) : (
      <g>
        {/* Chomped pixel burst */}
        <rect x="88" y="16" width="6" height="6" fill="#FACC15" />
        <rect x="98" y="26" width="8" height="8" fill="#34D399" />
        <rect x="86" y="44" width="6" height="6" fill="#38BDF8" />
      </g>
    )}
  </svg>
);

export const PixelGhostSvg: React.FC<{
  variant?: GhostVariant;
  className?: string;
  isScared?: boolean;
}> = ({ variant = 'cyan', className = 'w-16 h-16', isScared = false }) => {
  const palette = isScared
    ? { body: '#2563EB', shade: '#1D4ED8' }
    : GHOST_COLORS[variant];

  return (
    <svg
      viewBox="0 0 64 68"
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Top dome */}
      <rect x="18" y="6" width="28" height="6" fill={palette.body} />
      <rect x="12" y="12" width="40" height="6" fill={palette.body} />
      <rect x="8" y="18" width="48" height="28" fill={palette.body} />
      {/* Subtle right pixel rim */}
      <rect x="52" y="20" width="4" height="26" fill={palette.shade} />
      {/* Skirt tentacles */}
      <rect x="8" y="46" width="10" height="8" fill={palette.body} />
      <rect x="8" y="54" width="6" height="6" fill={palette.body} />
      <rect x="24" y="46" width="16" height="10" fill={palette.body} />
      <rect x="28" y="56" width="8" height="4" fill={palette.body} />
      <rect x="46" y="46" width="10" height="8" fill={palette.body} />
      <rect x="50" y="54" width="6" height="6" fill={palette.body} />

      {isScared ? (
        <g>
          {/* Classic Vulnerable Blue Ghost pixel eyes & wavy zig-zag mouth */}
          <rect x="18" y="23" width="8" height="8" fill="#FEF08A" />
          <rect x="38" y="23" width="8" height="8" fill="#FEF08A" />
          <rect x="12" y="39" width="6" height="4" fill="#FEF08A" />
          <rect x="18" y="35" width="6" height="4" fill="#FEF08A" />
          <rect x="24" y="39" width="6" height="4" fill="#FEF08A" />
          <rect x="30" y="35" width="6" height="4" fill="#FEF08A" />
          <rect x="36" y="39" width="6" height="4" fill="#FEF08A" />
          <rect x="42" y="35" width="6" height="4" fill="#FEF08A" />
          <rect x="48" y="39" width="4" height="4" fill="#FEF08A" />
        </g>
      ) : (
        <g>
          {/* Arcade White Eyes */}
          <rect x="15" y="21" width="12" height="14" fill="#FFFFFF" />
          <rect x="37" y="21" width="12" height="14" fill="#FFFFFF" />
          {/* Dark Pupils */}
          <rect x="21" y="25" width="6" height="7" fill="#0F172A" />
          <rect x="43" y="25" width="6" height="7" fill="#0F172A" />
        </g>
      )}
    </svg>
  );
};

export const PixelRainbowSvg: React.FC<{
  className?: string;
  isActivated?: boolean;
}> = ({ className = 'w-40 h-24', isActivated = false }) => (
  <svg
    viewBox="0 0 160 96"
    className={className}
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    {/* Stepped 8-bit Rainbow Bands (swap vibrant order on click) */}
    <path
      d="M28 68V44h10V32h12V22h60v10h12v12h10v24h-12V46h-10V36H50v10H40v22H28z"
      fill={isActivated ? '#FACC15' : '#FB7185'}
    />
    <path
      d="M36 68V46h10V36h68v10h10v22h-10V48h-10V40H56v8H46v20H36z"
      fill={isActivated ? '#34D399' : '#FB923C'}
    />
    <path
      d="M44 68V48h10V40h52v8h10v20h-10V52H96v-6H64v6H54v16H44z"
      fill={isActivated ? '#38BDF8' : '#FACC15'}
    />
    <path
      d="M52 68V52h10V46h36v6h10v16H98V56H62v12H52z"
      fill={isActivated ? '#A78BFA' : '#34D399'}
    />
    <path
      d="M60 68V56h40v12H92v-6H68v6H60z"
      fill={isActivated ? '#FB7185' : '#38BDF8'}
    />
    <path
      d="M68 68v-6h24v6H68z"
      fill={isActivated ? '#FB923C' : '#A78BFA'}
    />

    {/* Pixel Sparkle Stars above Rainbow when clicked */}
    {isActivated && (
      <g>
        <rect x="22" y="14" width="6" height="6" fill="#FACC15" />
        <rect x="77" y="6" width="8" height="8" fill="#FB7185" />
        <rect x="132" y="14" width="6" height="6" fill="#38BDF8" />
      </g>
    )}

    {/* Left Chunky Pixel Cloud */}
    <rect x="14" y="56" width="38" height="20" fill="#FFFFFF" />
    <rect x="20" y="48" width="24" height="8" fill="#FFFFFF" />
    <rect x="10" y="62" width="44" height="10" fill="#FFFFFF" />
    <rect x="14" y="72" width="38" height="4" fill="#CBD5E1" />

    {/* Right Chunky Pixel Cloud */}
    <rect x="106" y="56" width="38" height="20" fill="#FFFFFF" />
    <rect x="114" y="48" width="24" height="8" fill="#FFFFFF" />
    <rect x="102" y="62" width="46" height="10" fill="#FFFFFF" />
    <rect x="106" y="72" width="38" height="4" fill="#CBD5E1" />
  </svg>
);

export const RetroCartridgeSvg: React.FC<{
  className?: string;
  isActivated?: boolean;
}> = ({ className = 'w-20 h-22', isActivated = false }) => (
  <svg viewBox="0 0 80 88" className={className} aria-hidden="true">
    {/* Outer retro shell */}
    <path
      d="M14 10h42l12 10v56a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z"
      fill={isActivated ? '#F59E0B' : '#A78BFA'}
      stroke="#312E81"
      strokeWidth="2.6"
    />
    {/* Top grip notches */}
    <rect
      x="16"
      y="16"
      width="24"
      height="3.5"
      rx="1.5"
      fill={isActivated ? '#B45309' : '#7C3AED'}
    />
    <rect
      x="16"
      y="22"
      width="24"
      height="3.5"
      rx="1.5"
      fill={isActivated ? '#B45309' : '#7C3AED'}
    />
    <rect
      x="16"
      y="28"
      width="24"
      height="3.5"
      rx="1.5"
      fill={isActivated ? '#B45309' : '#7C3AED'}
    />
    {/* Colorful Arcade Sticker Label */}
    <rect
      x="17"
      y="36"
      width="44"
      height="31"
      rx="4"
      fill={isActivated ? '#ECFDF5' : '#FEF3C7'}
      stroke="#312E81"
      strokeWidth="2"
    />
    <rect
      x="21"
      y="41"
      width="36"
      height="8"
      rx="2"
      fill={isActivated ? '#10B981' : '#FB7185'}
    />
    <rect x="21" y="52" width="22" height="4" rx="1.5" fill="#38BDF8" />
    <circle
      cx="51"
      cy="57"
      r="4.5"
      fill={isActivated ? '#F43F5E' : '#FACC15'}
    />
    {/* Gold contact pins strip */}
    <rect x="21" y="76" width="36" height="5" rx="1.5" fill="#FACC15" />
  </svg>
);

export const PixelHeartCoinSvg: React.FC<{
  className?: string;
  isActivated?: boolean;
}> = ({ className = 'w-22 h-16', isActivated = false }) => (
  <svg
    viewBox="0 0 88 64"
    className={className}
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    {/* 8-bit Ruby/Golden Heart */}
    <rect
      x="10"
      y="12"
      width="12"
      height="6"
      fill={isActivated ? '#F59E0B' : '#F43F5E'}
    />
    <rect
      x="30"
      y="12"
      width="12"
      height="6"
      fill={isActivated ? '#F59E0B' : '#F43F5E'}
    />
    <rect
      x="5"
      y="18"
      width="20"
      height="6"
      fill={isActivated ? '#FACC15' : '#F43F5E'}
    />
    <rect
      x="27"
      y="18"
      width="20"
      height="6"
      fill={isActivated ? '#FACC15' : '#F43F5E'}
    />
    <rect
      x="5"
      y="24"
      width="42"
      height="10"
      fill={isActivated ? '#FACC15' : '#F43F5E'}
    />
    <rect
      x="11"
      y="34"
      width="30"
      height="8"
      fill={isActivated ? '#F59E0B' : '#F43F5E'}
    />
    <rect
      x="17"
      y="42"
      width="18"
      height="8"
      fill={isActivated ? '#D97706' : '#F43F5E'}
    />
    <rect
      x="23"
      y="50"
      width="6"
      height="6"
      fill={isActivated ? '#B45309' : '#F43F5E'}
    />
    {/* Heart Shine */}
    <rect x="11" y="20" width="5" height="5" fill="#FFFFFF" />

    {/* Floating Gold Arcade Coin */}
    <rect
      x="60"
      y="14"
      width="18"
      height="28"
      rx="4"
      fill={isActivated ? '#34D399' : '#FACC15'}
    />
    <rect
      x="56"
      y="18"
      width="26"
      height="20"
      rx="4"
      fill={isActivated ? '#34D399' : '#FACC15'}
    />
    <rect
      x="66"
      y="21"
      width="6"
      height="14"
      fill={isActivated ? '#065F46' : '#B45309'}
    />
  </svg>
);

export const VintageDiceSvg: React.FC<{
  className?: string;
  dicePair?: [DiceFaceValue, DiceFaceValue];
}> = ({ className = 'w-24 h-20', dicePair = [5, 4] }) => {
  const [firstFace, secondFace] = dicePair;
  const firstPips = DICE_PIP_COORDS[firstFace] || DICE_PIP_COORDS[5];
  const secondPips = DICE_PIP_COORDS[secondFace] || DICE_PIP_COORDS[4];

  return (
    <svg viewBox="0 0 96 80" className={className} aria-hidden="true">
      {/* Back Sky-Blue Board-Game Die */}
      <g transform="translate(8 6) rotate(-12 24 24)">
        <rect
          x="4"
          y="4"
          width="40"
          height="40"
          rx="9"
          fill="#38BDF8"
          stroke="#0F172A"
          strokeWidth="2.5"
        />
        {firstPips.map(([cx, cy], idx) => (
          <circle key={`d1-${idx}`} cx={cx} cy={cy} r="3.3" fill="#FFFFFF" />
        ))}
      </g>

      {/* Front Coral-Amber Board-Game Die */}
      <g transform="translate(42 24) rotate(14 24 24)">
        <rect
          x="4"
          y="4"
          width="40"
          height="40"
          rx="9"
          fill="#FB7185"
          stroke="#0F172A"
          strokeWidth="2.5"
        />
        {secondPips.map(([cx, cy], idx) => (
          <circle key={`d2-${idx}`} cx={cx} cy={cy} r="3.4" fill="#FEF3C7" />
        ))}
      </g>
    </svg>
  );
};

export const PlayingCardsSvg: React.FC<{
  className?: string;
  suit?: CardSuitKind;
  isActivated?: boolean;
}> = ({ className = 'w-24 h-22', suit = 'heart', isActivated = false }) => (
  <svg viewBox="0 0 96 88" className={className} aria-hidden="true">
    {/* Left tilted mint card */}
    <g transform={`rotate(${isActivated ? -24 : -16} 36 52)`}>
      <rect
        x="16"
        y="16"
        width="38"
        height="54"
        rx="6"
        fill="#ECFDF5"
        stroke="#065F46"
        strokeWidth="2.4"
      />
      <path d="M35 34l6 8-6 8-6-8 6-8z" fill="#10B981" />
    </g>

    {/* Right tilted golden-cream card with dynamic suit */}
    <g transform={`rotate(${isActivated ? 22 : 14} 58 50)`}>
      <rect
        x="40"
        y="16"
        width="38"
        height="54"
        rx="6"
        fill={isActivated ? '#FFFBEB' : '#FFFFFF'}
        stroke="#1E293B"
        strokeWidth="2.4"
      />
      {suit === 'heart' && (
        <path
          d="M59 35c3-5 10-3 10 3 0 6-10 12-10 12s-10-6-10-12c0-6 7-8 10-3z"
          fill="#F43F5E"
        />
      )}
      {suit === 'diamond' && (
        <path d="M59 31l8 11-8 11-8-11 8-11z" fill="#F59E0B" />
      )}
      {suit === 'spade' && (
        <path
          d="M59 31c0 0-9 8-9 13a5 5 0 0 0 7 4l-2 5h8l-2-5a5 5 0 0 0 7-4c0-5-9-13-9-13z"
          fill="#0F172A"
        />
      )}
      {suit === 'crown' && (
        <path
          d="M49 48l2-12 5 5 3-7 3 7 5-5 2 12H49z"
          fill="#D97706"
        />
      )}
      <circle cx="48" cy="24" r="2.2" fill="#F59E0B" />
    </g>
  </svg>
);
