import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react';

export const LANDING_EASE = [0.22, 1, 0.36, 1] as const;

export const ScrollProgressBar: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothScaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    restDelta: 0.001,
  });

  if (prefersReducedMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX: smoothScaleX }}
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] origin-left bg-gradient-to-r from-indigo-600 via-emerald-500 to-rose-500"
    />
  );
};

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
  duration?: number;
  amount?: number;
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  className = '',
  delay = 0,
  yOffset = 20,
  duration = 0.58,
  amount = 0.14,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{
        duration,
        delay,
        ease: LANDING_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface CountUpNumberProps {
  to: number;
  from?: number;
  durationMs?: number;
  delayMs?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  useLocale?: boolean;
}

export const CountUpNumber: React.FC<CountUpNumberProps> = ({
  to,
  from = 0,
  durationMs = 820,
  delayMs = 0,
  prefix = '',
  suffix = '',
  className = '',
  useLocale = true,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const isInView = useInView(spanRef, { once: true, amount: 0.2 });
  const [displayValue, setDisplayValue] = useState<number>(
    prefersReducedMotion ? to : from
  );

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayValue(to);
      return;
    }

    if (!isInView) {
      setDisplayValue(from);
      return;
    }

    let frameId = 0;
    let startTimerId = 0;

    const runAnimation = () => {
      const startTime = performance.now();
      const delta = to - from;

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, Math.max(0, elapsed / durationMs));
        // Smooth ease-out cubic settling curve
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(from + delta * eased);
        setDisplayValue(current);

        if (progress < 1) {
          frameId = window.requestAnimationFrame(tick);
        } else {
          setDisplayValue(to);
        }
      };

      frameId = window.requestAnimationFrame(tick);
    };

    if (delayMs > 0) {
      startTimerId = window.setTimeout(runAnimation, delayMs);
    } else {
      runAnimation();
    }

    return () => {
      if (startTimerId) window.clearTimeout(startTimerId);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [isInView, from, to, durationMs, delayMs, prefersReducedMotion]);

  const formatted = useLocale
    ? displayValue.toLocaleString('en-US')
    : String(displayValue);

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

interface AnimatedPriceTextProps {
  label: string;
  durationMs?: number;
  delayMs?: number;
  className?: string;
}

/**
 * Parses live commercial price labels (e.g. "199 ฿ / เดือน", "1,490 ฿ / เดือน")
 * and animates the numeric portion with CountUpNumber while leaving non-numeric
 * labels (e.g. "เริ่มต้น / ฟรี") intact.
 */
export const AnimatedPriceText: React.FC<AnimatedPriceTextProps> = ({
  label,
  durationMs = 880,
  delayMs = 0,
  className = '',
}) => {
  const parsed = useMemo(() => {
    const match = label.match(/^(.*?)(\d[\d,]*)(.*)$/);
    if (!match) return null;
    const numeric = Number(match[2].replace(/,/g, ''));
    if (!Number.isFinite(numeric)) return null;
    return {
      prefix: match[1],
      value: numeric,
      suffix: match[3],
      hasComma: match[2].includes(','),
    };
  }, [label]);

  if (!parsed) {
    return <span className={className}>{label}</span>;
  }

  return (
    <CountUpNumber
      to={parsed.value}
      from={0}
      durationMs={durationMs}
      delayMs={delayMs}
      prefix={parsed.prefix}
      suffix={parsed.suffix}
      useLocale={parsed.hasComma || parsed.value >= 1000}
      className={className}
    />
  );
};
