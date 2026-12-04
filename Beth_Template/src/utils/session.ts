import { sha256 } from "@oslojs/crypto/sha2";
import { encodeBase32LowerCaseNoPadding, encodeHexLowerCase } from "@oslojs/encoding";
import { eq } from "drizzle-orm";
import { db } from "./drizzle";
import { isProduction } from "./env";
import { session, user } from "../models/db/schema";

export const SESSION_COOKIE = "auth_session";

const DAY_MS = 1000 * 60 * 60 * 24;
export const SESSION_LIFETIME_MS = 30 * DAY_MS;
// A session with less than this left is pushed out to a full lifetime again.
export const SESSION_REFRESH_MS = 15 * DAY_MS;

export type Session = typeof session.$inferSelect;
export type User = typeof user.$inferSelect;
export type SessionValidationResult = { session: Session; user: User } | { session: null; user: null };

// 160 bits from the CSPRNG, base32 encoded. This is what goes in the cookie.
export const generateSessionToken = (): string => {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return encodeBase32LowerCaseNoPadding(bytes);
};

export const sessionIdFromToken = (token: string): string =>
  encodeHexLowerCase(sha256(new TextEncoder().encode(token)));

export const createSession = async (token: string, userId: string): Promise<Session> => {
  const created: Session = {
    id: sessionIdFromToken(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_LIFETIME_MS),
  };
  await db.insert(session).values(created);
  return created;
};

export const validateSessionToken = async (token: string | undefined | null): Promise<SessionValidationResult> => {
  if (!token) return { session: null, user: null };
  const sessionId = sessionIdFromToken(token);
  const rows = await db
    .select({ session, user })
    .from(session)
    .innerJoin(user, eq(session.userId, user.id))
    .where(eq(session.id, sessionId));
  if (rows.length === 0) return { session: null, user: null };
  const { session: found, user: owner } = rows[0];

  if (Date.now() >= found.expiresAt.getTime()) {
    await db.delete(session).where(eq(session.id, sessionId));
    return { session: null, user: null };
  }
  // Sliding expiry.
  if (Date.now() >= found.expiresAt.getTime() - SESSION_REFRESH_MS) {
    found.expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
    await db.update(session).set({ expiresAt: found.expiresAt }).where(eq(session.id, sessionId));
  }
  return { session: found, user: owner };
};

export const invalidateSession = async (sessionId: string): Promise<void> => {
  await db.delete(session).where(eq(session.id, sessionId));
};

export const invalidateAllUserSessions = async (userId: string): Promise<void> => {
  await db.delete(session).where(eq(session.userId, userId));
};

// ---- cookies ----------------------------------------------------------------

export const parseCookies = (header: string | null | undefined): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const name = part.slice(0, i).trim();
    if (!name || name in out) continue;
    try {
      out[name] = decodeURIComponent(part.slice(i + 1).trim());
    } catch {
      // ignore malformed values
    }
  }
  return out;
};

export const serializeCookie = (
  name: string,
  value: string,
  opts: { maxAge?: number; expires?: Date } = {},
): string => {
  let c = `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax`;
  if (opts.maxAge !== undefined) c += `; Max-Age=${opts.maxAge}`;
  if (opts.expires) c += `; Expires=${opts.expires.toUTCString()}`;
  if (isProduction) c += "; Secure";
  return c;
};

export const sessionCookie = (token: string, expiresAt: Date): string =>
  serializeCookie(SESSION_COOKIE, token, { expires: expiresAt });

export const blankSessionCookie = (): string => serializeCookie(SESSION_COOKIE, "", { maxAge: 0 });

export const sessionTokenFromRequest = (request: Request): string | undefined =>
  parseCookies(request.headers.get("Cookie"))[SESSION_COOKIE];
