// Request guards and small helpers shared by every API route.

import { NextResponse } from "next/server";
import { adminAuth, adminReady, read } from "./firebase-admin";
import crypto from "node:crypto";

export const ok = (data = {}) => NextResponse.json({ ok: true, ...data });
export const fail = (error, status = 400) => NextResponse.json({ error }, { status });

/**
 * Verify the Authorization: Bearer <idToken> header and load the caller.
 * Returns { uid, email, role, profile, authTime } or throws an ApiError.
 *
 * An account still on the password it was given (including the two seeded
 * admins on PASSWORD) may only reach /api/me until it sets its own. Pass
 * { allowPendingPassword: true } for that one route.
 */
export async function caller(request, { allowPendingPassword = false } = {}) {
  if (!adminReady()) throw new ApiError("The portal is not configured yet.", 503);

  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw new ApiError("You are not signed in.", 401);

  let decoded;
  try {
    decoded = await adminAuth().verifyIdToken(token, true);
  } catch {
    throw new ApiError("Your session has expired. Please sign in again.", 401);
  }

  const user = await read(`users/${decoded.uid}`);
  if (!user) throw new ApiError("This account has no access. Ask an administrator.", 403);
  if (user.disabled) throw new ApiError("This account has been disabled.", 403);
  if (user.mustChangePassword && !allowPendingPassword) {
    throw new ApiError("Please change your password before continuing.", 428);
  }

  return {
    uid: decoded.uid,
    email: decoded.email || user.email,
    role: user.role,
    profile: user,
    authTime: decoded.auth_time,
  };
}

/** Same, but refuse anyone outside `roles`. */
export async function callerWithRole(request, ...roles) {
  const c = await caller(request);
  if (!roles.includes(c.role)) throw new ApiError("You do not have access to this.", 403);
  return c;
}

/**
 * The student record a parent's request is about: the account's own student,
 * or one of their approved children when the X-Student-Id header names one.
 */
export async function studentFor(request, me) {
  const id = request.headers.get("x-student-id");
  if (!id || id === me.uid) return me.uid;
  const child = await read(`students/${id}`);
  if (!child || child.parentUid !== me.uid) {
    throw new ApiError("That child is not on your account.", 403);
  }
  return id;
}

export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** Wrap a route handler so thrown errors become clean JSON. */
export function route(handler) {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 500;
      const message =
        err instanceof ApiError ? err.message : "Something went wrong on the server.";
      if (status === 500) console.error(err);
      return fail(message, status);
    }
  };
}

export async function body(request) {
  try {
    return (await request.json()) ?? {};
  } catch {
    return {};
  }
}

export function requireFields(data, fields) {
  const missing = fields.filter((f) => !String(data?.[f] ?? "").trim());
  if (missing.length) throw new ApiError(`Missing: ${missing.join(", ")}.`, 400);
}

// --- Secrets ----------------------------------------------------------------

/** A readable password: 10 chars, no look-alike letters. */
export function generatePassword(length = 10) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(length);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/** A 10-digit result-checker PIN, shown to the student once. */
export function generatePin() {
  return String(crypto.randomInt(0, 1e10)).padStart(10, "0");
}

/** PINs are stored hashed, so a database leak does not expose them. */
const scrypt = (pin, salt) =>
  new Promise((resolve, reject) =>
    // Async, so a burst of PIN checks cannot block the event loop.
    crypto.scrypt(String(pin), salt, 32, (err, key) => (err ? reject(err) : resolve(key)))
  );

export async function hashPin(pin, salt = crypto.randomBytes(16).toString("hex")) {
  const key = await scrypt(pin, salt);
  return { salt, hash: key.toString("hex") };
}

export async function pinMatches(pin, record) {
  if (!record?.salt || !record?.hash) return false;
  const key = await scrypt(pin, record.salt);
  const stored = Buffer.from(record.hash, "hex");
  return key.length === stored.length && crypto.timingSafeEqual(key, stored);
}

export const normaliseEmail = (e) => String(e || "").trim().toLowerCase();

export const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normaliseEmail(e));
