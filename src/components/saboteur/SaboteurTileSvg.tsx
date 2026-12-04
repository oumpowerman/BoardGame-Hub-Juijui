import React from 'react';
import {
  Flame,
  Hammer,
  KeyRound,
  Lock,
  Map as MapIcon,
  Mountain,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Wrench,
  Hand,
  ArrowLeftRight,
} from 'lucide-react';
import {
  SabActionCardDef,
  SabDirection,
  getSabCardDef,
} from '../../data/saboteurCards';
import { getOrientedPathGeometry } from '../../utils/saboteurEngine';

interface SaboteurTileSvgProps {
  cardId: string;
  rotated?: boolean;
  isStart?: boolean;
  isGoal?: boolean;
  revealed?: boolean;
  privateGoalHint?: 'gold' | 'stone';
  className?: string;
}

const PORT_COORDS: Record<SabDirection, { x: number; y: number }> = {
  N: { x: 50, y: 0 },
  E: { x: 100, y: 50 },
  S: { x: 50, y: 100 },
  W: { x: 0, y: 50 },
};

const DEAD_STUB_COORDS: Record<SabDirection, { x: number; y: number }> = {
  N: { x: 50, y: 26 },
  E: { x: 74, y: 50 },
  S: { x: 50, y: 74 },
  W: { x: 26, y: 50 },
};

