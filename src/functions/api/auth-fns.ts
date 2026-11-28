// Modul RPC auth — diimpor client (guard, halaman login/daftar, shell).
// Aturan plugin import-protection: file ini HANYA boleh mengekspor createServerFn.
// Helper internal session ada di src/server/auth.ts.

import { createServerFn } from "@tanstack/react-start";
import { deleteCookie, getCookie, getRequestUrl, setCookie } from "@tanstack/react-start/server";
import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../../server/db";
import { sessions, users } from "../../server/schema";
import { SESSION_COOKIE, createSession, hashPassword, verifyPassword } from "../../server/auth";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const sha256Hex = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
};

function setSessionCookie(token: string) {
  const url = getRequestUrl();
  setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: url.protocol === "https:",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

const registerSchema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter"),
  email: z.string().trim().toLowerCase().email("Email tidak valid"),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(8, "Password minimal 8 karakter"),
});

export const register = createServerFn({ method: "POST" })
  .validator((input: unknown) => registerSchema.parse(input))
  .handler(async ({ data }) => {
    const db = await getDb();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, data.email))
      .limit(1);
    if (existing.length > 0) {
      return { ok: false as const, message: "Email sudah terdaftar." };
    }
    const [user] = await db
      .insert(users)
      .values({
        nama: data.nama,
        email: data.email,
        phone: data.phone || null,
        passwordHash: await hashPassword(data.password),
        role: "pembaca",
        emailVerifiedAt: Date.now(),
      })
      .returning({ id: users.id, nama: users.nama, email: users.email });
    if (!user) throw new Error("Gagal membuat akun.");
    const token = await createSession(db, user.id);
    setSessionCookie(token);
    return {
      ok: true as const,
      user: { ...user, role: "pembaca" as const, isAuthor: false, isAdmin: false, phone: null },
    };
  });

const loginSchema = z.object({
  email: z.string().trim().toLowerCase(),
  password: z.string(),
});

export const login = createServerFn({ method: "POST" })
  .validator((input: unknown) => loginSchema.parse(input))
  .handler(async ({ data }) => {
    const db = await getDb();
    const [user] = await db.select().from(users).where(eq(users.email, data.email)).limit(1);
    if (!user || !(await verifyPassword(data.password, user.passwordHash))) {
      return { ok: false as const, message: "Email atau password salah." };
    }
    if (!user.isActive) {
      return { ok: false as const, message: "Akun dinonaktifkan. Hubungi admin." };
    }
    const token = await createSession(db, user.id);
    setSessionCookie(token);
    return {
      ok: true as const,
      user: {
        id: user.id,
        nama: user.nama,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isAuthor: user.isAuthor,
        isAdmin: user.isAdmin,
      },
    };
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  const token = getCookie(SESSION_COOKIE);
  if (token) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.tokenHash, await sha256Hex(token)));
  }
  deleteCookie(SESSION_COOKIE, { path: "/" });
  return { ok: true as const };
});

export const getSessionUser = createServerFn({ method: "GET" }).handler(async () => {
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
});
