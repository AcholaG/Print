import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { cloudflare } from "@/lib/cloudflare";
import * as schema from "./schema";

// Same pattern as Industrial Journal: node-postgres, connecting on first use so the build needs no database.
type Db = NodePgDatabase<typeof schema>;
const g = globalThis as unknown as { printDb?: Db };

function connect(connectionString: string | undefined, max: number): Db {
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return drizzle({ client: new Pool({ connectionString, max, idleTimeoutMillis: 2000 }), schema });
}

// On Cloudflare Workers a connection can't be shared between requests, so each request gets its own.
const perRequest = new WeakMap<object, Db>();

function getDb(): Db {
  const cf = cloudflare();
  if (cf) {
    let db = perRequest.get(cf.ctx);
    if (!db) {
      const env = cf.env as unknown as Record<string, string | undefined>;
      db = connect(process.env.DATABASE_URL ?? env.DATABASE_URL, 1);
      perRequest.set(cf.ctx, db);
    }
    return db;
  }
  g.printDb ??= connect(process.env.DATABASE_URL, 5);
  return g.printDb;
}

export const db = new Proxy({} as Db, { get: (_, key) => Reflect.get(getDb(), key) });
export { schema };
