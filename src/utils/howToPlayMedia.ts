/**
 * Shared Media Resolver & Sanitizer for Landing Page "How To Play" Auto-Sliding Cards.
 *
 * Layer 0 (strictly React-free & Firebase-free) so both client components and
 * server persistence endpoints enforce the exact same URL allowlist and Google Drive parsing.
 */

import { PLAYABLE_GAME_SLUGS } from '../config/gameSlugs.ts';

export type HowToPlayMediaType = 'image' | 'video';

export interface HowToPlayMediaCard {
  id: string;
  stepLabel: string;
  title: string;
  caption: string;
  mediaType: HowToPlayMediaType;
  mediaUrl: string;
}

export const DEFAULT_HOW_TO_PLAY_CARDS: HowToPlayMediaCard[] = [
  {
    id: 'htp-step-1-choose-game',
    stepLabel: 'ขั้นตอนที่ 01',
    title: `เลือกจาก ${PLAYABLE_GAME_SLUGS.length} บอร์ดเกมภาษาไทย`,
    caption: 'กดสร้างห้องเกมที่ชอบ ตั้งชื่อโต๊ะและจำนวนผู้เล่น พร้อมเริ่มได้ทันทีไม่ต้องเซ็ตการ์ดจริง',
    mediaType: 'image',
    mediaUrl: '/images/game_cheese_thief_1794065328864.webp',
  },
  {
    id: 'htp-step-2-share-code',
    stepLabel: 'ขั้นตอนที่ 02',
    title: 'แชร์รหัสห้อง 4 หลักหรือสแกน QR',
    caption: 'เพื่อนเปิดเบราว์เซอร์บนมือถือแล้วกรอกรหัสเข้าโต๊ะได้ใน 10 วินาที ไม่ต้องดาวน์โหลดแอป',
    mediaType: 'image',
    mediaUrl: '/images/game_detective_club.webp',
  },
  {
    id: 'htp-step-3-ipad-center',
    stepLabel: 'โหมด iPad กลางโต๊ะ',
    title: 'วาง iPad กลางวงพร้อมเสียงพากย์ GM',
    caption: 'ใช้ iPad แสดงกระดานกลางและจับเวลา ส่วนผู้เล่นแต่ละคนแอบดูบทบาทลับบนมือถือของตัวเอง',
    mediaType: 'image',
    mediaUrl: '/images/game_avalon_knights_1794065329379.webp',
  },
  {
    id: 'htp-step-4-host-shares',
    stepLabel: 'สิทธิ์โฮสต์แชร์ทั้งวง',
    title: 'โฮสต์ปลดล็อกคนเดียว เพื่อนเล่นฟรีทุกคน',
    caption: 'เพียงคนเปิดห้องมีแพ็กเกจ Pro, Ultra หรือ Enterprise เพื่อนร่วมโต๊ะทุกคนเข้าเล่นด้วยได้ฟรีทันที',
    mediaType: 'image',
    mediaUrl: '/images/game_werewolf_village_1794065330493.webp',
  },
];

/**
 * Seamlessly maps legacy persisted local `/images/game_*.jpg` URLs to their
 * compressed `.webp` counterparts so existing DB rows never 404.
 */
function upgradeLegacyLocalImageUrl(url: string): string {
  if (/^\/images\/game_[a-z0-9_]+\.jpg$/i.test(url)) {
    return `${url.slice(0, -4)}.webp`;
  }
  return url;
}

const GOOGLE_DRIVE_FILE_ID_REGEX = /^[a-zA-Z0-9_-]{10,120}$/;

/**
 * Extracts a validated Google Drive file ID from common Google Drive share/view/embed links.
 */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const isDriveHost =
    host === 'drive.google.com' ||
    host === 'docs.google.com' ||
    host === 'drive.usercontent.google.com' ||
    host === 'lh3.googleusercontent.com';

  if (!isDriveHost) return null;

  // Pattern 1: /file/d/<ID>/view or /preview or /edit
  const filePathMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,120})/);
  if (filePathMatch && GOOGLE_DRIVE_FILE_ID_REGEX.test(filePathMatch[1])) {
    return filePathMatch[1];
  }

  // Pattern 2: lh3.googleusercontent.com/d/<ID>
  const lh3Match = parsed.pathname.match(/^\/d\/([a-zA-Z0-9_-]{10,120})/);
  if (lh3Match && GOOGLE_DRIVE_FILE_ID_REGEX.test(lh3Match[1])) {
    return lh3Match[1];
  }

  // Pattern 3: ?id=<ID> (open?id=..., uc?id=..., thumbnail?id=...)
  const queryId = parsed.searchParams.get('id');
  if (queryId && GOOGLE_DRIVE_FILE_ID_REGEX.test(queryId.trim())) {
    return queryId.trim();
  }

  return null;
}

