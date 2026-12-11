import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRAND_ACCENT_WORD,
  BRAND_NAME,
  BRAND_PRIMARY_WORD,
  splitBrandGraphemes,
  splitBrandWordmarkParts,
} from './brandWordmark';

test('splitBrandGraphemes keeps Thai combining marks attached to their consonant', () => {
  const accentClusters = splitBrandGraphemes(BRAND_ACCENT_WORD);
  assert.deepEqual(accentClusters, ['ฮั', 'บ']);
  assert.equal(accentClusters[0].includes('\u0E31'), true);
});

test('splitBrandWordmarkParts returns exact tokens for Boardgame ฮับ', () => {
  const parts = splitBrandWordmarkParts();
  assert.deepEqual(parts.primaryClusters, [
    'B',
    'o',
    'a',
    'r',
    'd',
    'g',
    'a',
    'm',
    'e',
  ]);
  assert.deepEqual(parts.accentClusters, ['ฮั', 'บ']);
  assert.equal(
    `${parts.primaryClusters.join('')} ${parts.accentClusters.join('')}`,
    BRAND_NAME
  );
  assert.equal(BRAND_PRIMARY_WORD, 'Boardgame');
  assert.equal(BRAND_ACCENT_WORD, 'ฮับ');
});
