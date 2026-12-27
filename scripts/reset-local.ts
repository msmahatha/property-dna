import { rmSync } from "node:fs";
import { env } from "../src/lib/env";
/** Deletes the embedded demo database and local uploads. Never touches DATABASE_URL. */
if (env().DATABASE_URL) { console.error("DATABASE_URL is set. This command only clears the local demo database."); process.exit(1); }
for (const d of [env().LOCAL_DB_DIR, env().LOCAL_FILES_DIR]) rmSync(d, { recursive: true, force: true });
console.log("Local demo data cleared. Stop the app first if it is running, then start it again.");
