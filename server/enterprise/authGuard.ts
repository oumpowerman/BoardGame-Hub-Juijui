import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import { getSupabaseAdmin } from './supabaseClient.ts';
import {
  type ActorContext,
  PRIMARY_SUPER_ADMIN_EMAIL,
  normalizeEmail,
} from './types.ts';

function readLegacyFirebaseApiKey(): string | null {
  if (String(process.env.DISABLE_LEGACY_FIREBASE || '').toLowerCase() === 'true') {
    return null;
  }
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { apiKey?: string };
    return typeof raw.apiKey === 'string' && raw.apiKey.trim() ? raw.apiKey.trim() : null;
  } catch {
    return null;
  }
}

function resolveSessionSigningSecret(): string {
  const envSecret = (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.ENTERPRISE_SESSION_SECRET ||
    ''
  ).trim();
  if (envSecret.length >= 16) {
    return envSecret;
  }
  const isServerless =
    process.env.VERCEL === '1' || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
  const secretFile = isServerless
    ? path.join(os.tmpdir(), 'tabletop-nexus-session.secret')
    : path.resolve(process.cwd(), '.enterprise-session.secret');
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SIGNING_SECRET = resolveSessionSigningSecret();

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface AuthenticatedRequest extends Request {
  actor?: ActorContext;
}

interface SignedSessionPayload {
  uid: string;
  email: string;
  isSuperAdmin: boolean;
  exp: number;
}

export function hashPinScrypt(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPinScrypt(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(hexHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyEnvPin(inputPin: string): boolean {
  const envPin = (process.env.SUPER_ADMIN_PIN || '').trim();
  if (!envPin) return false;
  const a = Buffer.from(inputPin.trim(), 'utf8');
  const b = Buffer.from(envPin, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isEnvPinConfigured(): boolean {
  return (process.env.SUPER_ADMIN_PIN || '').trim().length > 0;
}

export function signEnterpriseSessionToken(actor: ActorContext): string {
  const payload: SignedSessionPayload = {
    uid: actor.uid,
    email: normalizeEmail(actor.email),
    isSuperAdmin: Boolean(actor.isSuperAdmin),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  return `ent.${body}.${sig}`;
}

export function verifyEnterpriseSessionToken(token: string): ActorContext | null {
  if (!token.startsWith('ent.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as SignedSessionPayload;
    if (!payload.uid || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return {
      uid: payload.uid,
      email: normalizeEmail(payload.email),
      isSuperAdmin: Boolean(payload.isSuperAdmin),
    };
  } catch {
    return null;
  }
}

export interface VerifiedExternalIdentity {
  uid: string;
  email: string;
  displayName?: string;
  avatarUrl?: string;
  provider: 'supabase' | 'legacy-firebase';
}

const verifiedExternalTokenCache = new Map<
  string,
  { identity: VerifiedExternalIdentity; expMs: number }
>();

/**
 * Primary server-side token verifier using Supabase Auth (`auth.getUser(jwt)`).
 * Never trusts unsigned client claims.
 */
export async function verifySupabaseAccessTokenServerSide(
  accessToken: string
): Promise<VerifiedExternalIdentity | null> {
  const clean = accessToken.trim();
  if (!clean || clean.length < 40) return null;

  const cacheKey = `sb:${clean}`;
  const cached = verifiedExternalTokenCache.get(cacheKey);
  if (cached && cached.expMs > Date.now()) {
    return cached.identity;
  }

  const sb = getSupabaseAdmin();
  if (!sb) return null;

  try {
    const { data, error } = await sb.auth.getUser(clean);
    if (error || !data?.user?.id) return null;
    const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
    const identity: VerifiedExternalIdentity = {
      uid: data.user.id,
      email: normalizeEmail(data.user.email),
      displayName:
        typeof meta.full_name === 'string'
          ? meta.full_name
          : typeof meta.name === 'string'
          ? meta.name
          : undefined,
      avatarUrl:
        typeof meta.avatar_url === 'string'
          ? meta.avatar_url
          : typeof meta.picture === 'string'
          ? meta.picture
          : undefined,
      provider: 'supabase',
    };
    if (verifiedExternalTokenCache.size > 500) {
      verifiedExternalTokenCache.clear();
    }
    verifiedExternalTokenCache.set(cacheKey, {
      identity,
      expMs: Date.now() + 2 * 60 * 1000,
    });
    return identity;
  } catch {
    return null;
  }
}

/**
 * Optional legacy Firebase Auth ID Token verification during transition.
 * Automatically disabled when DISABLE_LEGACY_FIREBASE=true or config is removed.
 */
export async function verifyFirebaseIdTokenServerSide(
  idToken: string
): Promise<VerifiedExternalIdentity | null> {
  const clean = idToken.trim();
  if (!clean || clean.length < 40) return null;

  const cacheKey = `fb:${clean}`;
  const cached = verifiedExternalTokenCache.get(cacheKey);
  if (cached && cached.expMs > Date.now()) {
    return cached.identity;
  }

  const apiKey = readLegacyFirebaseApiKey();
  if (!apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: clean }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;

    const identity: VerifiedExternalIdentity = {
      uid: user.localId,
      email: normalizeEmail(user.email),
      provider: 'legacy-firebase',
    };
    if (verifiedExternalTokenCache.size > 500) {
      verifiedExternalTokenCache.clear();
    }
    verifiedExternalTokenCache.set(cacheKey, {
      identity,
      expMs: Date.now() + 5 * 60 * 1000,
    });
    return identity;
  } catch {
    return null;
  }
}

export function isSuperAdminEmailAllowed(
  email: string | undefined | null,
  allowedEmails: string[]
): boolean {
  const norm = normalizeEmail(email);
  if (!norm) return false;
  if (norm === PRIMARY_SUPER_ADMIN_EMAIL) return true;
  return allowedEmails.some((e) => normalizeEmail(e) === norm);
}

export function createAuthMiddlewares(getAdminEmails: () => Promise<string[]>) {
  async function resolveActorFromRequest(
    req: AuthenticatedRequest
  ): Promise<ActorContext | null> {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      const signed = verifyEnterpriseSessionToken(token);
      if (signed) {
        if (!signed.isSuperAdmin && signed.email) {
          const allowed = await getAdminEmails();
          if (isSuperAdminEmailAllowed(signed.email, allowed)) {
            signed.isSuperAdmin = true;
          }
        }
        return signed;
      }

      const supabaseId = await verifySupabaseAccessTokenServerSide(token);
      if (supabaseId) {
        const allowed = await getAdminEmails();
        return {
          uid: supabaseId.uid,
          email: supabaseId.email,
          isSuperAdmin: isSuperAdminEmailAllowed(supabaseId.email, allowed),
        };
      }

      const firebaseId = await verifyFirebaseIdTokenServerSide(token);
      if (firebaseId) {
        const allowed = await getAdminEmails();
        return {
          uid: firebaseId.uid,
          email: firebaseId.email,
          isSuperAdmin: isSuperAdminEmailAllowed(firebaseId.email, allowed),
        };
      }
    }
    return null;
  }

  const optionalAuth = async (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ) => {
    req.actor = (await resolveActorFromRequest(req)) || undefined;
    next();
  };

  const requireAuth = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    const actor = await resolveActorFromRequest(req);
    if (!actor) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
      return;
    }
    req.actor = actor;
    next();
  };

  const requireSuperAdmin = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    const actor = await resolveActorFromRequest(req);
    if (!actor) {
      res.status(401).json({ error: 'กรุณายืนยันตัวตน Super Admin ก่อนเข้าถึงข้อมูลนี้' });
      return;
    }
    const allowed = await getAdminEmails();
    const isAdmin =
      actor.isSuperAdmin || isSuperAdminEmailAllowed(actor.email, allowed);
    if (!isAdmin) {
      res.status(403).json({ error: 'สิทธิ์ไม่เพียงพอ: เฉพาะ Super Admin เท่านั้น' });
      return;
    }
    req.actor = { ...actor, isSuperAdmin: true };
    next();
  };

  return { optionalAuth, requireAuth, requireSuperAdmin, resolveActorFromRequest };
}
