import type { IncomingMessage, ServerResponse } from 'http';
import { createServerlessApiApp } from '../server/createServerlessApiApp.ts';

const app = createServerlessApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const originalPath = parsed.searchParams.get('__vercel_path');
      if (originalPath !== null) {
        parsed.searchParams.delete('__vercel_path');
        const cleanPath = originalPath.replace(/^\/+/, '');
        const qs = parsed.searchParams.toString();
        req.url = cleanPath
          ? `/api/${cleanPath}${qs ? `?${qs}` : ''}`
          : `/api${qs ? `?${qs}` : ''}`;
      }
    } catch {
      // Keep original req.url if URL parsing fails
    }
  }

  return app(
    req as unknown as Parameters<typeof app>[0],
    res as unknown as Parameters<typeof app>[1]
  );
}
