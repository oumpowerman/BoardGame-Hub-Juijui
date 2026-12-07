import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  ActorContext,
  PRIMARY_SUPER_ADMIN_EMAIL,
  normalizeEmail,
} from './types.ts';

function resolveSessionSigningSecret(): string {
  if (process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.trim().length >= 16) {
    return process.env.ADMIN_SESSION_SECRET.trim();
  }
  const secretFile = path.resolve(process.cwd(), '.enterprise-session.secret');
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

interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
}

const verifiedFirebaseTokenCache = new Map<
  string,
  { identity: VerifiedFirebaseIdentity; expMs: number }
>();

/**
 * Verifies a Firebase Auth ID Token server-side using Firebase Identity Toolkit lookup
 * against the configured project API key. Never trusts unsigned client JWT claims.
 */
export async function verifyFirebaseIdTokenServerSide(
  idToken: string
): Promise<VerifiedFirebaseIdentity | null> {
  const clean = idToken.trim();
  if (!clean || clean.length < 40) return null;

  const cached = verifiedFirebaseTokenCache.get(clean);
  if (cached && cached.expMs > Date.now()) {
    return cached.identity;
  }

  const apiKey = firebaseConfig?.apiKey;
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

    const identity: VerifiedFirebaseIdentity = {
      uid: user.localId,
      email: normalizeEmail(user.email),
    };
    if (verifiedFirebaseTokenCache.size > 500) {
      verifiedFirebaseTokenCache.clear();
    }
    verifiedFirebaseTokenCache.set(clean, {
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
