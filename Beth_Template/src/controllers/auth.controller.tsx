import { Context, t } from "elysia";
import { generateCodeVerifier, generateState, decodeIdToken, OAuth2RequestError, ArcticFetchError } from "arctic";
import { githubAuth, googleAuth } from "../utils/oauth";
import { hashPassword, isLegacyHash, verifyPassword } from "../utils/password";
import {
  blankSessionCookie,
  createSession,
  generateSessionToken,
  invalidateSession,
  parseCookies,
  serializeCookie,
  sessionCookie,
  sessionIdFromToken,
  sessionTokenFromRequest,
} from "../utils/session";
import { createUserWithKey, DuplicateKeyError, findKey, setHashedPassword } from "../models/account";

export const loginBodySchema = t.Object({
  email: t.String({ format: "email", maxLength: 254 }),
  password: t.String({ minLength: 1, maxLength: 255 }),
});

export const signupBodySchema = t.Object({
  name: t.String({ minLength: 1, maxLength: 100 }),
  email: t.String({ format: "email", maxLength: 254 }),
  password: t.String({ minLength: 8, maxLength: 255 }),
});

type LoginBody = typeof loginBodySchema.static;
type SignupBody = typeof signupBodySchema.static;

// Hash checked against when the account does not exist, so that an unknown
// email costs the same as a wrong password.
const DUMMY_HASH_PROMISE = hashPassword("dummy-password-for-timing");

const redirectWithSession = async (userId: string, location = "/dashboard") => {
  const token = generateSessionToken();
  const created = await createSession(token, userId);
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      "Set-Cookie": sessionCookie(token, created.expiresAt),
    },
  });
};

export const credentialsLoginController = async ({ body, set }: Context) => {
  const { email, password } = body as LoginBody;
  const keyId = `email:${email}`;

  try {
    const stored = await findKey(keyId);
    if (!stored || !stored.hashedPassword) {
      await verifyPassword(password, await DUMMY_HASH_PROMISE);
      throw new Error("invalid credentials");
    }
    if (!(await verifyPassword(password, stored.hashedPassword))) throw new Error("invalid credentials");
    if (isLegacyHash(stored.hashedPassword)) {
      await setHashedPassword(keyId, await hashPassword(password));
    }
    return await redirectWithSession(stored.userId);
  } catch (error) {
    set.status = 401;
    return "Login failed";
  }
};

export const credentialsSignupController = async ({ body, set }: Context) => {
  const { email, password, name } = body as SignupBody;
  try {
    await createUserWithKey({
      name,
      keyId: `email:${email}`,
      hashedPassword: await hashPassword(password),
    });
    set.status = 201;
    return "Register success";
  } catch (e) {
    if (e instanceof DuplicateKeyError) {
      set.status = 409;
      return "Register failed, email already exists";
    }
    console.error("Register failed:", e instanceof Error ? e.message : "unknown error");
    set.status = 500;
    return "Register failed";
  }
};

export const logoutController = async ({ request }: Context) => {
  const token = sessionTokenFromRequest(request);
  if (token) await invalidateSession(sessionIdFromToken(token));
  return new Response(null, {
    status: 302,
    headers: { Location: "/login", "Set-Cookie": blankSessionCookie() },
  });
};

// ---- OAuth ------------------------------------------------------------------

const oauthCookie = (name: string, value: string) => serializeCookie(name, value, { maxAge: 60 * 10 });

const redirectToProvider = (url: URL, cookies: string[]) => {
  const headers = new Headers({ Location: url.toString() });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
};

export const githubLoginController = async () => {
  const state = generateState();
  const url = githubAuth.createAuthorizationURL(state, ["read:user"]);
  return redirectToProvider(url, [oauthCookie("github_oauth_state", state)]);
};

export const googleLoginController = async () => {
  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  const url = googleAuth.createAuthorizationURL(state, codeVerifier, ["openid", "profile"]);
  return redirectToProvider(url, [
    oauthCookie("google_oauth_state", state),
    oauthCookie("google_code_verifier", codeVerifier),
  ]);
};

// Finds the user behind an OAuth identity, creating one on first login.
const userForOAuthIdentity = async (keyId: string, name: string): Promise<string> => {
  const existing = await findKey(keyId);
  if (existing) return existing.userId;
  try {
    return await createUserWithKey({ name, keyId });
  } catch (e) {
    // two first-time callbacks racing each other
    const raced = await findKey(keyId);
    if (raced) return raced.userId;
    throw e;
  }
};

const oauthFailure = (e: unknown) => {
  if (e instanceof OAuth2RequestError || e instanceof ArcticFetchError) {
    // invalid code or unreachable provider
    return new Response(null, { status: 400 });
  }
  return new Response(null, { status: 500 });
};

export const githubLoginCallbackController = async ({ request }: Context) => {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const storedState = cookies.github_oauth_state;
  const url = new URL(request.url);
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  // validate state (CSRF protection)
  if (!storedState || !state || storedState !== state || !code) {
    return new Response(null, { status: 400 });
  }
  try {
    const tokens = await githubAuth.validateAuthorizationCode(code);
    const res = await fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${tokens.accessToken()}`, "User-Agent": "beth-template" },
    });
    if (!res.ok) return new Response(null, { status: 400 });
    const githubUser = (await res.json()) as { id: number; login: string };
    const userId = await userForOAuthIdentity(`github:${githubUser.id}`, githubUser.login);
    return await redirectWithSession(userId);
  } catch (e) {
    return oauthFailure(e);
  }
};

export const googleLoginCallbackController = async ({ request }: Context) => {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const storedState = cookies.google_oauth_state;
  const codeVerifier = cookies.google_code_verifier;
  const url = new URL(request.url);
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  // validate state (CSRF protection)
  if (!storedState || !codeVerifier || !state || storedState !== state || !code) {
    return new Response(null, { status: 400 });
  }
  try {
    const tokens = await googleAuth.validateAuthorizationCode(code, codeVerifier);
    const claims = decodeIdToken(tokens.idToken()) as { sub: string; name?: string };
    const userId = await userForOAuthIdentity(`google:${claims.sub}`, claims.name ?? "Google user");
    return await redirectWithSession(userId);
  } catch (e) {
    return oauthFailure(e);
  }
};
