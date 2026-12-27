/** Opens the database as the server starts, so the first visitor doesn't wait for it. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getDb } = await import("./lib/db");
  // Not awaited: a database problem should show on the page that needs it, not stop the server.
  getDb().catch((e) => console.error("Database not ready:", (e as Error).message));
}
