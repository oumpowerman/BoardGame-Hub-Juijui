export type InsiderWordCategoryId =
  | 'all'
  | 'food'
  | 'animals'
  | 'places'
  | 'objects'
  | 'jobs'
  | 'popculture';

export interface InsiderWordCategory {
  id: InsiderWordCategoryId;
  labelTh: string;
  emoji: string;
  words: string[];
}

export interface InsiderWordItem {
  word: string;
  categoryLabel: string;
  categoryId: InsiderWordCategoryId;
}