export const SaboteurTileSvg: React.FC<SaboteurTileSvgProps> = ({
  cardId,
  rotated = false,
  isStart = false,
  isGoal = false,
  revealed = true,
  privateGoalHint,
  className = 'w-full h-full',
}) => {
  // Unrevealed Goal Card back
  if (isGoal && !revealed) {
    return (
      <svg
        viewBox="0 0 100 100"
        className={className}
        aria-label="การ์ดเป้าหมายที่ยังไม่เปิด"
      >
        <defs>
          <linearGradient id="goalBackBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3b2618" />
            <stop offset="100%" stopColor="#1e130c" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="98"
          height="98"
          rx="10"
          fill="url(#goalBackBg)"
          stroke="#d97706"
          strokeWidth="2.5"
        />
        <rect
          x="9"
          y="9"
          width="82"
          height="82"
          rx="6"
          fill="none"
          stroke="#92400e"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <circle cx="50" cy="48" r="22" fill="#451a03" stroke="#f59e0b" strokeWidth="2" />
        <text
          x="50"
          y="56"
          textAnchor="middle"
          fontSize="26"
          fontWeight="800"
          fill="#fbbf24"
        >
          ?
        </text>
        <text
          x="50"
          y="84"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill="#fcd34d"
          letterSpacing="1"
        >
          GOAL
        </text>
        {privateGoalHint && (
          <g>
            <rect
              x="16"
              y="10"
              width="68"
              height="18"
              rx="9"
              fill={privateGoalHint === 'gold' ? '#f59e0b' : '#475569'}
            />
            <text
              x="50"
              y="22.5"
              textAnchor="middle"
              fontSize="10"
              fontWeight="800"
              fill={privateGoalHint === 'gold' ? '#1c1917' : '#f8fafc'}
            >
              {privateGoalHint === 'gold' ? '★ ทองคำ!' : '● หินเปล่า'}
            </text>
          </g>
        )}
      </svg>
    );
  }

  const geo = getOrientedPathGeometry(cardId, rotated);
  if (!geo) {
    return (
      <div className={`${className} bg-stone-800 rounded-lg border border-stone-700`} />
    );
  }

  const { def, openDirs, links } = geo;
  const isGoldTile = cardId === 'goal_gold';
  const isStoneTile = cardId === 'goal_stone_a' || cardId === 'goal_stone_b';
  const isBridge = Boolean(def.isBridge);
  const isDoubleCurve = Boolean(def.isDoubleCurve);
  const isDeadEnd = Boolean(def.isDeadEnd);

  const tunnelColor = '#d6b98c';
  const tunnelBorder = '#785634';

  const renderTunnelStroke = (
    d: string,
    key: string,
    extraShadow: boolean = false
  ) => (
    <g key={key}>
      {extraShadow && (
        <path
          d={d}
          fill="none"
          stroke="#0c0a09"
          strokeWidth="36"
          strokeLinecap="butt"
          opacity="0.72"
        />
      )}
      <path
        d={d}
        fill="none"
        stroke={tunnelBorder}
        strokeWidth="30"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={d}
        fill="none"
        stroke={tunnelColor}
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Subtle rail sleepers along tunnel */}
      <path
        d={d}
        fill="none"
        stroke="#926a41"
        strokeWidth="12"
        strokeDasharray="3 8"
        strokeLinecap="butt"
        opacity="0.45"
      />
    </g>
  );

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      aria-label={def.nameTh}
    >
      {/* Cavern Rock Base */}
      <rect
        x="0.5"
        y="0.5"
        width="99"
        height="99"
        rx="8"
        fill="#27201c"
        stroke={
          isGoldTile
            ? '#f59e0b'
            : isStart
            ? '#eab308'
            : def.doorTeam === 'blue'
            ? '#3b82f6'
            : def.doorTeam === 'green'
            ? '#10b981'
            : '#443931'
        }
        strokeWidth={isGoldTile || isStart || def.doorTeam ? '2.5' : '1.5'}
      />

      {/* Subtle rock texture dots */}
      <circle cx="15" cy="15" r="4" fill="#1c1613" opacity="0.7" />
      <circle cx="85" cy="18" r="5" fill="#1c1613" opacity="0.6" />
      <circle cx="18" cy="84" r="5" fill="#1c1613" opacity="0.6" />
      <circle cx="83" cy="82" r="4" fill="#1c1613" opacity="0.7" />

      {/* Tunnel Geometry */}
      {isBridge ? (
        <>
          {/* Underpass: East-West */}
          {renderTunnelStroke('M 0 50 L 100 50', 'bridge-ew', false)}
          {/* Overpass: North-South with depth shadow */}
          {renderTunnelStroke('M 50 0 L 50 100', 'bridge-ns', true)}
          {/* Wooden bridge planks on overpass */}
          <rect
            x="38"
            y="26"
            width="24"
            height="48"
            rx="3"
            fill="#9a6835"
            stroke="#5c3a18"
            strokeWidth="2"
          />
          <line x1="39" y1="36" x2="61" y2="36" stroke="#5c3a18" strokeWidth="1.5" />
          <line x1="39" y1="46" x2="61" y2="46" stroke="#5c3a18" strokeWidth="1.5" />
          <line x1="39" y1="56" x2="61" y2="56" stroke="#5c3a18" strokeWidth="1.5" />
          <line x1="39" y1="66" x2="61" y2="66" stroke="#5c3a18" strokeWidth="1.5" />
        </>
      ) : isDoubleCurve ? (
        <>
          {links.map(([a, b], idx) => {
            const pa = PORT_COORDS[a];
            const pb = PORT_COORDS[b];
            // Curve tightly toward the corner between a & b so the two curves don't touch
            const cx = pa.x === 50 ? pb.x : pa.x;
            const cy = pa.y === 50 ? pb.y : pa.y;
            const ctrlX = (cx + 50) / 2;
            const ctrlY = (cy + 50) / 2;
            return renderTunnelStroke(
              `M ${pa.x} ${pa.y} Q ${ctrlX} ${ctrlY} ${pb.x} ${pb.y}`,
              `dbl-${idx}`
            );
          })}
          {/* Thin divider rock ridge in the middle */}
          <circle cx="50" cy="50" r="8" fill="#27201c" stroke="#57483d" strokeWidth="1.5" />
        </>
      ) : isDeadEnd ? (
        <>
          {Array.from(openDirs).map((dir) => {
            const p = PORT_COORDS[dir];
            const stub = DEAD_STUB_COORDS[dir];
            return renderTunnelStroke(
              `M ${p.x} ${p.y} L ${stub.x} ${stub.y}`,
              `dead-${dir}`
            );
          })}
          {/* Blocked rock barrier in center */}
          <polygon
            points="50,31 67,41 64,63 45,69 32,54 36,36"
            fill="#57534e"
            stroke="#1c1917"
            strokeWidth="2.5"
          />
          <line x1="41" y1="42" x2="58" y2="58" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
          <line x1="58" y1="42" x2="41" y2="58" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          {/* Standard Connected Tunnels */}
          {Array.from(openDirs).map((dir) => {
            const p = PORT_COORDS[dir];
            return renderTunnelStroke(`M ${p.x} ${p.y} L 50 50`, `open-${dir}`);
          })}
          <circle cx="50" cy="50" r="11" fill={tunnelColor} />
        </>
      )}

      {/* Team Door Badge (Blue or Green) */}
      {def.doorTeam && (
        <g>
          <rect
            x="33"
            y="29"
            width="34"
            height="42"
            rx="14"
            fill={def.doorTeam === 'blue' ? '#1d4ed8' : '#047857'}
            stroke={def.doorTeam === 'blue' ? '#93c5fd' : '#6ee7b7'}
            strokeWidth="2.5"
          />
          <rect
            x="40"
            y="38"
            width="20"
            height="24"
            rx="4"
            fill={def.doorTeam === 'blue' ? '#1e3a8a' : '#064e3b'}
          />
          <circle
            cx="50"
            cy="50"
            r="4.5"
            fill={def.doorTeam === 'blue' ? '#bfdbfe' : '#a7f3d0'}
          />
        </g>
      )}

      {/* Ladder Icon (Start or Ladder Tile) */}
      {(def.hasLadder || isStart) && (
        <g>
          <rect
            x="36"
            y="31"
            width="28"
            height="38"
            rx="5"
            fill="#451a03"
            stroke="#fbbf24"
            strokeWidth="2"
          />
          <line x1="43" y1="35" x2="43" y2="65" stroke="#fde68a" strokeWidth="3" />
          <line x1="57" y1="35" x2="57" y2="65" stroke="#fde68a" strokeWidth="3" />
          <line x1="43" y1="42" x2="57" y2="42" stroke="#f59e0b" strokeWidth="2.5" />
          <line x1="43" y1="50" x2="57" y2="50" stroke="#f59e0b" strokeWidth="2.5" />
          <line x1="43" y1="58" x2="57" y2="58" stroke="#f59e0b" strokeWidth="2.5" />
        </g>
      )}

      {/* Crystal Icon (Geologist scoring tile) */}
      {def.hasCrystal && (
        <g>
          <polygon
            points="78,12 87,22 82,36 74,36 69,22"
            fill="#22d3ee"
            stroke="#cffafe"
            strokeWidth="1.8"
          />
          <polygon
            points="78,14 83,22 78,34 73,22"
            fill="#67e8f9"
            opacity="0.8"
          />
        </g>
      )}

      {/* Revealed Gold Treasure */}
      {isGoldTile && (
        <g>
          <circle cx="50" cy="50" r="24" fill="#451a03" stroke="#fbbf24" strokeWidth="2.5" />
          <polygon points="36,58 43,41 55,44 52,61" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.5" />
          <polygon points="50,60 56,42 66,48 62,62" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
          <circle cx="48" cy="36" r="3" fill="#fef08a" />
          <circle cx="62" cy="38" r="2.5" fill="#fef08a" />
        </g>
      )}

      {/* Revealed Stone/Coal Goal */}
      {isStoneTile && (
        <g>
          <circle cx="50" cy="50" r="20" fill="#1c1917" stroke="#78716c" strokeWidth="2" />
          <polygon
            points="40,56 45,40 58,42 62,55 50,61"
            fill="#57534e"
            stroke="#a8a29e"
            strokeWidth="1.5"
          />
        </g>
      )}
    </svg>
  );
};

