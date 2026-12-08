import type {
  InsiderWordCategoryId,
  InsiderWordCategory,
  InsiderWordItem,
} from './types.ts';
import { INSIDER_FOOD_WORDS } from './foodWords.ts';
import { INSIDER_ANIMAL_WORDS } from './animalWords.ts';
import { INSIDER_PLACE_WORDS } from './placeWords.ts';
import { INSIDER_OBJECT_WORDS } from './objectWords.ts';
import { INSIDER_JOB_WORDS } from './jobWords.ts';
import { INSIDER_POPCULTURE_WORDS } from './popCultureWords.ts';

export * from './types.ts';
export { INSIDER_FOOD_WORDS } from './foodWords.ts';
export { INSIDER_ANIMAL_WORDS } from './animalWords.ts';
export { INSIDER_PLACE_WORDS } from './placeWords.ts';
export { INSIDER_OBJECT_WORDS } from './objectWords.ts';
export { INSIDER_JOB_WORDS } from './jobWords.ts';
export { INSIDER_POPCULTURE_WORDS } from './popCultureWords.ts';

export const INSIDER_WORD_CATEGORIES: InsiderWordCategory[] = [
  {
    id: 'food',
    labelTh: 'อาหาร & เครื่องดื่ม',
    emoji: '🍜',
    words: INSIDER_FOOD_WORDS,
  },
  {
    id: 'animals',
    labelTh: 'สัตว์ & ธรรมชาติ',
    emoji: '🦛',
    words: INSIDER_ANIMAL_WORDS,
  },
  {
    id: 'places',
    labelTh: 'สถานที่ & แลนด์มาร์ก',
    emoji: '🎡',
    words: INSIDER_PLACE_WORDS,
  },
  {
    id: 'objects',
    labelTh: 'สิ่งของรอบตัว',
    emoji: '⏳',
    words: INSIDER_OBJECT_WORDS,
  },
  {
    id: 'jobs',
    labelTh: 'อาชีพ & บทบาท',
    emoji: '🕵️',
    words: INSIDER_JOB_WORDS,
  },
  {
    id: 'popculture',
    labelTh: 'วัฒนธรรม & ปาร์ตี้',
    emoji: '🎭',
    words: INSIDER_POPCULTURE_WORDS,
  },
];

export const TOTAL_INSIDER_WORDS_COUNT = INSIDER_WORD_CATEGORIES.reduce(
  (sum, cat) => sum + cat.words.length,
  0
);

export const ALL_INSIDER_CATEGORY_OPTIONS: {
  id: InsiderWordCategoryId;
  labelTh: string;
  emoji: string;
  count: number;
}[] = [
  {
    id: 'all',
    labelTh: `สุ่มทุกหมวดหมู่ (${TOTAL_INSIDER_WORDS_COUNT} คำ)`,
    emoji: '🎲',
    count: TOTAL_INSIDER_WORDS_COUNT,
  },
  ...INSIDER_WORD_CATEGORIES.map((c) => ({
    id: c.id,
    labelTh: `${c.labelTh} (${c.words.length} คำ)`,
    emoji: c.emoji,
    count: c.words.length,
  })),
];

/**
 * Ring buffer tracking recently picked words in-session
 * to prevent duplicates across consecutive rounds.
 */
const RECENT_WORDS_BUFFER_SIZE = 30;
const recentPickedWords: string[] = [];

/**
 * High-entropy random integer generator using Crypto API when available,
 * with Math.random() fallback.
 */
function secureRandomIndex(max: number): number {
  if (max <= 1) return 0;
  if (
    typeof globalThis !== 'undefined' &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const array = new Uint32Array(1);
    globalThis.crypto.getRandomValues(array);
    return array[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/**
 * Returns all 300 words with category metadata
 */
export function getAllInsiderWords(): InsiderWordItem[] {
  const items: InsiderWordItem[] = [];
  INSIDER_WORD_CATEGORIES.forEach((cat) => {
    cat.words.forEach((w) => {
      items.push({
        word: w,
        categoryLabel: cat.labelTh,
        categoryId: cat.id,
      });
    });
  });
  return items;
}

/**
 * Filter words by search query and optional category filter
 */
export function searchInsiderWords(
  query: string,
  categoryId: InsiderWordCategoryId = 'all'
): InsiderWordItem[] {
  const clean = query.trim().toLowerCase();
  const all = getAllInsiderWords();

  return all.filter((item) => {
    const matchesCat = categoryId === 'all' || item.categoryId === categoryId;
    if (!matchesCat) return false;
    if (!clean) return true;
    return (
      item.word.toLowerCase().includes(clean) ||
      item.categoryLabel.toLowerCase().includes(clean)
    );
  });
}

/**
 * True random word selector from the 300-word bank with:
 * 1. Cryptographic randomness
 * 2. Recent word deduplication buffer
 * 3. Immediate previous word exclusion
 */
export function getRandomInsiderWord(
  categoryId: InsiderWordCategoryId = 'all',
  excludeWord?: string
): { word: string; categoryLabel: string; categoryId: InsiderWordCategoryId } {
  let pool: InsiderWordItem[] = [];

  if (categoryId === 'all') {
    pool = getAllInsiderWords();
  } else {
    const foundCat =
      INSIDER_WORD_CATEGORIES.find((c) => c.id === categoryId) ||
      INSIDER_WORD_CATEGORIES[0];
    pool = foundCat.words.map((w) => ({
      word: w,
      categoryLabel: foundCat.labelTh,
      categoryId: foundCat.id,
    }));
  }

  // Filter out immediate excludeWord if pool has alternatives
  let candidates = pool;
  if (excludeWord && candidates.length > 1) {
    const filtered = candidates.filter((item) => item.word !== excludeWord);
    if (filtered.length > 0) {
      candidates = filtered;
    }
  }

  // Filter out recently picked words from the buffer if enough candidates remain
  const nonRecent = candidates.filter(
    (item) => !recentPickedWords.includes(item.word)
  );
  const activePool = nonRecent.length >= 5 ? nonRecent : candidates;

  const pickIndex = secureRandomIndex(activePool.length);
  const chosen =
    activePool[pickIndex] ||
    pool[0] || {
      word: 'นาฬิกาทราย',
      categoryLabel: 'สิ่งของรอบตัว',
      categoryId: 'objects',
    };

  // Record to recent buffer
  recentPickedWords.push(chosen.word);
  if (recentPickedWords.length > RECENT_WORDS_BUFFER_SIZE) {
    recentPickedWords.shift();
  }

  return chosen;
}
