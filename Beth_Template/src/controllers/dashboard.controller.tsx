import { Context } from "elysia";
import { sessionTokenFromRequest, validateSessionToken } from "../utils/session";
import { Dashboard } from "../views/pages/dashboard";

export const dashboardController = async ({ request }: Context) => {
  const { user } = await validateSessionToken(sessionTokenFromRequest(request));
  if (!user) return new Response(null, { status: 302, headers: { Location: "/login" } });
  return <Dashboard name={user.name} />;
};
