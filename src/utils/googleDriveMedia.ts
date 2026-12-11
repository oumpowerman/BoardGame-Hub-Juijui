/**
 * Parses Google Drive sharing URLs or File IDs and generates direct image / video preview links
 * supporting automatic looping video previews.
 */
export function parseGoogleDriveUrl(inputUrl: string): {
  isDrive: boolean;
  fileId: string | null;
  directImageUrl: string;
  directVideoUrl: string;
  originalUrl: string;
} {
  const trimmed = (inputUrl || '').trim();
  if (!trimmed) {
    return {
      isDrive: false,
      fileId: null,
      directImageUrl: '',
      directVideoUrl: '',
      originalUrl: '',
    };
  }

  let fileId: string | null = null;

  // Pattern 1: /file/d/FILE_ID/view
  const matchFileD = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchFileD && matchFileD[1]) {
    fileId = matchFileD[1];
  }

  // Pattern 2: ?id=FILE_ID or &id=FILE_ID
  if (!fileId) {
    const matchIdParam = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (matchIdParam && matchIdParam[1]) {
      fileId = matchIdParam[1];
    }
  }

  // Pattern 3: /d/FILE_ID (e.g. lh3.google.com/u/0/d/FILE_ID)
  if (!fileId) {
    const matchDPath = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (matchDPath && matchDPath[1]) {
      fileId = matchDPath[1];
    }
  }

  // Pattern 4: Raw file ID if alphanumeric & length >= 20 without spaces/slashes
  if (!fileId && /^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) {
    fileId = trimmed;
  }

  const isDrive = Boolean(fileId);
  const directImageUrl = fileId
    ? `https://lh3.googleusercontent.com/d/${fileId}`
    : trimmed;
  const directVideoUrl = fileId
    ? `https://drive.google.com/uc?export=download&id=${fileId}`
    : trimmed;

  return {
    isDrive,
    fileId,
    directImageUrl,
    directVideoUrl,
    originalUrl: trimmed,
  };
}

export type TutorialVideoSource = 'youtube' | 'googledrive' | 'direct' | 'none';

export interface ParsedTutorialVideo {
  source: TutorialVideoSource;
  sourceLabel: string;
  sourceBadgeColor: string;
  embedUrl: string;
  directUrl: string;
  isPlayable: boolean;
  originalUrl: string;
  isIframe: boolean;
}

/**
 * Extracts a YouTube Video ID from standard, shortened, shorts, or embed URLs.
 */
export function extractYouTubeId(url: string): string | null {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i
  );
  return match && match[1] ? match[1] : null;
}

/**
 * Checks if a URL points to a direct video media file.
 */
export function isDirectVideoUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  const pathWithoutQuery = trimmed.split('?')[0].split('#')[0];
  return (
    /\.(mp4|webm|ogg|mov|m4v)$/i.test(pathWithoutQuery) ||
    trimmed.startsWith('data:video/') ||
    trimmed.startsWith('blob:')
  );
}

/**
 * Parses any tutorial video URL (Google Drive, YouTube, direct MP4/WebM) into an embeddable format.
 */
export function parseTutorialVideoUrl(inputUrl?: string | null): ParsedTutorialVideo {
  const trimmed = (inputUrl || '').trim();
  if (!trimmed) {
    return {
      source: 'none',
      sourceLabel: 'ไม่มีวิดีโอ',
      sourceBadgeColor: 'bg-zinc-800 text-zinc-400 border-zinc-700',
      embedUrl: '',
      directUrl: '',
      isPlayable: false,
      originalUrl: '',
      isIframe: false,
    };
  }

  // Check YouTube
  const youtubeId = extractYouTubeId(trimmed);
  if (youtubeId) {
    return {
      source: 'youtube',
      sourceLabel: 'YouTube',
      sourceBadgeColor: 'bg-red-500/15 text-red-400 border-red-500/30',
      embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`,
      directUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
      isPlayable: true,
      originalUrl: trimmed,
      isIframe: true,
    };
  }

  // Check Google Drive
  const driveResult = parseGoogleDriveUrl(trimmed);
  if (driveResult.isDrive && driveResult.fileId) {
    const encodedId = encodeURIComponent(driveResult.fileId);
    return {
      source: 'googledrive',
      sourceLabel: 'Google Drive',
      sourceBadgeColor: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
      embedUrl: `https://drive.google.com/file/d/${encodedId}/preview`,
      directUrl: `https://drive.google.com/uc?export=download&id=${encodedId}`,
      isPlayable: true,
      originalUrl: trimmed,
      isIframe: true,
    };
  }

  // Check Direct Video (e.g. .mp4, .webm)
  if (isDirectVideoUrl(trimmed)) {
    return {
      source: 'direct',
      sourceLabel: 'วิดีโอไฟล์ตรง',
      sourceBadgeColor: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      embedUrl: trimmed,
      directUrl: trimmed,
      isPlayable: true,
      originalUrl: trimmed,
      isIframe: false,
    };
  }

  // Generic safe video link
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return {
      source: 'direct',
      sourceLabel: 'วิดีโอออนไลน์',
      sourceBadgeColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      embedUrl: trimmed,
      directUrl: trimmed,
      isPlayable: true,
      originalUrl: trimmed,
      isIframe: false,
    };
  }

  return {
    source: 'none',
    sourceLabel: 'รูปแบบไม่ถูกต้อง',
    sourceBadgeColor: 'bg-zinc-800 text-zinc-400 border-zinc-700',
    embedUrl: '',
    directUrl: '',
    isPlayable: false,
    originalUrl: trimmed,
    isIframe: false,
  };
}

/**
 * Reusable Media Component that automatically renders either a looping video or an image
 * with resilient fallback support, supporting Google Drive URLs.
 */
export interface GoogleDriveMediaPreviewProps {
  url: string;
  alt: string;
  className?: string;
  isVideo?: boolean;
}

