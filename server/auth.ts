import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { UserProfile, UserRole } from '../src/shared/types';
import { SAMPLE_USERS, type StoredUserRecord } from './data';

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const STANDARD_TOKEN_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const REMEMBERED_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const revokedTokenIds = new Set<string>();

interface TokenPayload {
  jti: string;
  sub: string;
  role: UserRole;
  exp: number;
  rememberMe: boolean;
}

export interface AuthenticatedRequest extends Request {
  authUser?: UserProfile;
  authTokenId?: string;
  authExpiresAt?: number;
}

export function verifyPassword(plainText: string, record: StoredUserRecord): boolean {
  const candidate = crypto.scryptSync(plainText, record.passwordSalt, 64);
  const expected = Buffer.from(record.passwordHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function issueSessionToken(
  user: UserProfile,
  options: { rememberMe?: boolean; ttlMs?: number } = {},
): { token: string; expiresAt: number } {
  const rememberMe = Boolean(options.rememberMe);
  const ttlMs =
    typeof options.ttlMs === 'number'
      ? options.ttlMs
      : rememberMe
        ? REMEMBERED_TOKEN_TTL_MS
        : STANDARD_TOKEN_TTL_MS;
  const expiresAt = Date.now() + ttlMs;

  const payload: TokenPayload = {
    jti: crypto.randomUUID(),
    sub: user.id,
    role: user.role,
    exp: expiresAt,
    rememberMe,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt,
  };
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig);
  const sigBufB = Buffer.from(expectedSig);
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as TokenPayload;
    if (!payload.sub || !payload.jti || !payload.exp || payload.exp <= Date.now()) {
      return null;
    }
    if (revokedTokenIds.has(payload.jti)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function revokeSessionToken(jti: string): void {
  revokedTokenIds.add(jti);
}

export function findUserByIdentifier(identifier: string): StoredUserRecord | undefined {
  const normalized = identifier.trim().toLowerCase();
  return SAMPLE_USERS.find(
    (u) =>
      u.profile.employeeOrRollCode.toLowerCase() === normalized ||
      u.profile.email.toLowerCase() === normalized,
  );
}

export function findUserByEmail(email: string): StoredUserRecord | undefined {
  const normalized = email.trim().toLowerCase();
  return SAMPLE_USERS.find((u) => u.profile.email.toLowerCase() === normalized);
}

export function findUserById(id: string): StoredUserRecord | undefined {
  return SAMPLE_USERS.find((u) => u.profile.id === id);
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Authentication required. Please sign in to access this resource.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({
      error: 'SESSION_EXPIRED',
      message: 'Your session has expired or is invalid. Please sign in again.',
    });
    return;
  }

  const userRecord = findUserById(payload.sub);
  if (!userRecord) {
    res.status(401).json({
      error: 'USER_NOT_FOUND',
      message: 'Account associated with this session could not be verified.',
    });
    return;
  }

  req.authUser = userRecord.profile;
  req.authTokenId = payload.jti;
  req.authExpiresAt = payload.exp;
  next();
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Authentication required.',
      });
      return;
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: `Access restricted. Role '${req.authUser.role}' does not have permission for this portal resource.`,
      });
      return;
    }

    next();
  };
}
