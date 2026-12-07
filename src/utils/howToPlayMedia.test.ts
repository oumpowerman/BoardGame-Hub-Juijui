import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYABLE_GAME_SLUGS } from '../config/gameSlugs.ts';
import {
  DEFAULT_HOW_TO_PLAY_CARDS,
  extractGoogleDriveFileId,
  isSafeMediaUrl,
  resolveHowToPlayMedia,
  sanitizeHowToPlayCards,
} from './howToPlayMedia.ts';

test('extractGoogleDriveFileId parses standard share, open, uc, thumbnail, and lh3 links', () => {
  const sampleId = '1AbCdEfGhIjKlMnOpQrStUvWxYz_012345';

  assert.equal(
    extractGoogleDriveFileId(
      `https://drive.google.com/file/d/${sampleId}/view?usp=sharing`
    ),
    sampleId
  );
  assert.equal(
    extractGoogleDriveFileId(`https://drive.google.com/open?id=${sampleId}`),
    sampleId
  );
  assert.equal(
    extractGoogleDriveFileId(
      `https://drive.google.com/uc?export=view&id=${sampleId}`
    ),
    sampleId
  );
  assert.equal(
    extractGoogleDriveFileId(
      `https://drive.google.com/thumbnail?id=${sampleId}&sz=w1200`
    ),
    sampleId
  );
  assert.equal(
    extractGoogleDriveFileId(`https://lh3.googleusercontent.com/d/${sampleId}`),
    sampleId
  );
  assert.equal(
    extractGoogleDriveFileId('https://example.com/file/d/1AbCdEfGhIjKlMnOpQr/view'),
    null
  );
});

test('isSafeMediaUrl allows https and local static paths while blocking dangerous schemes', () => {
  assert.equal(isSafeMediaUrl('https://drive.google.com/file/d/1234567890ab/view'), true);
  assert.equal(isSafeMediaUrl('/images/game_avalon.jpg'), true);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeMediaUrl('http://insecure.example.com/a.mp4'), false);
  assert.equal(isSafeMediaUrl('/images/../secret.txt'), false);
});

test('resolveHowToPlayMedia builds Drive image thumbnail + fallback and Drive video stream + preview', () => {
  const sampleId = '1XyZ9876543210_AbCdEf';
  const imgResolved = resolveHowToPlayMedia(
    `https://drive.google.com/file/d/${sampleId}/view?usp=drive_link`,
    'image'
  );
  assert.equal(imgResolved.isValid, true);
  assert.equal(imgResolved.isGoogleDrive, true);
  assert.equal(
    imgResolved.primaryImageUrl,
    `https://drive.google.com/thumbnail?id=${sampleId}&sz=w1200`
  );
  assert.equal(
    imgResolved.fallbackImageUrl,
    `https://lh3.googleusercontent.com/d/${sampleId}`
  );

  const videoResolved = resolveHowToPlayMedia(
    `https://drive.google.com/file/d/${sampleId}/view`,
    'video'
  );
  assert.equal(videoResolved.isValid, true);
  assert.equal(videoResolved.isGoogleDrive, true);
  assert.equal(
    videoResolved.directVideoUrl,
    `https://drive.google.com/uc?export=download&id=${sampleId}`
  );
  assert.equal(
    videoResolved.drivePreviewUrl,
    `https://drive.google.com/file/d/${sampleId}/preview`
  );
});

test('sanitizeHowToPlayCards strips unsafe links and falls back to defaults when empty', () => {
  const mixed = sanitizeHowToPlayCards([
    {
      id: 'bad-1',
      stepLabel: 'XSS',
      title: 'Malicious',
      caption: 'blocked',
      mediaType: 'image',
      mediaUrl: 'javascript:alert(1)',
    },
    {
      id: 'good-1',
      stepLabel: 'ขั้นตอน 1',
      title: 'เปิดโต๊ะ',
      caption: 'สแกน QR เข้าห้อง',
      mediaType: 'video',
      mediaUrl: 'https://cdn.example.com/demo.mp4',
    },
  ]);

  assert.equal(mixed.length, 1);
  assert.equal(mixed[0].id, 'good-1');
  assert.equal(mixed[0].mediaType, 'video');

  const fallback = sanitizeHowToPlayCards([]);
  assert.equal(fallback.length, DEFAULT_HOW_TO_PLAY_CARDS.length);
  assert.ok(
    DEFAULT_HOW_TO_PLAY_CARDS[0].title.includes(
      String(PLAYABLE_GAME_SLUGS.length)
    )
  );
});

test('sanitizeHowToPlayCards preserves unlimited cards (> 16) in order', () => {
  const manyCards = Array.from({ length: 28 }, (_, idx) => ({
    id: `card-${idx + 1}`,
    stepLabel: `การ์ดที่ ${String(idx + 1).padStart(2, '0')}`,
    title: `ตัวอย่างเกมที่ ${idx + 1}`,
    caption: `คำอธิบาย ${idx + 1}`,
    mediaType: idx % 3 === 0 ? 'video' : 'image',
    mediaUrl: `/images/sample_${idx + 1}.jpg`,
  }));

  const sanitized = sanitizeHowToPlayCards(manyCards);
  assert.equal(sanitized.length, 28);
  assert.equal(sanitized[0].id, 'card-1');
  assert.equal(sanitized[27].id, 'card-28');
});
