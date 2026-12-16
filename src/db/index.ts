import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Same pattern as Industrial Journal: node-postgres, connecting on first use so the build needs no database.
// When hosting is chosen (Cloudflare Workers needs one connection per request), add it here only.
type Db = NodePgDatabase<typeof schema>;
const g = globalThis as unknown as { printDb?: Db };

function getDb(): Db {
  if (!g.printDb) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    g.printDb = drizzle({ client: new Pool({ connectionString, max: 5, idleTimeoutMillis: 2000 }), schema });
  }
  return g.printDb;
}

export const db = new Proxy({} as Db, { get: (_, key) => Reflect.get(getDb(), key) });
export { schema };
