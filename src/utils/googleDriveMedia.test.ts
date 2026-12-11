import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractYouTubeId,
  isDirectVideoUrl,
  parseTutorialVideoUrl,
  parseGoogleDriveUrl,
} from './googleDriveMedia.ts';

describe('googleDriveMedia and video parser', () => {
  it('extracts YouTube IDs correctly', () => {
    assert.equal(
      extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
      'dQw4w9WgXcQ'
    );
    assert.equal(
      extractYouTubeId('https://youtu.be/dQw4w9WgXcQ?t=10'),
      'dQw4w9WgXcQ'
    );
    assert.equal(
      extractYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ'),
      'dQw4w9WgXcQ'
    );
    assert.equal(
      extractYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ'),
      'dQw4w9WgXcQ'
    );
    assert.equal(extractYouTubeId('https://example.com/not-youtube'), null);
  });

  it('detects direct video formats', () => {
    assert.equal(isDirectVideoUrl('https://example.com/demo.mp4'), true);
    assert.equal(isDirectVideoUrl('https://example.com/clip.webm?token=123'), true);
    assert.equal(isDirectVideoUrl('https://example.com/demo.jpg'), false);
  });

  it('parses Google Drive video URL into embed preview', () => {
    const driveUrl = 'https://drive.google.com/file/d/1a2b3c4d5e6f7g8h9i0j/view?usp=sharing';
    const parsed = parseTutorialVideoUrl(driveUrl);
    assert.equal(parsed.source, 'googledrive');
    assert.equal(parsed.isPlayable, true);
    assert.equal(parsed.isIframe, true);
    assert.equal(
      parsed.embedUrl,
      'https://drive.google.com/file/d/1a2b3c4d5e6f7g8h9i0j/preview'
    );
  });

  it('parses YouTube URL into embed preview', () => {
    const ytUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const parsed = parseTutorialVideoUrl(ytUrl);
    assert.equal(parsed.source, 'youtube');
    assert.equal(parsed.isPlayable, true);
    assert.equal(parsed.isIframe, true);
    assert.equal(
      parsed.embedUrl,
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0'
    );
  });

  it('parses direct video files', () => {
    const videoUrl = 'https://example.com/how-to-play.mp4';
    const parsed = parseTutorialVideoUrl(videoUrl);
    assert.equal(parsed.source, 'direct');
    assert.equal(parsed.isPlayable, true);
    assert.equal(parsed.isIframe, false);
    assert.equal(parsed.embedUrl, videoUrl);
  });

  it('handles empty or blank inputs gracefully', () => {
    const empty = parseTutorialVideoUrl('');
    assert.equal(empty.source, 'none');
    assert.equal(empty.isPlayable, false);
  });
});
