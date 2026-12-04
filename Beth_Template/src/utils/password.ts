import { scryptSync, timingSafeEqual } from "node:crypto";

// New hashes are argon2id (Bun's built-in implementation, PHC string format).
export const hashPassword = (password: string): Promise<string> =>
  Bun.password.hash(password, { algorithm: "argon2id" });

// Hashes written by Lucia v2 look like `s2:<salt>:<hex>` (or the older
// `<salt>:<hex>` with a smaller block size). They are still accepted so
// existing accounts keep working, and are re-hashed to argon2id on login.
const LEGACY_PARAMS = { N: 16384, p: 1, maxmem: 128 * 1024 * 1024 };

const verifyLegacyScrypt = (password: string, hash: string): boolean => {
  const parts = hash.split(":");
  let salt: string, key: string, r: number;
  if (parts.length === 3 && parts[0] === "s2") {
    [, salt, key] = parts;
    r = 16;
  } else if (parts.length === 2) {
    [salt, key] = parts;
    r = 8;
  } else {
    return false;
  }
  const expected = Buffer.from(key, "hex");
  if (expected.length !== 64) return false;
  const actual = scryptSync(password.normalize("NFKC"), salt, 64, { ...LEGACY_PARAMS, r });
  return timingSafeEqual(actual, expected);
};

export const isLegacyHash = (hash: string): boolean => !hash.startsWith("$argon2");

export const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
  if (hash.startsWith("$argon2")) return Bun.password.verify(password, hash);
  return verifyLegacyScrypt(password, hash);
};
