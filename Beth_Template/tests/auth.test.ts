import { beforeAll, describe, expect, test } from "bun:test";
import "@kitajs/html/register";
import { readFileSync, readdirSync } from "fs";
import path from "path";

// Use a throwaway in-memory libsql database and fake OAuth credentials, so the
// tests need no network access and no real secrets. These must be set before
// the app modules are imported (lucia.ts/drizzle.ts read them at import time).
process.env.TURSO_DB_URL = ":memory:";
process.env.GITHUB_CLIENT_ID = "test-github-id";
process.env.GITHUB_CLIENT_SECRET = "test-github-secret";
process.env.GOOGLE_CLIENT_ID = "test-google-id";
process.env.GOOGLE_CLIENT_SECRET = "test-google-secret";
process.env.GOOGLE_REDIRECT_URI = "http://localhost:3000/login/google/callback";

const { authRouter } = await import("../src/routes/auth.route");
const { dashboardRouter } = await import("../src/routes/dashboard.route");
const { client, db } = await import("../src/utils/drizzle");
const sessions = await import("../src/utils/session");
const { hashPassword, verifyPassword } = await import("../src/utils/password");
const { session: sessionTable, key: keyTable } = await import("../src/models/db/schema");
const { eq } = await import("drizzle-orm");

const post = (url: string, body: unknown) =>
  authRouter.handle(
    new Request(`http://localhost${url}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

const get = (url: string, cookie?: string) =>
  authRouter.handle(
    new Request(`http://localhost${url}`, cookie ? { headers: { Cookie: cookie } } : undefined),
  );

beforeAll(async () => {
  // Apply every migration in order, the same way `bun run db:migrate` would.
  const dir = path.join(import.meta.dir, "../src/models/db/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    for (const statement of readFileSync(path.join(dir, file), "utf8").split("--> statement-breakpoint")) {
      await client.execute(statement);
    }
  }
});

const validUser = { name: "Ada", email: "ada@example.com", password: "correct-horse" };

describe("POST /register validation", () => {
  test("rejects a password shorter than 8 characters", async () => {
    const res = await post("/register", { ...validUser, password: "short" });
    expect(res.status).toBe(422);
  });

  test("rejects a malformed email", async () => {
    const res = await post("/register", { ...validUser, email: "not-an-email" });
    expect(res.status).toBe(422);
  });

  test("rejects an empty name", async () => {
    const res = await post("/register", { ...validUser, name: "" });
    expect(res.status).toBe(422);
  });

  test("rejects a missing field", async () => {
    const res = await post("/register", { email: validUser.email, password: validUser.password });
    expect(res.status).toBe(422);
  });

  test("rejects an over-long name", async () => {
    const res = await post("/register", { ...validUser, name: "x".repeat(101) });
    expect(res.status).toBe(422);
  });

  test("creates the user, then answers 409 for a duplicate email", async () => {
    const first = await post("/register", validUser);
    expect(first.status).toBe(201);
    const second = await post("/register", validUser);
    expect(second.status).toBe(409);
  });
});

describe("POST /login", () => {
  test("rejects a malformed email and an empty password at the schema", async () => {
    expect((await post("/login", { email: "nope", password: "x" })).status).toBe(422);
    expect((await post("/login", { email: validUser.email, password: "" })).status).toBe(422);
  });

  test("answers 401 for a wrong password and for an unknown user", async () => {
    const wrong = await post("/login", { email: validUser.email, password: "wrong-password" });
    expect(wrong.status).toBe(401);
    const unknown = await post("/login", { email: "ghost@example.com", password: "whatever1" });
    expect(unknown.status).toBe(401);
  });

  test("redirects to /dashboard with a session cookie for valid credentials", async () => {
    const res = await post("/login", { email: validUser.email, password: validUser.password });
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/dashboard");
    expect(res.headers.get("Set-Cookie")).toContain("auth_session=");
  });
});

const tokenFrom = (res: Response) => /auth_session=([^;]+)/.exec(res.headers.get("Set-Cookie") ?? "")![1];

