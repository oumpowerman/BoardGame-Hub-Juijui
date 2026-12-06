import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  AYUTTHAYA_MERCHANT_COLORS,
  AYUTTHAYA_RESOURCES,
  AYUTTHAYA_TRADE_PORTS,
  AyutthayaEdge,
  AyutthayaGameState,
  AyutthayaHexTile,
  AyutthayaVertex,
  FLOODPLAIN_META,
  getNumberPipCount,
} from '../../data/ayutthayaData';
import { HEX_RADIUS } from '../../utils/ayutthayaMapTopology';

export type AyutthayaBoardInteractionMode =
  | 'none'
  | 'place_village'
  | 'place_canal'
  | 'upgrade_citadel'
  | 'move_monsoon';

interface AyutthayaHexMapSvgProps {
  gameState: AyutthayaGameState;
  interactionMode: AyutthayaBoardInteractionMode;
  validVertexIds: number[];
  validEdgeIds: number[];
  onSelectVertex?: (vertexId: number) => void;
  onSelectEdge?: (edgeId: number) => void;
  onSelectHex?: (hexId: number) => void;
  compact?: boolean;
  fullscreenBoard?: boolean;
}

interface GoldParticleBurst {
  id: string;
  x: number;
  y: number;
}

const PARTICLE_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

function getHexPolygonPoints(cx: number, cy: number, radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angleRad = ((60 * i - 30) * Math.PI) / 180;
    const x = (cx + radius * Math.cos(angleRad)).toFixed(2);
    const y = (cy + radius * Math.sin(angleRad)).toFixed(2);
    pts.push(`${x},${y}`);
  }
  return pts.join(' ');
}

