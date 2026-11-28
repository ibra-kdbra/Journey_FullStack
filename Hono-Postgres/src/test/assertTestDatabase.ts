/**
 * @notice Safety guard for the integration suite. The tests truncate the
 * `todos` table, so they must never run against a development or production
 * database. Aborts unless the database name in DATABASE_URL ends in `_test`.
 */
export function assertTestDatabase(url = process.env["DATABASE_URL"]): void {
  let name = "";
  try {
    name = decodeURIComponent(new URL(url ?? "").pathname.replace(/^\//, ""));
  } catch {
    throw new Error("Refusing to run tests: DATABASE_URL is missing or invalid.");
  }
  if (!name.endsWith("_test")) {
    throw new Error(
      `Refusing to run tests: database "${name}" does not end in "_test". ` +
        "Point DATABASE_URL at a dedicated test database.",
    );
  }
}
