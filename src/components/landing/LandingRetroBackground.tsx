import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  MotionValue,
  TargetAndTransition,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  CardSuitKind,
  DiceFaceValue,
  PixelGhostSvg,
  PixelHeartCoinSvg,
  PixelPacManSvg,
  PixelRainbowSvg,
  PlayingCardsSvg,
  RetroCartridgeSvg,
  RetroJoypadSvg,
  VintageDiceSvg,
} from './LandingRetroSvgSprites';

type SpriteKind =
  | 'joypad'
  | 'pacman'
  | 'ghost-red'
  | 'ghost-cyan'
  | 'ghost-pink'
  | 'ghost-orange'
  | 'rainbow'
  | 'cartridge'
  | 'heart-coin'
  | 'dice'
  | 'cards';

interface FloatingSpriteConfig {
  id: string;
  kind: SpriteKind;
  label: string;
  topPct: number;
  leftPct?: number;
  rightPct?: number;
  depth: number;
  baseRotate: number;
  scrollRotateDelta: number;
  scale: number;
  floatDuration: number;
  opacity: number;
  hideOnMobile?: boolean;
}

const CARD_SUITS: CardSuitKind[] = ['heart', 'spade', 'diamond', 'crown'];

const PIXEL_SPARKS: Array<{ dx: number; dy: number; color: string }> = [
  { dx: -34, dy: -28, color: '#FACC15' },
  { dx: 36, dy: -26, color: '#FB7185' },
  { dx: -40, dy: 14, color: '#38BDF8' },
  { dx: 40, dy: 16, color: '#34D399' },
  { dx: 0, dy: -42, color: '#A78BFA' },
  { dx: 0, dy: 34, color: '#FB923C' },
];