export const AyutthayaHexMapSvg: React.FC<AyutthayaHexMapSvgProps> = ({
  gameState,
  interactionMode,
  validVertexIds,
  validEdgeIds,
  onSelectVertex,
  onSelectEdge,
  onSelectHex,
  compact = false,
  fullscreenBoard = false,
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [particleBursts, setParticleBursts] = useState<GoldParticleBurst[]>([]);

  const prevBuiltSignatureRef = useRef<Map<string, string>>(new Map());

  // Detect newly constructed canals, villages, or citadels to spawn 8-way Gold-Leaf Particle Bursts
  useEffect(() => {
    const prevMap = prevBuiltSignatureRef.current;
    const nextMap = new Map<string, string>();
    const newBursts: GoldParticleBurst[] = [];

    for (const v of gameState.vertices) {
      if (v.ownerId && v.building) {
        const key = `v_${v.id}`;
        const sig = `${v.ownerId}_${v.building}`;
        nextMap.set(key, sig);
        if (prevMap.size > 0 && prevMap.get(key) !== sig) {
          newBursts.push({
            id: `${key}_${sig}_${Date.now()}`,
            x: v.x,
            y: v.y,
          });
        }
      }
    }

    for (const e of gameState.edges) {
      if (e.ownerId) {
        const key = `e_${e.id}`;
        const sig = e.ownerId;
        nextMap.set(key, sig);
        if (prevMap.size > 0 && prevMap.get(key) !== sig) {
          newBursts.push({
            id: `${key}_${sig}_${Date.now()}`,
            x: e.mx,
            y: e.my,
          });
        }
      }
    }

    prevBuiltSignatureRef.current = nextMap;

    if (newBursts.length > 0) {
      setParticleBursts((curr) => [...curr, ...newBursts]);
      const timer = window.setTimeout(() => {
        setParticleBursts((curr) =>
          curr.filter((b) => !newBursts.some((nb) => nb.id === b.id))
        );
      }, 1250);
      return () => window.clearTimeout(timer);
    }
  }, [gameState.vertices, gameState.edges]);

  const validVertexSet = useMemo(() => new Set<number>(validVertexIds), [validVertexIds]);
  const validEdgeSet = useMemo(() => new Set<number>(validEdgeIds), [validEdgeIds]);

  const portBadgeItems = useMemo(() => {
    const map = new Map<string, AyutthayaVertex[]>();
    for (const v of gameState.vertices) {
      if (!v.portId) continue;
      map.set(v.portId, [...(map.get(v.portId) ?? []), v]);
    }
    return Array.from(map.entries()).flatMap(([portId, verts]) => {
      const cfg = AYUTTHAYA_TRADE_PORTS.find((p) => p.id === portId);
      if (!cfg || verts.length === 0) return [];
      const avgX = verts.reduce((acc, v) => acc + v.x, 0) / verts.length;
      const avgY = verts.reduce((acc, v) => acc + v.y, 0) / verts.length;
      const dist = Math.hypot(avgX, avgY) || 1;
      const bx = Number((avgX + (avgX / dist) * 42).toFixed(1));
      const by = Number((avgY + (avgY / dist) * 42).toFixed(1));
      return [{ portId, labelShort: cfg.labelShort, emoji: cfg.emoji, ratio: cfg.ratio, bx, by, verts }];
    });
  }, [gameState.vertices]);

  const getPlayerColor = (ownerId: string | null) => {
    if (!ownerId) return AYUTTHAYA_MERCHANT_COLORS[0];
    const idx = gameState.merchants[ownerId]?.colorIndex ?? 0;
    return AYUTTHAYA_MERCHANT_COLORS[idx % AYUTTHAYA_MERCHANT_COLORS.length] ?? AYUTTHAYA_MERCHANT_COLORS[0];
  };

  const baseHalfSize = 315;
  const viewHalf = Math.round(baseHalfSize / zoom);
  const viewBox = `${-viewHalf} ${-viewHalf} ${viewHalf * 2} ${viewHalf * 2}`;

  const lastRolledSum = gameState.lastDice
    ? gameState.lastDice[0] + gameState.lastDice[1]
    : null;

  const activeMonsoonHex = useMemo(
    () => gameState.hexes.find((h) => h.hasMonsoon) ?? null,
    [gameState.hexes]
  );

  return (
    <div
      className={
        fullscreenBoard
          ? 'relative flex h-full w-full flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#071120] via-[#0F2342] to-[#071120]'
          : 'relative w-full overflow-hidden rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-b from-[#0E1E38] via-[#13294B] to-[#0B172A] shadow-2xl'
      }
    >
      {/* Top-left Map Title & Active Placement Guidance Banner */}
      <div
        className={`pointer-events-none absolute left-3 z-10 flex flex-wrap items-center gap-1.5 ${
          fullscreenBoard ? 'bottom-14' : 'top-2.5'
        }`}
      >
        {!fullscreenBoard && (
          <span className="rounded-lg border border-[#D4AF37]/40 bg-[#0B172A]/85 px-2.5 py-1 text-[11px] font-bold text-[#F5EFE0] shadow">
            🗺️ เกาะเมืองอโยธยา · ลุ่มน้ำเจ้าพระยา
          </span>
        )}
        {interactionMode !== 'none' && (
          <motion.span
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="rounded-xl border border-amber-300 bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow-xl"
          >
            {interactionMode === 'place_village' &&
              '👆 แตะจุดตัดสีทองเพื่อสร้างเรือนแพ/หมู่บ้าน'}
            {interactionMode === 'place_canal' &&
              '👆 แตะเส้นขอบสีทองเพื่อขุดคลอง/ทางเกวียน'}
            {interactionMode === 'upgrade_citadel' &&
              '👆 แตะเรือนแพของคุณเพื่ออัปเกรดเป็นเมืองท่า'}
            {interactionMode === 'move_monsoon' &&
              '👆 แตะช่องหกเหลี่ยมเพื่อย้ายพายุน้ำหลาก'}
          </motion.span>
        )}
      </div>

      {/* Zoom Controls */}
      {!compact && (
        <div
          className={`absolute right-3 z-10 flex items-center gap-1 rounded-xl border border-[#D4AF37]/35 bg-[#0B172A]/85 p-1 backdrop-blur-md ${
            fullscreenBoard ? 'bottom-14' : 'top-2.5'
          }`}
        >
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))
            }
            className="cursor-pointer rounded-lg p-1.5 text-amber-200 hover:bg-amber-500/20"
            title="ซูมเข้า"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))
            }
            className="cursor-pointer rounded-lg p-1.5 text-amber-200 hover:bg-amber-500/20"
            title="ซูมออก"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="cursor-pointer rounded-lg p-1.5 text-amber-200 hover:bg-amber-500/20"
            title="รีเซ็ตมุมมอง"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Interactive SVG Canvas */}
      <svg
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        className={`w-full select-none ${
          fullscreenBoard
            ? 'h-full flex-1'
            : compact
            ? 'h-[340px] sm:h-[400px]'
            : 'h-[400px] sm:h-[520px]'
        }`}
      >
        <defs>
          <radialGradient id="chaoPhrayaWater" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#1B365D" stopOpacity="0.95" />
            <stop offset="70%" stopColor="#102340" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#091526" stopOpacity="1" />
          </radialGradient>
          <filter id="goldGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow
              dx="0"
              dy="0"
              stdDeviation="3"
              floodColor="#FDE047"
              floodOpacity="0.95"
            />
          </filter>
        </defs>

        {/* Chao Phraya River Background Circle */}
        <circle
          cx={0}
          cy={0}
          r={305}
          fill="url(#chaoPhrayaWater)"
          stroke="#D4AF37"
          strokeWidth={1.6}
          strokeDasharray="6 6"
          opacity={0.88}
        />

        {/* 1. Foreign Trade Ports (ท่าเรือสำเภา 9 แห่ง) */}
        {portBadgeItems.map((item) => (
          <g key={item.portId}>
            {item.verts.map((v) => (
              <line
                key={`${item.portId}_dock_${v.id}`}
                x1={item.bx}
                y1={item.by}
                x2={v.x}
                y2={v.y}
                stroke="#D4AF37"
                strokeWidth={2}
                strokeDasharray="3 3"
                opacity={0.75}
              />
            ))}
            <rect
              x={item.bx - 30}
              y={item.by - 13}
              width={60}
              height={26}
              rx={7}
              fill="#0B172A"
              stroke={item.ratio === 2 ? '#F59E0B' : '#93C5FD'}
              strokeWidth={1.5}
            />
            <text
              x={item.bx}
              y={item.by - 1}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={9.5}
              fontWeight="bold"
              fill="#F5EFE0"
            >
              {item.emoji} {item.labelShort}
            </text>
          </g>
        ))}

        {/* 2. 19 Hex Tiles (แผ่นหกเหลี่ยมลุ่มน้ำเจ้าพระยา) */}
        {gameState.hexes.map((hex: AyutthayaHexTile) => {
          const meta =
            hex.terrain === 'floodplain'
              ? FLOODPLAIN_META
              : AYUTTHAYA_RESOURCES[hex.terrain];
          const isRolledMatch =
            lastRolledSum !== null &&
            hex.numberToken === lastRolledSum &&
            !hex.hasMonsoon;
          const isSelectableMonsoon =
            interactionMode === 'move_monsoon' && !hex.hasMonsoon;
          const isRedHotNumber =
            hex.numberToken === 6 || hex.numberToken === 8;
          const pipCount = getNumberPipCount(hex.numberToken);

          return (
            <g
              key={`hex_${hex.id}`}
              onClick={() => {
                if (isSelectableMonsoon && onSelectHex) {
                  onSelectHex(hex.id);
                }
              }}
              className={isSelectableMonsoon ? 'cursor-pointer' : undefined}
            >
              <polygon
                points={getHexPolygonPoints(hex.cx, hex.cy, HEX_RADIUS - 1.5)}
                fill={meta.hexFillColor}
                stroke={
                  isSelectableMonsoon
                    ? '#FDE047'
                    : isRolledMatch
                    ? '#FEF08A'
                    : '#D4AF37'
                }
                strokeWidth={
                  isSelectableMonsoon || isRolledMatch ? 3.5 : 1.6
                }
                opacity={0.93}
              />

              {/* Subtle Inner Thai Gold Frame */}
              <polygon
                points={getHexPolygonPoints(hex.cx, hex.cy, HEX_RADIUS - 6)}
                fill="none"
                stroke="#F5EFE0"
                strokeWidth={0.6}
                opacity={0.32}
              />

              {/* Golden Harvest Shockwave Ripple Rings on Matching Rolled Hexes */}
              {isRolledMatch && (
                <g pointerEvents="none">
                  <motion.circle
                    key={`ripple1_${gameState.turnNumber}_${hex.id}`}
                    cx={hex.cx}
                    cy={hex.cy}
                    initial={{ r: 14, opacity: 0.95 }}
                    animate={{ r: 44, opacity: 0 }}
                    transition={{
                      duration: 1.5,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth={2.8}
                  />
                  <motion.circle
                    key={`ripple2_${gameState.turnNumber}_${hex.id}`}
                    cx={hex.cx}
                    cy={hex.cy}
                    initial={{ r: 14, opacity: 0.85 }}
                    animate={{ r: 44, opacity: 0 }}
                    transition={{
                      duration: 1.5,
                      delay: 0.55,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                    fill="none"
                    stroke="#D4AF37"
                    strokeWidth={2}
                  />
                </g>
              )}

              {/* Terrain Emoji & Label */}
              <text
                x={hex.cx}
                y={hex.cy - 22}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={16}
              >
                {meta.emoji}
              </text>
              <text
                x={hex.cx}
                y={hex.cy + 27}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={8.5}
                fontWeight="bold"
                fill="#F5EFE0"
                opacity={0.94}
              >
                {meta.nameTh}
              </text>

              {/* Number Token Badge (เบี้ยตัวเลขกระดาษข่อย) */}
              {hex.numberToken !== null && (
                <g>
                  <circle
                    cx={hex.cx}
                    cy={hex.cy + 2}
                    r={15.5}
                    fill="#F5EFE0"
                    stroke={isRedHotNumber ? '#A63A2B' : '#D4AF37'}
                    strokeWidth={2}
                  />
                  <text
                    x={hex.cx}
                    y={hex.cy}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={13}
                    fontWeight="900"
                    fill={isRedHotNumber ? '#A63A2B' : '#1B365D'}
                  >
                    {hex.numberToken}
                  </text>
                  <text
                    x={hex.cx}
                    y={hex.cy + 10}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={7.5}
                    fontWeight="bold"
                    fill={isRedHotNumber ? '#A63A2B' : '#1B365D'}
                  >
                    {'•'.repeat(pipCount)}
                  </text>
                </g>
              )}

              {/* Floating Harvest Resource Yield Tag when this Hex matches the dice roll */}
              {isRolledMatch && hex.terrain !== 'floodplain' && (
                <motion.g
                  key={`yield_${gameState.turnNumber}_${hex.id}`}
                  initial={{ opacity: 0, y: 6, scale: 0.6 }}
                  animate={{ opacity: 1, y: -4, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 18 }}
                  pointerEvents="none"
                >
                  <rect
                    x={hex.cx - 21}
                    y={hex.cy - 37}
                    width={42}
                    height={15}
                    rx={7}
                    fill="#FDE047"
                    stroke="#091526"
                    strokeWidth={1.2}
                  />
                  <text
                    x={hex.cx}
                    y={hex.cy - 29}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={8.5}
                    fontWeight="900"
                    fill="#091526"
                  >
                    +1 {meta.emoji}
                  </text>
                </motion.g>
              )}

              {/* Highlight Ring when Moving Monsoon */}
              {isSelectableMonsoon && (
                <circle
                  cx={hex.cx}
                  cy={hex.cy + 2}
                  r={22}
                  fill="rgba(253, 224, 71, 0.18)"
                  stroke="#FDE047"
                  strokeWidth={2.2}
                  strokeDasharray="4 3"
                />
              )}
            </g>
          );
        })}

        {/* 2.5 Animated Gliding Monsoon Storm Token (พายุน้ำหลากเคลื่อนตัวข้ามแม่น้ำ) */}
        {activeMonsoonHex && (
          <motion.g
            initial={false}
            animate={{
              x: activeMonsoonHex.cx + 18,
              y: activeMonsoonHex.cy - 16,
            }}
            transition={{
              type: 'spring',
              stiffness: 120,
              damping: 16,
            }}
            pointerEvents="none"
          >
            <motion.circle
              cx={0}
              cy={0}
              initial={{ r: 14, opacity: 0.7 }}
              animate={{ r: 22, opacity: 0 }}
              transition={{
                duration: 1.6,
                repeat: Infinity,
                ease: 'easeOut',
              }}
              fill="none"
              stroke="#38BDF8"
              strokeWidth={2}
            />
            <circle
              cx={0}
              cy={0}
              r={13.5}
              fill="#0F172A"
              stroke="#38BDF8"
              strokeWidth={2.2}
            />
            <text
              x={0}
              y={1}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={13.5}
            >
              🌊
            </text>
          </motion.g>
        )}

        {/* 3. Built Canals & Valid Canal Hit Targets (คลอง / ทางเกวียน) */}
        {gameState.edges.map((edge: AyutthayaEdge) => {
          const isBuilt = edge.ownerId !== null;
          const isValidTarget =
            interactionMode === 'place_canal' && validEdgeSet.has(edge.id);

          if (!isBuilt && !isValidTarget) return null;

          const color = getPlayerColor(edge.ownerId);

          if (isBuilt) {
            return (
              <motion.g
                key={`edge_${edge.id}_${edge.ownerId}`}
                initial={{ scale: 0.2, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                style={{
                  transformOrigin: `${edge.mx}px ${edge.my}px`,
                }}
              >
                <line
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  stroke="#091526"
                  strokeWidth={8.5}
                  strokeLinecap="round"
                />
                <line
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  stroke={color.hexFill}
                  strokeWidth={5.5}
                  strokeLinecap="round"
                />
              </motion.g>
            );
          }

          return (
            <g
              key={`edge_target_${edge.id}`}
              onClick={() => onSelectEdge && onSelectEdge(edge.id)}
              className="cursor-pointer"
            >
              <line
                x1={edge.x1}
                y1={edge.y1}
                x2={edge.x2}
                y2={edge.y2}
                stroke="#FDE047"
                strokeWidth={8}
                strokeLinecap="round"
                opacity={0.75}
                filter="url(#goldGlow)"
              />
              <circle
                cx={edge.mx}
                cy={edge.my}
                r={7}
                fill="#FDE047"
                stroke="#0F172A"
                strokeWidth={1.8}
              />
            </g>
          );
        })}

        {/* 4. Built Villages/Citadels & Valid Vertex Hit Targets (เรือนแพ / เมืองท่า) */}
        {gameState.vertices.map((vertex: AyutthayaVertex) => {
          const isBuilt = vertex.building !== null && vertex.ownerId !== null;
          const isValidPlace =
            interactionMode === 'place_village' &&
            validVertexSet.has(vertex.id);
          const isValidUpgrade =
            interactionMode === 'upgrade_citadel' &&
            validVertexSet.has(vertex.id);

          if (!isBuilt && !isValidPlace && !isValidUpgrade) {
            return null;
          }

          const color = getPlayerColor(vertex.ownerId);

          if (isBuilt) {
            const isCitadel = vertex.building === 'citadel';
            return (
              <motion.g
                key={`vertex_${vertex.id}_${vertex.building}_${vertex.ownerId}`}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 16 }}
                style={{
                  transformOrigin: `${vertex.x}px ${vertex.y}px`,
                }}
                onClick={() => {
                  if (isValidUpgrade && onSelectVertex) {
                    onSelectVertex(vertex.id);
                  }
                }}
                className={isValidUpgrade ? 'cursor-pointer' : undefined}
              >
                {isValidUpgrade && (
                  <circle
                    cx={vertex.x}
                    cy={vertex.y}
                    r={16}
                    fill="rgba(253, 224, 71, 0.28)"
                    stroke="#FDE047"
                    strokeWidth={2.5}
                    filter="url(#goldGlow)"
                  />
                )}
                <circle
                  cx={vertex.x}
                  cy={vertex.y}
                  r={isCitadel ? 13 : 10.5}
                  fill={color.hexFill}
                  stroke={isValidUpgrade ? '#FDE047' : '#091526'}
                  strokeWidth={2.4}
                />
                <text
                  x={vertex.x}
                  y={vertex.y + 0.5}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={isCitadel ? 12.5 : 10.5}
                >
                  {isCitadel ? '🏯' : '🏡'}
                </text>
              </motion.g>
            );
          }

          return (
            <g
              key={`vertex_target_${vertex.id}`}
              onClick={() => onSelectVertex && onSelectVertex(vertex.id)}
              className="cursor-pointer"
            >
              <circle
                cx={vertex.x}
                cy={vertex.y}
                r={11.5}
                fill="rgba(253, 224, 71, 0.28)"
                stroke="#FDE047"
                strokeWidth={2}
                filter="url(#goldGlow)"
              />
              <circle
                cx={vertex.x}
                cy={vertex.y}
                r={5.5}
                fill="#FDE047"
                stroke="#0F172A"
                strokeWidth={1.5}
              />
            </g>
          );
        })}

        {/* 5. Gold-Leaf Construction Particle Bursts (ละอองทองคำเปลวเมื่อสร้างสิ่งก่อสร้างใหม่) */}
        <AnimatePresence>
          {particleBursts.map((burst) => (
            <g key={burst.id} pointerEvents="none">
              <motion.circle
                cx={burst.x}
                cy={burst.y}
                initial={{ r: 6, opacity: 0.95 }}
                animate={{ r: 28, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.75, ease: 'easeOut' }}
                fill="none"
                stroke="#FDE047"
                strokeWidth={2.5}
              />
              {PARTICLE_ANGLES.map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const tx = burst.x + Math.cos(rad) * 26;
                const ty = burst.y + Math.sin(rad) * 26;
                return (
                  <motion.circle
                    key={`${burst.id}_${deg}`}
                    initial={{ cx: burst.x, cy: burst.y, r: 3.2, opacity: 1 }}
                    animate={{ cx: tx, cy: ty, r: 0.8, opacity: 0 }}
                    transition={{ duration: 0.85, ease: 'easeOut' }}
                    fill="#FDE047"
                    stroke="#D4AF37"
                    strokeWidth={0.8}
                  />
                );
              })}
            </g>
          ))}
        </AnimatePresence>
      </svg>

      {/* Bottom Legend Strip (Hidden in 100% Fullscreen iPad Board Mode for zero clutter) */}
      {!fullscreenBoard && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D4AF37]/25 bg-[#091324]/90 px-3 py-2 text-[11px] text-[#F5EFE0]/85">
          <div className="flex flex-wrap items-center gap-2.5">
            <span>🌾 ข้าว (4)</span>
            <span>🪵 ไม้สัก (4)</span>
            <span>🧣 ผ้าไหม (4)</span>
            <span>🧱 อิฐมอญ (3)</span>
            <span>🏺 เครื่องเทศ (3)</span>
            <span>🌊 น้ำหลาก (1)</span>
          </div>
          <div className="flex items-center gap-2 font-semibold text-amber-300">
            <span>🏡 เรือนแพ (+1)</span>
            <span>🏯 เมืองท่า (+2)</span>
          </div>
        </div>
      )}
    </div>
  );
};
