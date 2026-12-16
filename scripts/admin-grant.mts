// Make an existing login a Printopia admin:  npm run admin:grant -- someone@example.com
// Pass --revoke to remove admin rights. The person must already have signed up.
import pg from "pg";

const email = process.argv.find((a) => a.includes("@"))?.toLowerCase();
const revoke = process.argv.includes("--revoke");
if (!email) throw new Error("Usage: npm run admin:grant -- <email> [--revoke]");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const res = await pool.query("update users set is_admin = $1 where lower(email) = $2 returning email", [!revoke, email]);
await pool.end();
console.log(res.rowCount ? `${revoke ? "Removed admin from" : "Granted admin to"} ${email}.` : `No login with ${email}.`);