interface SaboteurActionCardVisualProps {
  cardId: string;
  compact?: boolean;
}

export const SaboteurActionCardVisual: React.FC<
  SaboteurActionCardVisualProps
> = ({ cardId, compact = false }) => {
  const def = getSabCardDef(cardId);
  if (!def || def.kind !== 'action') return null;

  const styleMap: Record<
    SabActionCardDef['actionType'],
    { bg: string; border: string; icon: React.ReactNode; tag: string }
  > = {
    break_tool: {
      bg: 'from-rose-950 to-red-900/90',
      border: 'border-rose-500/70',
      icon: <ShieldAlert className={compact ? 'w-5 h-5 text-rose-300' : 'w-7 h-7 text-rose-300'} />,
      tag: 'พังอุปกรณ์',
    },
    fix_tool: {
      bg: 'from-emerald-950 to-teal-900/90',
      border: 'border-emerald-500/70',
      icon: <Wrench className={compact ? 'w-5 h-5 text-emerald-300' : 'w-7 h-7 text-emerald-300'} />,
      tag: 'ซ่อมอุปกรณ์',
    },
    map: {
      bg: 'from-amber-950 to-yellow-900/80',
      border: 'border-amber-400/70',
      icon: <MapIcon className={compact ? 'w-5 h-5 text-amber-300' : 'w-7 h-7 text-amber-300'} />,
      tag: 'ส่องเป้าหมาย',
    },
    rockfall: {
      bg: 'from-stone-900 to-orange-950/90',
      border: 'border-orange-500/70',
      icon: <Mountain className={compact ? 'w-5 h-5 text-orange-300' : 'w-7 h-7 text-orange-300'} />,
      tag: 'ถล่มอุโมงค์',
    },
    jail: {
      bg: 'from-slate-900 to-rose-950',
      border: 'border-rose-400/70',
      icon: <Lock className={compact ? 'w-5 h-5 text-rose-300' : 'w-7 h-7 text-rose-300'} />,
      tag: 'ขังกรง',
    },
    free_jail: {
      bg: 'from-sky-950 to-cyan-900/90',
      border: 'border-cyan-400/70',
      icon: <KeyRound className={compact ? 'w-5 h-5 text-cyan-300' : 'w-7 h-7 text-cyan-300'} />,
      tag: 'ปลดกรง',
    },
    inspect: {
      bg: 'from-indigo-950 to-violet-900/90',
      border: 'border-indigo-400/70',
      icon: <Search className={compact ? 'w-5 h-5 text-indigo-300' : 'w-7 h-7 text-indigo-300'} />,
      tag: 'ส่องบทบาท',
    },
    swap_hats: {
      bg: 'from-fuchsia-950 to-purple-900/90',
      border: 'border-fuchsia-400/70',
      icon: <RefreshCw className={compact ? 'w-5 h-5 text-fuchsia-300' : 'w-7 h-7 text-fuchsia-300'} />,
      tag: 'สลับบทบาท',
    },
    swap_hands: {
      bg: 'from-violet-950 to-blue-900/90',
      border: 'border-violet-400/70',
      icon: <ArrowLeftRight className={compact ? 'w-5 h-5 text-violet-300' : 'w-7 h-7 text-violet-300'} />,
      tag: 'สลับไพ่มือ',
    },
    theft: {
      bg: 'from-amber-950 to-orange-900/90',
      border: 'border-amber-500/80',
      icon: <ShoppingBag className={compact ? 'w-5 h-5 text-amber-300' : 'w-7 h-7 text-amber-300'} />,
      tag: 'ขโมยทอง',
    },
    hands_off: {
      bg: 'from-cyan-950 to-slate-900',
      border: 'border-cyan-500/70',
      icon: <Hand className={compact ? 'w-5 h-5 text-cyan-300' : 'w-7 h-7 text-cyan-300'} />,
      tag: 'กันขโมย',
    },
  };

  const meta = styleMap[def.actionType];

  const renderToolSubIcon = (tool: 'pickaxe' | 'lantern' | 'cart') => {
    if (tool === 'pickaxe') return <Hammer key={tool} className="w-3.5 h-3.5" />;
    if (tool === 'lantern') return <Flame key={tool} className="w-3.5 h-3.5" />;
    return <Sparkles key={tool} className="w-3.5 h-3.5" />;
  };

  return (
    <div
      className={`w-full h-full rounded-lg bg-gradient-to-b ${meta.bg} border ${meta.border} p-1.5 flex flex-col items-center justify-between text-center select-none`}
    >
      <span className="text-[9px] font-bold tracking-wide text-stone-200/90 uppercase truncate w-full">
        {meta.tag}
      </span>
      <div className="flex flex-col items-center gap-1 my-auto">
        {meta.icon}
        {def.tools && def.tools.length > 0 && (
          <div className="flex items-center gap-1 text-stone-100/90">
            {def.tools.map((t) => renderToolSubIcon(t))}
          </div>
        )}
      </div>
      <span className="text-[10px] font-bold text-white leading-tight line-clamp-2 w-full">
        {def.nameTh}
      </span>
    </div>
  );
};
