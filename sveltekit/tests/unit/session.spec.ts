import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { eq } from 'drizzle-orm';
import * as schema from '../../src/lib/db/models/index';

const { db } = vi.hoisted(() => ({ db: {} as { d?: unknown } }));

vi.mock('$lib/server/database', async () => {
  const { createClient } = await import('@libsql/client');
  const { drizzle } = await import('drizzle-orm/libsql');
  const s = await import('../../src/lib/db/models/index');
  const c = createClient({ url: ':memory:' });
  const d = drizzle(c, { schema: s, casing: 'snake_case' });
  db.d = d;
  return { default: d, client: c };
});
vi.mock('$app/server', () => ({ getRequestEvent: vi.fn() }));

import {
  createSession,
  generateSessionToken,
  invalidateSession,
  invalidateUserSessions,
  validateSessionToken
} from '../../src/lib/server/auth';

const d = () => db.d as ReturnType<typeof drizzle<typeof schema>>;
const DAY = 1000 * 60 * 60 * 24;

async function sessionRow(id: string) {
  const [row] = await d().select().from(schema.Session).where(eq(schema.Session.id, id));
  return row;
}

beforeAll(async () => {
  await migrate(d(), { migrationsFolder: 'src/lib/db/migrations' });
});

beforeEach(async () => {
  await d().delete(schema.Session);
  await d().delete(schema.User);
  await d()
    .insert(schema.User)
    .values({ id: 1, email: 'a@example.com', firstName: 'A', lastName: 'A', hashedPassword: 'secret-hash' });
});

describe('validateSessionToken', () => {
  it('returns the user and session for a valid token, without credentials', async () => {
    const token = generateSessionToken();
    const created = await createSession(token, 1);
    const result = await validateSessionToken(token);
    expect(result.session?.id).toBe(created.id);
    expect(result.user?.email).toBe('a@example.com');
    expect(result.user).not.toHaveProperty('hashedPassword');
  });

  it('stores only a hash of the token', async () => {
    const token = generateSessionToken();
    const created = await createSession(token, 1);
    expect(created.id).not.toBe(token);
    expect(await sessionRow(token)).toBeUndefined();
  });

  it('rejects an unknown token', async () => {
    expect(await validateSessionToken('nope')).toEqual({ session: null, user: null });
  });

  it('rejects and deletes an expired session', async () => {
    const token = generateSessionToken();
    const { id } = await createSession(token, 1);
    await d()
      .update(schema.Session)
      .set({ expiresAt: Date.now() - 1000 })
      .where(eq(schema.Session.id, id));
    expect(await validateSessionToken(token)).toEqual({ session: null, user: null });
    expect(await sessionRow(id)).toBeUndefined();
  });

  it('renews a session within 15 days of expiry but leaves a fresh one alone', async () => {
    const token = generateSessionToken();
    const { id } = await createSession(token, 1);

    const fresh = (await sessionRow(id)).expiresAt;
    await validateSessionToken(token);
    expect((await sessionRow(id)).expiresAt).toBe(fresh);

    await d()
      .update(schema.Session)
      .set({ expiresAt: Date.now() + DAY * 5 })
      .where(eq(schema.Session.id, id));
    await validateSessionToken(token);
    expect((await sessionRow(id)).expiresAt).toBeGreaterThan(Date.now() + DAY * 29);
  });
});

describe('session invalidation', () => {
  it('invalidateSession removes one session; invalidateUserSessions removes all of a user', async () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();
    const s1 = await createSession(t1, 1);
    await createSession(t2, 1);
    await invalidateSession(s1.id);
    expect((await validateSessionToken(t1)).user).toBeNull();
    expect((await validateSessionToken(t2)).user).not.toBeNull();
    await invalidateUserSessions(1);
    expect((await validateSessionToken(t2)).user).toBeNull();
  });
});
