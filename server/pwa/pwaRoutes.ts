import express from 'express';
import fs from 'fs';
import path from 'path';
import {
  APP_ICON_VARIANT_SPECS,
  type AppBrandingPublicMeta,
  DEFAULT_PWA_APP_NAME,
  DEFAULT_PWA_BACKGROUND_COLOR,
  DEFAULT_PWA_DESCRIPTION,
  DEFAULT_PWA_SHORT_NAME,
  DEFAULT_PWA_THEME_COLOR,
  isAppIconVariant,
  resolveAppIconUrl,
  resolveAppManifestUrl,
} from '../../src/types/appBranding.ts';
import {
  getAppBrandingPublicMeta,
  getCustomAppIconPngBuffer,
} from '../enterprise/commercial/appBrandingStore.ts';

function resolveStaticPublicIconPath(fileName: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'public', fileName),
    path.resolve(process.cwd(), 'dist', fileName),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p) && fs.statSync(p).isFile()) {
        return p;
      }
    } catch {
      // Ignore invalid path
    }
  }
  return null;
}

export function buildDynamicManifestPayload(meta: AppBrandingPublicMeta) {
  const icon192Url = resolveAppIconUrl('192', meta);
  const icon512Url = resolveAppIconUrl('512', meta);
  const iconMaskableUrl = resolveAppIconUrl('maskable-512', meta);

  return {
    id: '/',
    name: DEFAULT_PWA_APP_NAME,
    short_name: meta.pwaShortName || DEFAULT_PWA_SHORT_NAME,
    description: DEFAULT_PWA_DESCRIPTION,
    theme_color: meta.pwaThemeColor || DEFAULT_PWA_THEME_COLOR,
    background_color: meta.pwaBackgroundColor || DEFAULT_PWA_BACKGROUND_COLOR,
    display: 'standalone',
    orientation: 'any',
    start_url: '/',
    scope: '/',
    icons: [
      {
        src: icon192Url,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: icon512Url,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: iconMaskableUrl,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function injectBrandingIntoHtml(
  html: string,
  meta: AppBrandingPublicMeta
): string {
  const themeColor = escapeHtmlAttr(
    meta.pwaThemeColor || DEFAULT_PWA_THEME_COLOR
  );
  const shortName = escapeHtmlAttr(
    meta.pwaShortName || DEFAULT_PWA_SHORT_NAME
  );
  const manifestHref = escapeHtmlAttr(resolveAppManifestUrl(meta));
  const appleIconHref = escapeHtmlAttr(resolveAppIconUrl('180', meta));
  const favicon192Href = escapeHtmlAttr(resolveAppIconUrl('192', meta));
  const favicon64Href = meta.hasCustomIcon
    ? escapeHtmlAttr(resolveAppIconUrl('64', meta))
    : '/icon.svg';

  let out = html;
  out = out.replace(
    /<meta\s+name=["']theme-color["'][^>]*>/i,
    `<meta name="theme-color" content="${themeColor}" />`
  );
  out = out.replace(
    /<meta\s+name=["']apple-mobile-web-app-title["'][^>]*>/i,
    `<meta name="apple-mobile-web-app-title" content="${shortName}" />`
  );
  out = out.replace(
    /<link\s+rel=["']apple-touch-icon["'][^>]*>/i,
    `<link rel="apple-touch-icon" sizes="180x180" href="${appleIconHref}" />`
  );
  if (meta.hasCustomIcon) {
    out = out.replace(
      /<link\s+rel=["']icon["']\s+type=["']image\/svg\+xml["'][^>]*>/i,
      `<link rel="icon" type="image/png" sizes="64x64" href="${favicon64Href}" />`
    );
  }
  out = out.replace(
    /<link\s+rel=["']icon["']\s+type=["']image\/png["'][^>]*>/i,
    `<link rel="icon" type="image/png" sizes="192x192" href="${favicon192Href}" />`
  );
  if (/<link\s+rel=["']manifest["'][^>]*>/i.test(out)) {
    out = out.replace(
      /<link\s+rel=["']manifest["'][^>]*>/i,
      `<link rel="manifest" href="${manifestHref}" />`
    );
  } else {
    out = out.replace(
      /<\/head>/i,
      `  <link rel="manifest" href="${manifestHref}" />\n  </head>`
    );
  }
  return out;
}

export function registerPwaRoutes(app: express.Express): void {
  const handleManifestRequest = async (
    _req: express.Request,
    res: express.Response
  ) => {
    try {
      const meta = await getAppBrandingPublicMeta();
      const manifest = buildDynamicManifestPayload(meta);
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.json(manifest);
    } catch {
      res.status(500).json({ error: 'Unable to generate manifest' });
    }
  };

  app.get('/api/pwa/manifest.webmanifest', handleManifestRequest);
  app.get('/manifest.webmanifest', handleManifestRequest);

  app.get('/api/pwa/icon/:variantFile', async (req, res) => {
    const rawParam = String(req.params.variantFile || '').replace(/\.png$/i, '');
    if (!isAppIconVariant(rawParam)) {
      res.status(404).json({ error: 'Unknown icon variant' });
      return;
    }

    try {
      const custom = await getCustomAppIconPngBuffer(rawParam);
      if (custom) {
        const reqVersion =
          typeof req.query.v === 'string' ? req.query.v.trim() : '';
        res.setHeader('Content-Type', 'image/png');
        res.setHeader(
          'Cache-Control',
          reqVersion && reqVersion === custom.version
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=60, must-revalidate'
        );
        res.setHeader('Content-Length', String(custom.buffer.length));
        res.send(custom.buffer);
        return;
      }

      const fallbackFile = APP_ICON_VARIANT_SPECS[rawParam].fallbackPublicFile;
      const staticPath = resolveStaticPublicIconPath(fallbackFile);
      if (staticPath) {
        const buf = fs.readFileSync(staticPath);
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Content-Length', String(buf.length));
        res.send(buf);
        return;
      }

      res.status(404).json({ error: 'Fallback icon not found' });
    } catch {
      res.status(500).json({ error: 'Failed to serve icon' });
    }
  });
}