describe("sessions", () => {
  test("the cookie holds a token and the database only its SHA-256 hash", async () => {
    const res = await post("/login", { email: validUser.email, password: validUser.password });
    const token = tokenFrom(res);
    expect(token).toMatch(/^[a-z2-7]{32}$/);
    const rows = await db.select().from(sessionTable).where(eq(sessionTable.id, sessions.sessionIdFromToken(token)));
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toMatch(/^[0-9a-f]{64}$/);
    const raw = await db.select().from(sessionTable).where(eq(sessionTable.id, token));
    expect(raw).toHaveLength(0);
  });

  test("session cookies are HttpOnly and SameSite=Lax", async () => {
    const res = await post("/login", { email: validUser.email, password: validUser.password });
    const cookie = res.headers.get("Set-Cookie")!;
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
  });

  test("validateSessionToken accepts a fresh token and rejects unknown ones", async () => {
    const token = tokenFrom(await post("/login", { email: validUser.email, password: validUser.password }));
    const ok = await sessions.validateSessionToken(token);
    expect(ok.user?.name).toBe("Ada");
    expect((await sessions.validateSessionToken("not-a-real-token")).session).toBeNull();
    expect((await sessions.validateSessionToken(undefined)).session).toBeNull();
  });

  test("an expired session is rejected and deleted", async () => {
    const token = tokenFrom(await post("/login", { email: validUser.email, password: validUser.password }));
    const id = sessions.sessionIdFromToken(token);
    await db.update(sessionTable).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(sessionTable.id, id));
    expect((await sessions.validateSessionToken(token)).session).toBeNull();
    expect(await db.select().from(sessionTable).where(eq(sessionTable.id, id))).toHaveLength(0);
  });

  test("a session in the second half of its life is extended (sliding expiry)", async () => {
    const token = tokenFrom(await post("/login", { email: validUser.email, password: validUser.password }));
    const id = sessions.sessionIdFromToken(token);
    const soon = new Date(Date.now() + 60_000);
    await db.update(sessionTable).set({ expiresAt: soon }).where(eq(sessionTable.id, id));
    const { session } = await sessions.validateSessionToken(token);
    expect(session!.expiresAt.getTime()).toBeGreaterThan(Date.now() + sessions.SESSION_LIFETIME_MS - 60_000);
    const [row] = await db.select().from(sessionTable).where(eq(sessionTable.id, id));
    expect(row.expiresAt.getTime()).toBe(session!.expiresAt.getTime());
  });

  test("a young session keeps its expiry", async () => {
    const token = tokenFrom(await post("/login", { email: validUser.email, password: validUser.password }));
    const id = sessions.sessionIdFromToken(token);
    const [before] = await db.select().from(sessionTable).where(eq(sessionTable.id, id));
    await sessions.validateSessionToken(token);
    const [after] = await db.select().from(sessionTable).where(eq(sessionTable.id, id));
    expect(after.expiresAt.getTime()).toBe(before.expiresAt.getTime());
  });

  test("tokens are unique", () => {
    expect(new Set(Array.from({ length: 50 }, sessions.generateSessionToken)).size).toBe(50);
  });
});

