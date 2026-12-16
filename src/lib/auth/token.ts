import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** A random URL-safe token; only its SHA-256 hash is stored. */
export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");
