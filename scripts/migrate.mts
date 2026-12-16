// Apply the migrations in drizzle/ to DATABASE_URL.
// MIGRATE_OVER_HTTP=1 uses Neon's HTTPS SQL endpoint instead of a Postgres connection, for networks where port 5432
// is blocked. Both record progress in the same drizzle migrations table, so either can be used at any time.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
if (process.env.MIGRATE_OVER_HTTP === "1") {
  const { neon } = await import("@neondatabase/serverless");
  const { drizzle: drizzleHttp } = await import("drizzle-orm/neon-http");
  const { migrate: migrateHttp } = await import("drizzle-orm/neon-http/migrator");
  await migrateHttp(drizzleHttp({ client: neon(url) }), { migrationsFolder: "drizzle" });
} else {
  const pool = new Pool({ connectionString: url });
  await migrate(drizzle({ client: pool }), { migrationsFolder: "drizzle" });
  await pool.end();
}
console.log("Migrations applied.");