const FLOATING_SPRITES: FloatingSpriteConfig[] = [
  // Hero Band (0% - 20%)
  {
    id: 'hero-rainbow-left',
    kind: 'rainbow',
    label: 'สายรุ้ง 8-bit',
    topPct: 3,
    leftPct: 1.8,
    depth: 0.7,
    baseRotate: -8,
    scrollRotateDelta: 12,
    scale: 1.05,
    floatDuration: 6.4,
    opacity: 0.92,
  },
  {
    id: 'hero-joypad-right',
    kind: 'joypad',
    label: 'จอยเกมวินเทจ',
    topPct: 5,
    rightPct: 2.2,
    depth: 1.05,
    baseRotate: 14,
    scrollRotateDelta: -18,
    scale: 1.08,
    floatDuration: 5.8,
    opacity: 0.94,
  },
  {
    id: 'hero-pacman-mid',
    kind: 'pacman',
    label: 'แพ็กแมน 8-bit',
    topPct: 14,
    leftPct: 3.5,
    depth: 0.9,
    baseRotate: -4,
    scrollRotateDelta: 10,
    scale: 0.95,
    floatDuration: 5.2,
    opacity: 0.9,
    hideOnMobile: true,
  },
  {
    id: 'hero-dice-right',
    kind: 'dice',
    label: 'ลูกเต๋าบอร์ดเกม',
    topPct: 17,
    rightPct: 3.5,
    depth: 0.65,
    baseRotate: -12,
    scrollRotateDelta: 20,
    scale: 0.96,
    floatDuration: 6.8,
    opacity: 0.9,
  },

  // How It Works Band (22% - 40%)
  {
    id: 'how-ghost-cyan-left',
    kind: 'ghost-cyan',
    label: 'ผีอาร์เคดสีฟ้า',
    topPct: 24,
    leftPct: 2.2,
    depth: 0.95,
    baseRotate: -10,
    scrollRotateDelta: 14,
    scale: 1.04,
    floatDuration: 5.4,
    opacity: 0.92,
  },
  {
    id: 'how-cards-right',
    kind: 'cards',
    label: 'ไพ่ปาร์ตี้เกม',
    topPct: 29,
    rightPct: 1.8,
    depth: 0.8,
    baseRotate: 11,
    scrollRotateDelta: -15,
    scale: 1.05,
    floatDuration: 6.1,
    opacity: 0.92,
  },
  {
    id: 'how-cartridge-left',
    kind: 'cartridge',
    label: 'ตลับเกมเรโทร',
    topPct: 36,
    leftPct: 3,
    depth: 0.6,
    baseRotate: 9,
    scrollRotateDelta: -12,
    scale: 0.95,
    floatDuration: 7.0,
    opacity: 0.88,
    hideOnMobile: true,
  },

  // 12 Games Gallery Band (42% - 62%)
  {
    id: 'games-rainbow-right',
    kind: 'rainbow',
    label: 'สายรุ้งพิกเซล',
    topPct: 43,
    rightPct: 2,
    depth: 0.75,
    baseRotate: 9,
    scrollRotateDelta: -12,
    scale: 1.1,
    floatDuration: 6.6,
    opacity: 0.92,
  },
  {
    id: 'games-ghost-pink-left',
    kind: 'ghost-pink',
    label: 'ผีอาร์เคดสีชมพู',
    topPct: 49,
    leftPct: 2,
    depth: 1.08,
    baseRotate: -7,
    scrollRotateDelta: 16,
    scale: 1.05,
    floatDuration: 5.1,
    opacity: 0.92,
  },
  {
    id: 'games-heart-right',
    kind: 'heart-coin',
    label: 'หัวใจ 1-UP และเหรียญทอง',
    topPct: 57,
    rightPct: 3,
    depth: 0.85,
    baseRotate: -9,
    scrollRotateDelta: 14,
    scale: 1.02,
    floatDuration: 5.9,
    opacity: 0.92,
    hideOnMobile: true,
  },

  // Pricing & SVG Matrix Band (64% - 83%)
  {
    id: 'pricing-joypad-left',
    kind: 'joypad',
    label: 'จอยเกมอาร์เคด',
    topPct: 65,
    leftPct: 2,
    depth: 0.95,
    baseRotate: -15,
    scrollRotateDelta: 18,
    scale: 1.05,
    floatDuration: 6.0,
    opacity: 0.9,
  },
  {
    id: 'pricing-ghost-red-right',
    kind: 'ghost-red',
    label: 'ผีอาร์เคดสีแดง',
    topPct: 71,
    rightPct: 2,
    depth: 1.05,
    baseRotate: 12,
    scrollRotateDelta: -16,
    scale: 1.04,
    floatDuration: 5.3,
    opacity: 0.92,
  },
  {
    id: 'pricing-dice-left',
    kind: 'dice',
    label: 'ลูกเต๋าเสี่ยงทาย',
    topPct: 79,
    leftPct: 2.5,
    depth: 0.65,
    baseRotate: 14,
    scrollRotateDelta: -18,
    scale: 0.98,
    floatDuration: 6.5,
    opacity: 0.9,
    hideOnMobile: true,
  },

  // FAQ & Footer Band (85% - 96%)
  {
    id: 'faq-pacman-right',
    kind: 'pacman',
    label: 'แพ็กแมนงับจุด',
    topPct: 86,
    rightPct: 2.5,
    depth: 0.95,
    baseRotate: 6,
    scrollRotateDelta: -14,
    scale: 1.04,
    floatDuration: 5.5,
    opacity: 0.92,
  },
  {
    id: 'faq-cards-left',
    kind: 'cards',
    label: 'ไพ่บอร์ดเกม',
    topPct: 91,
    leftPct: 2.2,
    depth: 0.8,
    baseRotate: -11,
    scrollRotateDelta: 12,
    scale: 0.98,
    floatDuration: 6.3,
    opacity: 0.9,
  },
  {
    id: 'faq-ghost-orange-right',
    kind: 'ghost-orange',
    label: 'ผีอาร์เคดสีส้ม',
    topPct: 95,
    rightPct: 5,
    depth: 0.55,
    baseRotate: 8,
    scrollRotateDelta: -10,
    scale: 0.92,
    floatDuration: 6.9,
    opacity: 0.88,
    hideOnMobile: true,
  },
];

function randomDiceFace(exclude?: DiceFaceValue): DiceFaceValue {
  const pool: DiceFaceValue[] = [1, 2, 3, 4, 5, 6];
  const filtered = exclude ? pool.filter((f) => f !== exclude) : pool;
  return filtered[Math.floor(Math.random() * filtered.length)] || 6;
}

