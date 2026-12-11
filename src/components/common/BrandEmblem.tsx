import React, { useState } from 'react';
import { Dices } from 'lucide-react';
import { resolveAppIconUrl } from '../../types/appBranding';
import { useAppBranding } from '../../utils/appBrandingRuntime';

interface BrandEmblemProps {
  className?: string;
  iconClassName?: string;
  variant?: '64' | '192';
  dataBrandGlyph?: boolean;
}

export const BrandEmblem: React.FC<BrandEmblemProps> = ({
  className = 'w-8 h-8 rounded-xl',
  iconClassName = 'w-4 h-4',
  variant = '64',
  dataBrandGlyph = false,
}) => {
  const branding = useAppBranding();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const customUrl = branding.hasCustomIcon
    ? resolveAppIconUrl(variant, branding)
    : null;
  const showCustomImage = Boolean(customUrl && failedSrc !== customUrl);

  return (
    <span
      data-brand-glyph={dataBrandGlyph ? 'true' : undefined}
      className={`${className} overflow-hidden flex items-center justify-center shrink-0 ${
        showCustomImage
          ? 'bg-transparent shadow-[0_4px_16px_rgba(245,158,11,0.18)]'
          : 'bg-[#1C1917] text-[#E8CFA0] shadow-sm'
      }`}
    >
      {showCustomImage && customUrl ? (
        <img
          src={customUrl}
          alt="Boardgame ฮับ"
          decoding="async"
          onError={() => setFailedSrc(customUrl)}
          className="w-full h-full object-cover block"
        />
      ) : (
        <Dices className={iconClassName} />
      )}
    </span>
  );
};
