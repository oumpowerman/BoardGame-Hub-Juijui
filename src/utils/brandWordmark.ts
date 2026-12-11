export const BRAND_NAME = 'Boardgame ฮับ';
export const BRAND_PRIMARY_WORD = 'Boardgame';
export const BRAND_ACCENT_WORD = 'ฮับ';
export const BRAND_SITE_TITLE =
  'Boardgame ฮับ — เว็บบอร์ดเกม & Master Server ออนไลน์';

const COMBINING_MARK_RE =
  /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0300-\u036F\u200D]/;

export interface BrandWordmarkParts {
  primaryClusters: string[];
  accentClusters: string[];
}

/**
 * Splits a brand string into visual grapheme clusters so Thai above/below
 * vowels and tone marks (e.g. U+0E31 Mai Han Akat in "ฮับ") stay attached
 * to their base consonant during per-letter bounce animations.
 */
export function splitBrandGraphemes(text: string): string[] {
  if (!text) return [];

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('th', { granularity: 'grapheme' });
    const segments: string[] = [];
    for (const item of segmenter.segment(text)) {
      if (item.segment) {
        segments.push(item.segment);
      }
    }
    if (segments.length > 0) {
      return segments;
    }
  }

  const clusters: string[] = [];
  for (const ch of Array.from(text)) {
    if (COMBINING_MARK_RE.test(ch) && clusters.length > 0) {
      clusters[clusters.length - 1] += ch;
    } else {
      clusters.push(ch);
    }
  }
  return clusters;
}

export function splitBrandWordmarkParts(): BrandWordmarkParts {
  return {
    primaryClusters: splitBrandGraphemes(BRAND_PRIMARY_WORD),
    accentClusters: splitBrandGraphemes(BRAND_ACCENT_WORD),
  };
}
