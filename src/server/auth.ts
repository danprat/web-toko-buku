// Auth ringan: email+password (PBKDF2 via Web Crypto, Workers-native) + session
// opaque token di D1 (hanya hash SHA-256 yang disimpan) + cookie HttpOnly.
// CSRF sudah ditangani createCsrfMiddleware di src/start.ts untuk semua server fn.

import { deleteCookie, getCookie, getRequestUrl, setCookie } from "@tanstack/react-start/server";
import { and, eq, gt } from "drizzle-orm";
import { getDb, type Db } from "./db";
import { sessions, users } from "./schema";

export const SESSION_COOKIE = "rn_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
const PBKDF2_ITERATIONS = 100_000;

export type SessionUser = {
  id: string;
  nama: string;
  email: string;
  phone: string | null;
  role: "pembaca" | "penulis" | "admin";
  isAuthor: boolean;
  isAdmin: boolean;
};

// ---------- password hashing ----------

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

const fromB64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

async function deriveBits(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await deriveBits(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(bits)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterRaw, saltB64, hashB64] = stored.split("$");
  if (scheme !== "pbkdf2" || !iterRaw || !saltB64 || !hashB64) return false;
  const iterations = Number.parseInt(iterRaw, 10);
  if (!Number.isFinite(iterations) || iterations < 1) return false;
  const candidate = await deriveBits(password, fromB64(saltB64), iterations);
  const expected = fromB64(hashB64);
  if (candidate.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) diff |= candidate[i]! ^ expected[i]!;
  return diff === 0;
}

// ---------- session helpers ----------

export const sha256Hex = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
};

export async function createSession(db: Db, userId: string): Promise<string> {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = Array.from(tokenBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  await db.insert(sessions).values({
    userId,
    tokenHash: await sha256Hex(token),
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

export async function deleteSessionByToken(db: Db, token: string): Promise<void> {
  if (!token) return;
  await db.delete(sessions).where(eq(sessions.tokenHash, await sha256Hex(token)));
}

export function setSessionCookie(token: string) {
  const url = getRequestUrl();
  setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: url.protocol === "https:",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = getCookie(SESSION_COOKIE);
  if (!token) return null;
  const db = await getDb();
  const rows = await db
    .select({
      id: users.id,
      nama: users.nama,
      email: users.email,
      phone: users.phone,
      role: users.role,
      isAuthor: users.isAuthor,
      isAdmin: users.isAdmin,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.tokenHash, await sha256Hex(token)),
        gt(sessions.expiresAt, Date.now()),
        eq(users.isActive, true),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Anda harus masuk terlebih dahulu.");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (!user.isAdmin) throw new Error("Akses khusus admin.");
  return user;
}
