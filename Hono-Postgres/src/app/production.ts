/** @notice Same Bun entry as development: Bun serves the default export. */
import app from "./application";
import { Environments } from "@/config";

export default {
  fetch: app.fetch,
  port: Environments.PORT,
};
