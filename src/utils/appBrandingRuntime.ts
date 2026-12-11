import { useSyncExternalStore } from 'react';
import {
  type AppBrandingPublicMeta,
  DEFAULT_PWA_SHORT_NAME,
  DEFAULT_PWA_THEME_COLOR,
  buildDefaultAppBrandingMeta,
  resolveAppIconUrl,
  resolveAppManifestUrl,
  sanitizeAppBrandingPublicMeta,
} from '../types/appBranding';

type Listener = () => void;

let runtimeBranding: AppBrandingPublicMeta = buildDefaultAppBrandingMeta();
const listeners = new Set<Listener>();

function isSameBrandingMeta(
  a: AppBrandingPublicMeta,
  b: AppBrandingPublicMeta
): boolean {
  return (
    a.hasCustomIcon === b.hasCustomIcon &&
    a.iconVersion === b.iconVersion &&
    a.pwaShortName === b.pwaShortName &&
    a.pwaThemeColor === b.pwaThemeColor &&
    a.pwaBackgroundColor === b.pwaBackgroundColor &&
    a.updatedAt === b.updatedAt
  );
}

function upsertHeadMeta(name: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[name="${name}"]`
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  if (el.getAttribute('content') !== content) {
    el.setAttribute('content', content);
  }
}

function upsertHeadLink(
  selector: string,
  attrs: Record<string, string | null>
): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    document.head.appendChild(el);
  }
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null) {
      el.removeAttribute(key);
    } else if (el.getAttribute(key) !== value) {
      el.setAttribute(key, value);
    }
  }
}

export function applyAppBrandingToDocumentHead(
  meta: AppBrandingPublicMeta
): void {
  if (typeof document === 'undefined') return;

  const shortName = meta.pwaShortName || DEFAULT_PWA_SHORT_NAME;
  const themeColor = meta.pwaThemeColor || DEFAULT_PWA_THEME_COLOR;

  upsertHeadMeta('theme-color', themeColor);
  upsertHeadMeta('apple-mobile-web-app-title', shortName);

  upsertHeadLink('link[rel="manifest"]', {
    rel: 'manifest',
    href: resolveAppManifestUrl(meta),
  });

  upsertHeadLink('link[rel="apple-touch-icon"]', {
    rel: 'apple-touch-icon',
    sizes: '180x180',
    href: resolveAppIconUrl('180', meta),
  });

  // Update primary SVG/PNG tab favicon
  const primaryIcon =
    document.head.querySelector<HTMLLinkElement>(
      'link[rel="icon"][data-branding-primary="true"]'
    ) ||
    document.head.querySelector<HTMLLinkElement>(
      'link[rel="icon"][type="image/svg+xml"]'
    ) ||
    document.head.querySelector<HTMLLinkElement>(
      'link[rel="icon"]:not([sizes="192x192"])'
    );

  if (primaryIcon) {
    primaryIcon.setAttribute('data-branding-primary', 'true');
    if (meta.hasCustomIcon) {
      primaryIcon.setAttribute('type', 'image/png');
      primaryIcon.setAttribute('sizes', '64x64');
      primaryIcon.setAttribute('href', resolveAppIconUrl('64', meta));
    } else {
      primaryIcon.setAttribute('type', 'image/svg+xml');
      primaryIcon.removeAttribute('sizes');
      primaryIcon.setAttribute('href', '/icon.svg');
    }
  } else {
    upsertHeadLink('link[rel="icon"][data-branding-primary="true"]', {
      rel: 'icon',
      'data-branding-primary': 'true',
      type: meta.hasCustomIcon ? 'image/png' : 'image/svg+xml',
      sizes: meta.hasCustomIcon ? '64x64' : null,
      href: meta.hasCustomIcon ? resolveAppIconUrl('64', meta) : '/icon.svg',
    });
  }

  upsertHeadLink('link[rel="icon"][sizes="192x192"]', {
    rel: 'icon',
    type: 'image/png',
    sizes: '192x192',
    href: resolveAppIconUrl('192', meta),
  });
}

export function getRuntimeAppBranding(): AppBrandingPublicMeta {
  return runtimeBranding;
}

export function syncRuntimeAppBranding(
  next?: AppBrandingPublicMeta | null
): void {
  const sanitized = sanitizeAppBrandingPublicMeta(next);
  if (isSameBrandingMeta(runtimeBranding, sanitized)) {
    return;
  }
  runtimeBranding = sanitized;
  applyAppBrandingToDocumentHead(sanitized);
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeAppBranding(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAppBranding(): AppBrandingPublicMeta {
  return useSyncExternalStore(
    subscribeAppBranding,
    getRuntimeAppBranding,
    getRuntimeAppBranding
  );
}
