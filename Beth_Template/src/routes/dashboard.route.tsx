import { Elysia } from "elysia";
import { blankSessionCookie, sessionTokenFromRequest, validateSessionToken } from "../utils/session";
import { dashboardController } from "../controllers/dashboard.controller";

export const dashboardRouter = new Elysia().get("/dashboard", dashboardController, {
  // Anyone without a valid session is sent to the login page.
  beforeHandle: async ({ request }) => {
    const { session } = await validateSessionToken(sessionTokenFromRequest(request));
    if (!session) {
      return new Response(null, {
        status: 302,
        headers: { Location: "/login", "Set-Cookie": blankSessionCookie() },
      });
    }
  },
});
