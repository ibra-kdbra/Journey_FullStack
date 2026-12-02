import { beforeAll, describe, expect, test } from "bun:test";
import "@kitajs/html/register";
import { readFileSync } from "fs";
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
const { client } = await import("../src/utils/drizzle");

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
  const sql = readFileSync(
    path.join(import.meta.dir, "../src/models/db/migrations/0000_classy_trish_tilby.sql"),
    "utf8",
  );
  for (const statement of sql.split("--> statement-breakpoint")) {
    await client.execute(statement);
  }
});

const validUser = { name: "Ada", email: "ada@example.com", password: "correct-horse" };

describe("POST /register validation", () => {
  test("rejects a password shorter than 8 characters", async () => {
    const res = await post("/register", { ...validUser, password: "short" });
    expect(res.status).toBe(400);
  });

  test("rejects a malformed email", async () => {
    const res = await post("/register", { ...validUser, email: "not-an-email" });
    expect(res.status).toBe(400);
  });

  test("rejects an empty name", async () => {
    const res = await post("/register", { ...validUser, name: "" });
    expect(res.status).toBe(400);
  });

  test("rejects a missing field", async () => {
    const res = await post("/register", { email: validUser.email, password: validUser.password });
    expect(res.status).toBe(400);
  });

  test("rejects an over-long name", async () => {
    const res = await post("/register", { ...validUser, name: "x".repeat(101) });
    expect(res.status).toBe(400);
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
    expect((await post("/login", { email: "nope", password: "x" })).status).toBe(400);
    expect((await post("/login", { email: validUser.email, password: "" })).status).toBe(400);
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