describe("dashboard and logout", () => {
  const dash = (cookie?: string) =>
    dashboardRouter.handle(
      new Request("http://localhost/dashboard", cookie ? { headers: { Cookie: cookie } } : undefined),
    );

  test("redirects to /login without a cookie or with a bogus one", async () => {
    for (const res of [await dash(), await dash("auth_session=bogus")]) {
      expect(res.status).toBe(302);
      expect(res.headers.get("Location")).toBe("/login");
    }
  });

  test("renders for a valid session, and logout invalidates it", async () => {
    const token = tokenFrom(await post("/login", { email: validUser.email, password: validUser.password }));
    const cookie = `auth_session=${token}`;
    const page = await dash(cookie);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("Ada");

    const out = await authRouter.handle(
      new Request("http://localhost/logout", { method: "POST", headers: { Cookie: cookie } }),
    );
    expect(out.status).toBe(302);
    expect(out.headers.get("Location")).toBe("/login");
    expect(out.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect((await dash(cookie)).status).toBe(302);
  });
});

describe("passwords", () => {
  test("new passwords are stored as argon2id, never plain text", async () => {
    const [row] = await db.select().from(keyTable).where(eq(keyTable.id, `email:${validUser.email}`));
    expect(row.hashedPassword).toStartWith("$argon2id$");
    expect(row.hashedPassword).not.toContain(validUser.password);
    expect(await verifyPassword(validUser.password, row.hashedPassword!)).toBe(true);
    expect(await verifyPassword("wrong", row.hashedPassword!)).toBe(false);
  });

  // Produced by lucia@2.7.4 generateScryptHash("legacy-password-1").
  const legacy =
    "s2:rk5b57u5usbmng4e:aaaeffd05e0e9da4cb25bf465a634cdb45c772cd23725df38cb944dddb05d02c656afda91d0b2e281eb79e2ad2c4a962d8399e2ad4025867515791cbe2e68238";

  test("hashes written by Lucia v2 still verify", async () => {
    expect(await verifyPassword("legacy-password-1", legacy)).toBe(true);
    expect(await verifyPassword("legacy-password-2", legacy)).toBe(false);
  });

  test("a legacy account can log in and its hash is upgraded to argon2id", async () => {
    await client.execute("INSERT INTO user (id, name) VALUES ('legacy-user', 'Old Timer')");
    await client.execute({
      sql: "INSERT INTO user_key (id, user_id, hashed_password) VALUES ('email:old@example.com', 'legacy-user', ?)",
      args: [legacy],
    });
    const bad = await post("/login", { email: "old@example.com", password: "legacy-password-2" });
    expect(bad.status).toBe(401);
    const good = await post("/login", { email: "old@example.com", password: "legacy-password-1" });
    expect(good.status).toBe(302);
    const [row] = await db.select().from(keyTable).where(eq(keyTable.id, "email:old@example.com"));
    expect(row.hashedPassword).toStartWith("$argon2id$");
    expect((await post("/login", { email: "old@example.com", password: "legacy-password-1" })).status).toBe(302);
  });

  test("hashPassword salts every hash", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });
});

describe("OAuth login redirects", () => {
  test("GitHub sets a state cookie and redirects with the same state", async () => {
    const res = await get("/login/github");
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("Location")!);
    expect(location.origin + location.pathname).toBe("https://github.com/login/oauth/authorize");
    const cookie = res.headers.get("Set-Cookie")!;
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain(`github_oauth_state=${location.searchParams.get("state")}`);
  });

  test("Google sets state and PKCE verifier cookies and sends a code challenge", async () => {
    const res = await get("/login/google");
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("Location")!);
    expect(location.host).toBe("accounts.google.com");
    expect(location.searchParams.get("code_challenge_method")).toBe("S256");
    const cookies = res.headers.getSetCookie().join("\n");
    expect(cookies).toContain(`google_oauth_state=${location.searchParams.get("state")}`);
    expect(cookies).toContain("google_code_verifier=");
  });

  test("the Google callback also needs the PKCE verifier cookie", async () => {
    const res = await get("/login/google/callback?state=s&code=c", "google_oauth_state=s");
    expect(res.status).toBe(400);
  });
});

describe.each([
  ["github", "/login/github/callback"],
  ["google", "/login/google/callback"],
])("OAuth state check (%s)", (provider, callback) => {
  const cookieName = `${provider}_oauth_state`;

  test("rejects a callback with no state cookie", async () => {
    expect((await get(`${callback}?state=abc&code=xyz`)).status).toBe(400);
  });

  test("rejects a callback whose state does not match the cookie", async () => {
    const res = await get(`${callback}?state=attacker&code=xyz`, `${cookieName}=expected`);
    expect(res.status).toBe(400);
  });

  test("rejects a callback with no state or no code", async () => {
    expect((await get(`${callback}?code=xyz`, `${cookieName}=expected`)).status).toBe(400);
    expect((await get(`${callback}?state=expected`, `${cookieName}=expected`)).status).toBe(400);
  });
});

describe("the register form", () => {
  test("posts to a route that exists and registers a user", async () => {
    const { Register } = await import("../src/views/pages/register");
    const page = await get("/register");
    expect(page.status).toBe(200);
    const html = String(await Register());
    const target = html.match(/hx-post="([^"]+)"/)?.[1];
    expect(target).toBe("/register");
    // htmx submits the form urlencoded, not as JSON.
    const res = await authRouter.handle(
      new Request(`http://localhost${target}`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ name: "Form", email: "form@example.com", password: "correct-horse" }),
      }),
    );
    expect(res.status).toBe(201);
  });
});