function getClickBurstMotion(kind: SpriteKind): TargetAndTransition {
  switch (kind) {
    case 'dice':
      return {
        rotate: [0, 180, 360],
        scale: [1, 1.32, 1.12],
        y: [0, -18, 0],
      };
    case 'pacman':
      return {
        x: [0, 18, -6, 0],
        scale: [1, 1.24, 1.1],
      };
    case 'ghost-red':
    case 'ghost-cyan':
    case 'ghost-pink':
    case 'ghost-orange':
      return {
        x: [0, -10, 10, -8, 8, 0],
        y: [0, -10, 0],
        scale: [1, 1.22, 1.1],
      };
    case 'joypad':
      return {
        rotate: [0, -14, 14, -8, 6, 0],
        scale: [1, 1.28, 1.12],
      };
    case 'rainbow':
      return {
        scale: [1, 1.25, 0.96, 1.14, 1.08],
        y: [0, -14, 0],
      };
    case 'cartridge':
      return {
        y: [0, -20, 10, -3, 0],
        scale: [1, 1.18, 0.95, 1.1],
      };
    case 'heart-coin':
      return {
        scale: [1, 1.35, 0.94, 1.25, 1.1],
        rotateY: [0, 180, 360],
      };
    case 'cards':
      return {
        rotate: [0, -12, 16, 0],
        scale: [1, 1.26, 1.1],
        y: [0, -12, 0],
      };
  }
}

interface ParallaxSpriteItemProps {
  sprite: FloatingSpriteConfig;
  scrollYProgress: MotionValue<number>;
  prefersReducedMotion: boolean;
}