/**
 * Strictly validates that a media URL is either HTTPS or an internal local static asset path.
 * Blocks javascript:, data:, vbscript:, file:, and path traversal.
 */
export function isSafeMediaUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 600) return false;

  // Allow internal trusted local static assets (/images/... or /assets/...)
  if (trimmed.startsWith('/images/') || trimmed.startsWith('/assets/')) {
    return !trimmed.includes('..') && !/[\r\n<>"]/.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface ResolvedHowToPlayMedia {
  isValid: boolean;
  isGoogleDrive: boolean;
  driveFileId: string | null;
  primaryImageUrl: string;
  fallbackImageUrl: string;
  directVideoUrl: string;
  drivePreviewUrl: string;
}

export function resolveHowToPlayMedia(
  rawUrl: string,
  mediaType: HowToPlayMediaType
): ResolvedHowToPlayMedia {
  const trimmed = String(rawUrl || '').trim();
  if (!isSafeMediaUrl(trimmed)) {
    return {
      isValid: false,
      isGoogleDrive: false,
      driveFileId: null,
      primaryImageUrl: '',
      fallbackImageUrl: '',
      directVideoUrl: '',
      drivePreviewUrl: '',
    };
  }

  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    const encodedId = encodeURIComponent(driveId);
    if (mediaType === 'video') {
      return {
        isValid: true,
        isGoogleDrive: true,
        driveFileId: driveId,
        primaryImageUrl: `https://drive.google.com/thumbnail?id=${encodedId}&sz=w1200`,
        fallbackImageUrl: `https://lh3.googleusercontent.com/d/${encodedId}`,
        directVideoUrl: `https://drive.google.com/uc?export=download&id=${encodedId}`,
        drivePreviewUrl: `https://drive.google.com/file/d/${encodedId}/preview`,
      };
    }

    return {
      isValid: true,
      isGoogleDrive: true,
      driveFileId: driveId,
      primaryImageUrl: `https://drive.google.com/thumbnail?id=${encodedId}&sz=w1200`,
      fallbackImageUrl: `https://lh3.googleusercontent.com/d/${encodedId}`,
      directVideoUrl: '',
      drivePreviewUrl: '',
    };
  }

  if (mediaType === 'video') {
    return {
      isValid: true,
      isGoogleDrive: false,
      driveFileId: null,
      primaryImageUrl: '',
      fallbackImageUrl: '',
      directVideoUrl: trimmed,
      drivePreviewUrl: '',
    };
  }

  return {
    isValid: true,
    isGoogleDrive: false,
    driveFileId: null,
    primaryImageUrl: upgradeLegacyLocalImageUrl(trimmed),
    fallbackImageUrl: '',
    directVideoUrl: '',
    drivePreviewUrl: '',
  };
}

/**
 * Sanitizes incoming cards from admin forms, API payloads, or DB records.
 * Returns defaults when no valid cards exist (unless allowEmpty is true).
 */
export function sanitizeHowToPlayCards(
  raw: unknown,
  options?: { fallbackToDefault?: boolean }
): HowToPlayMediaCard[] {
  const fallbackToDefault = options?.fallbackToDefault ?? true;
  if (!Array.isArray(raw)) {
    return fallbackToDefault ? DEFAULT_HOW_TO_PLAY_CARDS.map((c) => ({ ...c })) : [];
  }

  const cleaned: HowToPlayMediaCard[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i] as Partial<HowToPlayMediaCard> | null | undefined;
    if (!item || typeof item !== 'object') continue;

    const mediaUrl = String(item.mediaUrl || '').trim().slice(0, 600);
    if (!isSafeMediaUrl(mediaUrl)) continue;

    const mediaType: HowToPlayMediaType =
      item.mediaType === 'video' ? 'video' : 'image';
    const rawId = String(item.id || `htp-card-${i + 1}`)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 60);
    const uniqueId =
      rawId && !seenIds.has(rawId)
        ? rawId
        : `htp-card-${cleaned.length + 1}-${i + 1}`;
    seenIds.add(uniqueId);

    const fallbackStepLabel = `การ์ดที่ ${String(cleaned.length + 1).padStart(
      2,
      '0'
    )}`;
    const stepLabel = String(item.stepLabel || fallbackStepLabel)
      .trim()
      .slice(0, 40);
    const title = String(item.title || 'ตัวอย่างการเล่น Boardgame ฮับ')
      .trim()
      .slice(0, 100);
    const caption = String(item.caption || '').trim().slice(0, 240);

    cleaned.push({
      id: uniqueId,
      stepLabel: stepLabel || fallbackStepLabel,
      title: title || 'ตัวอย่างการเล่น Boardgame ฮับ',
      caption,
      mediaType,
      mediaUrl,
    });
  }

  if (cleaned.length === 0 && fallbackToDefault) {
    return DEFAULT_HOW_TO_PLAY_CARDS.map((c) => ({ ...c }));
  }

  return cleaned;
}
