import { eq } from "drizzle-orm";
import { db } from "../utils/drizzle";
import { key, user } from "./db/schema";

export class DuplicateKeyError extends Error {}

export const findKey = async (keyId: string) => {
  const rows = await db.select().from(key).where(eq(key.id, keyId));
  return rows[0] ?? null;
};

// Creates a user together with the key (login method) that identifies it.
// Not wrapped in a transaction (libsql's in-memory test database gives a
// transaction its own connection); the user row is removed again if the key
// cannot be stored, e.g. because the key id is already taken.
export const createUserWithKey = async (opts: {
  name: string;
  keyId: string;
  hashedPassword?: string | null;
}): Promise<string> => {
  const userId = crypto.randomUUID();
  await db.insert(user).values({ id: userId, name: opts.name });
  try {
    await db.insert(key).values({ id: opts.keyId, userId, hashedPassword: opts.hashedPassword ?? null });
  } catch (error) {
    await db.delete(user).where(eq(user.id, userId));
    if (await findKey(opts.keyId)) throw new DuplicateKeyError(opts.keyId);
    throw error;
  }
  return userId;
};

export const setHashedPassword = async (keyId: string, hashedPassword: string) => {
  await db.update(key).set({ hashedPassword }).where(eq(key.id, keyId));
};
