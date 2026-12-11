import assert from 'node:assert/strict';
import test from 'node:test';
import {
  APP_ICON_VARIANTS,
  APP_ICON_VARIANT_SPECS,
  sanitizeHexColor,
  sanitizePwaShortName,
  validateExactPngBase64,
} from './appBranding.ts';
import {
  getAppBrandingPublicMeta,
  getCustomAppIconPngBuffer,
  resetAppBranding,
  updateAppBranding,
} from '../../server/enterprise/commercial/appBrandingStore.ts';
import {
  buildDynamicManifestPayload,
  injectBrandingIntoHtml,
} from '../../server/pwa/pwaRoutes.ts';

function buildMinimalPngBase64(width: number, height: number): string {
  const buf = Buffer.alloc(33, 0);
  // PNG Signature
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  // IHDR length = 13
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8; // bit depth
  buf[25] = 6; // RGBA
  return buf.toString('base64');
}

test('validateExactPngBase64 enforces exact pixel dimensions and PNG magic bytes', () => {
  const valid192 = buildMinimalPngBase64(192, 192);
  const okRes = validateExactPngBase64(
    `data:image/png;base64,${valid192}`,
    192,
    192,
    1024 * 64
  );
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.data.width, 192);
    assert.equal(okRes.data.height, 192);
  }

  const wrongSize = validateExactPngBase64(
    buildMinimalPngBase64(180, 180),
    192,
    192,
    1024 * 64
  );
  assert.equal(wrongSize.ok, false);

  const notPng = validateExactPngBase64(
    Buffer.from('not-a-png-file-payload-123456789012345').toString('base64'),
    64,
    64,
    1024 * 64
  );
  assert.equal(notPng.ok, false);
});

test('sanitizeHexColor and sanitizePwaShortName clamp inputs safely', () => {
  assert.equal(sanitizeHexColor('#abc', '#000000'), '#AABBCC');
  assert.equal(sanitizeHexColor('invalid', '#FFFBEB'), '#FFFBEB');
  assert.equal(sanitizePwaShortName('  BoardHub \n App  '), 'BoardHub App');
});

test('appBrandingStore persists exact PNG variants, builds dynamic manifest, and resets cleanly', async () => {
  const actor = {
    uid: 'admin_test',
    email: 'admin@example.com',
    isSuperAdmin: true,
  };

  const icons = Object.fromEntries(
    APP_ICON_VARIANTS.map((variant) => {
      const spec = APP_ICON_VARIANT_SPECS[variant];
      return [variant, buildMinimalPngBase64(spec.width, spec.height)];
    })
  ) as Record<(typeof APP_ICON_VARIANTS)[number], string>;

  const updated = await updateAppBranding(
    {
      pwaShortName: 'CafeHub',
      pwaThemeColor: '#1C1917',
      pwaBackgroundColor: '#FFFBEB',
      icons,
    },
    actor
  );

  assert.equal(updated.hasCustomIcon, true);
  assert.equal(updated.pwaShortName, 'CafeHub');
  assert.equal(updated.pwaThemeColor, '#1C1917');
  assert.ok(updated.iconVersion.length > 0);

  const buf180 = await getCustomAppIconPngBuffer('180');
  assert.ok(buf180 && buf180.buffer.readUInt32BE(16) === 180);
  assert.ok(buf180 && buf180.buffer.readUInt32BE(20) === 180);

  const manifest = buildDynamicManifestPayload(updated);
  assert.equal(manifest.short_name, 'CafeHub');
  assert.equal(manifest.theme_color, '#1C1917');
  assert.equal(manifest.icons.length, 3);
  assert.match(manifest.icons[0].src, /^\/api\/pwa\/icon\/192\.png\?v=/);
  assert.match(manifest.icons[2].src, /^\/api\/pwa\/icon\/maskable-512\.png\?v=/);

  const html = injectBrandingIntoHtml(
    '<html><head><meta name="theme-color" content="#FFFBEB" /><meta name="apple-mobile-web-app-title" content="Boardgame ฮับ" /><link rel="apple-touch-icon" href="/apple-touch-icon.png" /><link rel="icon" type="image/svg+xml" href="/icon.svg" /><link rel="icon" type="image/png" sizes="192x192" href="/pwa-192x192.png" /></head></html>',
    updated
  );
  assert.match(html, /content="#1C1917"/);
  assert.match(html, /content="CafeHub"/);
  assert.match(html, /\/api\/pwa\/icon\/180\.png\?v=/);
  assert.match(html, /\/api\/pwa\/manifest\.webmanifest\?v=/);

  const reset = await resetAppBranding(actor);
  assert.equal(reset.hasCustomIcon, false);
  const publicAfterReset = await getAppBrandingPublicMeta(true);
  assert.equal(publicAfterReset.hasCustomIcon, false);
});
