/**
 * Base URLs used by the demos. Override them with Vite env vars (see .env.example).
 * The localhost defaults are placeholders: there is no backend in this repo.
 */
const trim = (url: string) => url.replace(/\/+$/, "");

export const FAKESTORE_API_URL = trim(
  import.meta.env.VITE_FAKESTORE_API_URL ?? "https://fakestoreapi.com",
);
export const AUTH_API_URL = trim(
  import.meta.env.VITE_AUTH_API_URL ?? "http://localhost:3000",
);
export const PROFILE_API_URL = trim(
  import.meta.env.VITE_PROFILE_API_URL ?? "http://localhost:9000",
);
export const FEEDBACK_API_URL = trim(
  import.meta.env.VITE_FEEDBACK_API_URL ?? "http://localhost:9000/feedback",
);
