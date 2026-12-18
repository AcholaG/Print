// Create a super admin login with a temporary password:  npm run admin:create -- someone@example.com ["Name"]
// The temporary password is printed once. On first sign-in the person must choose their own (must_change_password).
// The login gets a private individual account ("Printopia Admin"), which is not listed in the directory.
// Set MIGRATE_OVER_HTTP=1 to use Neon's HTTPS SQL endpoint where port 5432 is blocked.
import { randomBytes } from "node:crypto";
import { hashPassword } from "../src/lib/auth/password";

const email = process.argv.find((a) => a.includes("@"))?.trim().toLowerCase();
const name = process.argv.slice(2).find((a) => !a.includes("@") && !a.startsWith("-")) ?? "Printopia Admin";
if (!email) throw new Error('Usage: npm run admin:create -- <email> ["Name"]');
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// Readable but strong: 4 groups of 5 from an alphabet without look-alike characters.
const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
const temp = Array.from({ length: 4 }, () => Array.from(randomBytes(5), (b) => alphabet[b % alphabet.length]).join("")).join("-");
const hash = await hashPassword(temp);
const slug = `printopia-admin-${randomBytes(3).toString("hex")}`;

// One statement: user, organization and owner membership together, only if the email is new.
const text = `with u as (
    insert into users (email, name, password_hash, is_admin, must_change_password, email_verified_at)
    select $1, $2, $3, true, true, now() where not exists (select 1 from users where lower(email) = $1)
    returning id),
  o as (insert into organizations (slug, kind, name, location, description)
    select $4, 'individual', 'Printopia Admin', 'Nairobi, Kenya', 'Printopia staff account.' from u returning id)
  insert into memberships (org_id, user_id, role) select o.id, u.id, 'owner' from o, u returning user_id`;
const params = [email, name, hash, slug];

let created: number;
if (process.env.MIGRATE_OVER_HTTP === "1") {
  const { neon } = await import("@neondatabase/serverless");
  created = (await neon(url).query(text, params)).length;
} else {
  const { default: pg } = await import("pg");
  const pool = new pg.Pool({ connectionString: url });
  created = (await pool.query(text, params)).rowCount ?? 0;
  await pool.end();
}
if (!created) console.log(`${email} already has a login. Use npm run admin:grant -- ${email} instead.`);
else console.log(`Created super admin ${email}.\nTemporary password (shown once): ${temp}\nThey must choose a new password when they first sign in.`);