const ParallaxSpriteItem: React.FC<ParallaxSpriteItemProps> = ({
  sprite,
  scrollYProgress,
  prefersReducedMotion,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isActivated, setIsActivated] = useState(false);
  const [burstCount, setBurstCount] = useState(0);
  const [scoreLabel, setScoreLabel] = useState<string>('+100');
  const [dicePair, setDicePair] = useState<[DiceFaceValue, DiceFaceValue]>([
    5, 4,
  ]);
  const [cardSuitIdx, setCardSuitIdx] = useState(0);
  const timerRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Scroll-only vertical parallax (no global mouse shift!)
  const scrollTravel = Math.round(sprite.depth * 135);
  const scrollY = useTransform(
    scrollYProgress,
    [0, 1],
    [-scrollTravel, scrollTravel]
  );
  const scrollRotate = useTransform(
    scrollYProgress,
    [0, 1],
    [sprite.baseRotate, sprite.baseRotate + sprite.scrollRotateDelta]
  );

  // Isolated local hover motion values (only moves THIS sprite when hovered)
  const localPointerX = useMotionValue(0);
  const localPointerY = useMotionValue(0);
  const smoothLocalX = useSpring(localPointerX, {
    stiffness: 260,
    damping: 20,
  });
  const smoothLocalY = useSpring(localPointerY, {
    stiffness: 260,
    damping: 20,
  });

  const hoverOffsetX = useTransform(smoothLocalX, [-1, 1], [-12, 12]);
  const hoverOffsetY = useTransform(smoothLocalY, [-1, 1], [-10, 10]);
  const hoverTiltY = useTransform(smoothLocalX, [-1, 1], [-18, 18]);
  const hoverTiltX = useTransform(smoothLocalY, [-1, 1], [16, -16]);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    localPointerX.set(Math.max(-1, Math.min(1, nx)));
    localPointerY.set(Math.max(-1, Math.min(1, ny)));
  };

  const handlePointerEnter = () => {
    setIsHovered(true);
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    localPointerX.set(0);
    localPointerY.set(0);
  };

  const handleClickSprite = () => {
    let nextLabel = '+100!';

    if (sprite.kind === 'dice') {
      const d1 = randomDiceFace(dicePair[0]);
      const d2 = randomDiceFace(dicePair[1]);
      setDicePair([d1, d2]);
      const sum = d1 + d2;
      nextLabel = sum >= 10 ? `CRIT ${sum}!` : `ROLLED ${sum}!`;
    } else if (sprite.kind === 'pacman') {
      nextLabel = 'WAKA +200!';
    } else if (sprite.kind.startsWith('ghost-')) {
      nextLabel = 'SCARED +400!';
    } else if (sprite.kind === 'joypad') {
      nextLabel = 'COMBO x99!';
    } else if (sprite.kind === 'rainbow') {
      nextLabel = 'RAINBOW +500!';
    } else if (sprite.kind === 'cartridge') {
      nextLabel = 'READY 1P!';
    } else if (sprite.kind === 'heart-coin') {
      nextLabel = '1-UP EXTRA!';
    } else if (sprite.kind === 'cards') {
      const nextIdx = (cardSuitIdx + 1) % CARD_SUITS.length;
      setCardSuitIdx(nextIdx);
      nextLabel = 'TRUMP ACE!';
    }

    setScoreLabel(nextLabel);
    setBurstCount((c) => c + 1);
    setIsActivated(true);

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setIsActivated(false);
    }, 1050);
  };

  const renderGraphic = () => {
    switch (sprite.kind) {
      case 'joypad':
        return (
          <RetroJoypadSvg
            className="w-24 sm:w-32 h-auto drop-shadow-sm"
            isActivated={isActivated}
          />
        );
      case 'pacman':
        return (
          <PixelPacManSvg
            className="w-24 sm:w-30 h-auto drop-shadow-sm"
            isActivated={isActivated}
          />
        );
      case 'ghost-red':
        return (
          <PixelGhostSvg
            variant="red"
            className="w-13 sm:w-16 h-auto drop-shadow-sm"
            isScared={isActivated}
          />
        );
      case 'ghost-cyan':
        return (
          <PixelGhostSvg
            variant="cyan"
            className="w-13 sm:w-16 h-auto drop-shadow-sm"
            isScared={isActivated}
          />
        );
      case 'ghost-pink':
        return (
          <PixelGhostSvg
            variant="pink"
            className="w-13 sm:w-16 h-auto drop-shadow-sm"
            isScared={isActivated}
          />
        );
      case 'ghost-orange':
        return (
          <PixelGhostSvg
            variant="orange"
            className="w-12 sm:w-15 h-auto drop-shadow-sm"
            isScared={isActivated}
          />
        );
      case 'rainbow':
        return (
          <PixelRainbowSvg
            className="w-32 sm:w-44 h-auto drop-shadow-sm"
            isActivated={isActivated}
          />
        );
      case 'cartridge':
        return (
          <RetroCartridgeSvg
            className="w-16 sm:w-20 h-auto drop-shadow-sm"
            isActivated={isActivated}
          />
        );
      case 'heart-coin':
        return (
          <PixelHeartCoinSvg
            className="w-20 sm:w-24 h-auto drop-shadow-sm"
            isActivated={isActivated}
          />
        );
      case 'dice':
        return (
          <VintageDiceSvg
            className="w-20 sm:w-24 h-auto drop-shadow-sm"
            dicePair={dicePair}
          />
        );
      case 'cards':
        return (
          <PlayingCardsSvg
            className="w-20 sm:w-24 h-auto drop-shadow-sm"
            suit={CARD_SUITS[cardSuitIdx]}
            isActivated={isActivated}
          />
        );
    }
  };

  const positionStyle: React.CSSProperties = {
    top: `${sprite.topPct}%`,
    ...(sprite.leftPct !== undefined ? { left: `${sprite.leftPct}%` } : {}),
    ...(sprite.rightPct !== undefined ? { right: `${sprite.rightPct}%` } : {}),
    opacity: isHovered || isActivated ? 1 : sprite.opacity,
  };

  return (
    <div
      style={positionStyle}
      className={`absolute pointer-events-auto ${
        sprite.hideOnMobile ? 'hidden md:block' : 'block'
      }`}
    >
      {/* Scroll Parallax Carrier */}
      <motion.div
        style={
          prefersReducedMotion
            ? { rotate: sprite.baseRotate, scale: sprite.scale }
            : {
                y: scrollY,
                rotate: scrollRotate,
                scale: sprite.scale,
              }
        }
        className="will-change-transform"
      >
        {/* Isolated Hover & Click Gimmick Button */}
        <motion.button
          type="button"
          aria-label={`คลิกเล่นเอฟเฟกต์ ${sprite.label}`}
          onPointerEnter={handlePointerEnter}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onClick={handleClickSprite}
          style={
            prefersReducedMotion
              ? undefined
              : {
                  x: hoverOffsetX,
                  y: hoverOffsetY,
                  rotateX: hoverTiltX,
                  rotateY: hoverTiltY,
                  transformPerspective: 800,
                }
          }
          animate={
            prefersReducedMotion
              ? undefined
              : {
                  scale: isHovered ? 1.14 : 1,
                }
          }
          transition={{ type: 'spring', stiffness: 360, damping: 22 }}
          className="relative block p-2 rounded-2xl cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 select-none"
        >
          {/* Ambient Idle Bobbing + Click Burst Choreography */}
          <motion.div
            key={`burst-body-${burstCount}`}
            animate={
              prefersReducedMotion
                ? undefined
                : isActivated
                ? getClickBurstMotion(sprite.kind)
                : {
                    y: [-6, 6, -6],
                    rotate: [-2, 2, -2],
                  }
            }
            transition={
              prefersReducedMotion
                ? undefined
                : isActivated
                ? { duration: 0.52, ease: 'easeOut' }
                : {
                    duration: sprite.floatDuration,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }
            }
          >
            {renderGraphic()}
          </motion.div>

          {/* 8-Bit Score Popup & Pixel Particle Burst on Click */}
          <AnimatePresence>
            {burstCount > 0 && isActivated && (
              <motion.div
                key={`popup-${burstCount}`}
                initial={{ opacity: 0, y: 4, scale: 0.6 }}
                animate={{ opacity: 1, y: -32, scale: 1 }}
                exit={{ opacity: 0, y: -46, scale: 0.85 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="pointer-events-none absolute left-1/2 -top-2 -translate-x-1/2 z-20"
              >
                <span className="inline-block px-2 py-0.5 rounded-md bg-slate-900 text-amber-300 font-mono text-[11px] font-extrabold tracking-wider whitespace-nowrap border border-amber-400/80 shadow-sm">
                  {scoreLabel}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {burstCount > 0 && isActivated && !prefersReducedMotion && (
              <div
                key={`sparks-${burstCount}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                {PIXEL_SPARKS.map((spark, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                    animate={{
                      x: spark.dx,
                      y: spark.dy,
                      scale: 0.2,
                      opacity: 0,
                      rotate: 90,
                    }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                    style={{ backgroundColor: spark.color }}
                    className="absolute w-2.5 h-2.5"
                  />
                ))}
              </div>
            )}
          </AnimatePresence>
        </motion.button>
      </motion.div>
    </div>
  );
};

export const LandingRetroBackground: React.FC = () => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { scrollYProgress } = useScroll();

  // Gentle scroll-linked aura shift (no global mouse shift)
  const nebulaShiftY = useTransform(scrollYProgress, [0, 1], ['0%', '-10%']);

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {/* Fixed Full-Viewport Colorful Vintage Arcade Color Aura */}
      <div
        aria-hidden="true"
        className="fixed inset-0 overflow-hidden pointer-events-none"
      >
        <motion.div
          style={prefersReducedMotion ? undefined : { y: nebulaShiftY }}
          className="absolute -inset-[12%] will-change-transform"
        >
          {/* Sunny Buttercream-Coral Top-Left Arcade Glow */}
          <div
            className="absolute top-[2%] left-[4%] w-[46vw] h-[46vw] max-w-[620px] max-h-[620px] rounded-full blur-3xl opacity-55"
            style={{
              background:
                'radial-gradient(circle, rgba(251,113,133,0.42) 0%, rgba(251,191,36,0.34) 48%, rgba(253,251,247,0) 76%)',
            }}
          />
          {/* Retro Cyan-Mint Top-Right Arcade Glow */}
          <div
            className="absolute top-[8%] right-[2%] w-[48vw] h-[48vw] max-w-[650px] max-h-[650px] rounded-full blur-3xl opacity-55"
            style={{
              background:
                'radial-gradient(circle, rgba(56,189,248,0.40) 0%, rgba(52,211,153,0.30) 50%, rgba(253,251,247,0) 78%)',
            }}
          />
          {/* Vintage Lavender-Pink Mid Orbit Glow */}
          <div
            className="absolute top-[42%] left-[18%] w-[54vw] h-[42vw] max-w-[740px] max-h-[540px] rounded-full blur-3xl opacity-45"
            style={{
              background:
                'radial-gradient(circle, rgba(167,139,250,0.35) 0%, rgba(244,114,182,0.26) 52%, rgba(253,251,247,0) 78%)',
            }}
          />
          {/* Warm Amber-Rainbow Lower Orbit Glow */}
          <div
            className="absolute bottom-[4%] right-[12%] w-[52vw] h-[46vw] max-w-[680px] max-h-[620px] rounded-full blur-3xl opacity-50"
            style={{
              background:
                'radial-gradient(circle, rgba(250,204,21,0.38) 0%, rgba(251,146,60,0.28) 48%, rgba(253,251,247,0) 76%)',
            }}
          />
          {/* Subtle Arcade Dot Grid Texture */}
          <div
            className="absolute inset-0 opacity-[0.22]"
            style={{
              backgroundImage:
                'radial-gradient(rgba(180, 83, 9, 0.24) 1px, transparent 1px)',
              backgroundSize: '26px 26px',
            }}
          />
        </motion.div>
      </div>

      {/* Scroll-Spanning Isolated Interactive Retro & Board-Game SVG Sprites */}
      {FLOATING_SPRITES.map((sprite) => (
        <ParallaxSpriteItem
          key={sprite.id}
          sprite={sprite}
          scrollYProgress={scrollYProgress}
          prefersReducedMotion={prefersReducedMotion}
        />
      ))}
    </div>
  );
};
