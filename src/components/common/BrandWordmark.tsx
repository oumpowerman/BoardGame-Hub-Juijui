import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  BRAND_NAME,
  splitBrandWordmarkParts,
} from '../../utils/brandWordmark';

export type BrandWordmarkTone = 'light' | 'dark';

interface BrandWordmarkProps {
  animated?: boolean;
  isHovered?: boolean;
  interactivePhysics?: boolean;
  tone?: BrandWordmarkTone;
  className?: string;
}

const WAVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const BrandWordmark: React.FC<BrandWordmarkProps> = ({
  animated = false,
  isHovered = false,
  interactivePhysics = false,
  tone = 'light',
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldAnimate = animated && !interactivePhysics && !prefersReducedMotion;

  const { primaryClusters, accentClusters } = useMemo(
    () => splitBrandWordmarkParts(),
    []
  );

  const primaryColorClass =
    tone === 'dark' ? 'text-white' : 'text-[#1C1917]';
  const accentColorClass =
    tone === 'dark' ? 'text-amber-400' : 'text-amber-700';

  const renderStaticWordmark = () => (
    <span
      className={`font-display font-extrabold inline-flex items-baseline whitespace-nowrap ${className}`}
    >
      <span className={primaryColorClass}>{primaryClusters.join('')}</span>
      <span aria-hidden="true" className="inline-block w-[0.26em] shrink-0" />
      <span className={accentColorClass}>{accentClusters.join('')}</span>
    </span>
  );

  if (interactivePhysics) {
    return (
      <span
        aria-label={BRAND_NAME}
        className={`font-display font-extrabold inline-flex items-baseline whitespace-nowrap select-none ${className}`}
      >
        <span aria-hidden="true" className="inline-flex items-baseline">
          {primaryClusters.map((cluster, idx) => (
            <span
              key={`p-${idx}-${cluster}`}
              data-brand-glyph="true"
              className={`inline-block origin-bottom will-change-transform ${primaryColorClass}`}
            >
              {cluster}
            </span>
          ))}
        </span>
        <span aria-hidden="true" className="inline-block w-[0.26em] shrink-0" />
        <span aria-hidden="true" className="inline-flex items-baseline">
          {accentClusters.map((cluster, idx) => (
            <span
              key={`a-${idx}-${cluster}`}
              data-brand-glyph="true"
              className={`inline-block origin-bottom will-change-transform ${accentColorClass}`}
            >
              {cluster}
            </span>
          ))}
        </span>
      </span>
    );
  }

  if (!shouldAnimate) {
    return renderStaticWordmark();
  }

  const idleCycleSec = 2.8;
  const hoverCycleSec = 1.4;
  const cycleSec = isHovered ? hoverCycleSec : idleCycleSec;
  const staggerSec = isHovered ? 0.052 : 0.072;

  const renderAnimatedCluster = (
    cluster: string,
    globalIndex: number,
    colorClass: string
  ) => (
    <motion.span
      key={`${globalIndex}-${cluster}`}
      initial={false}
      animate={
        isHovered
          ? {
              y: [0, -6.5, 0.9, -1.2, 0, 0],
              scale: [1, 1.09, 0.97, 1.02, 1, 1],
            }
          : {
              y: [0, -3.2, 0.4, 0, 0],
              scale: [1, 1.02, 1, 1, 1],
            }
      }
      transition={{
        duration: cycleSec,
        times: isHovered ? [0, 0.14, 0.27, 0.37, 0.48, 1] : [0, 0.14, 0.26, 0.36, 1],
        repeat: Infinity,
        delay: globalIndex * staggerSec,
        ease: WAVE_EASE,
      }}
      className={`inline-block will-change-transform origin-bottom ${colorClass}`}
    >
      {cluster}
    </motion.span>
  );

  return (
    <span
      aria-label={BRAND_NAME}
      className={`font-display font-extrabold inline-flex items-baseline whitespace-nowrap select-none ${className}`}
    >
      <span aria-hidden="true" className="inline-flex items-baseline">
        {primaryClusters.map((cluster, idx) =>
          renderAnimatedCluster(cluster, idx, primaryColorClass)
        )}
      </span>
      <span aria-hidden="true" className="inline-block w-[0.26em] shrink-0" />
      <span aria-hidden="true" className="inline-flex items-baseline">
        {accentClusters.map((cluster, idx) =>
          renderAnimatedCluster(
            cluster,
            primaryClusters.length + idx,
            accentColorClass
          )
        )}
      </span>
    </span>
  );
};
