// Firebase Admin SDK — server only. Never imported into a client component.
//
// Everything that must not be forgeable happens here: creating accounts,
// reading and writing results, issuing and checking result-checker PINs.
// The browser only ever holds a Firebase ID token, which we verify on each
// request and then look up the caller's role in the database.

// Build fails loudly if anything under "use client" ever imports this.
import "server-only";

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDatabase } from "firebase-admin/database";

function credentials() {
  // Preferred: the whole service-account JSON in one variable.
  const blob = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (blob) {
    try {
      const parsed = JSON.parse(blob);
      return {
        projectId: parsed.project_id,
        clientEmail: parsed.client_email,
        privateKey: parsed.private_key,
      };
    } catch {
      throw new Error("FIREBASE_SERVICE_ACCOUNT is not valid JSON.");
    }
  }
  // Or the three fields separately.
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && privateKey) {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey,
    };
  }
  return null;
}

export const databaseURL =
  process.env.FIREBASE_DATABASE_URL || process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;

let cached = null;

/** The admin app, or null when the server is not configured yet. */
export function adminApp() {
  if (cached) return cached;
  const creds = credentials();
  if (!creds || !databaseURL) return null;
  cached =
    getApps().find((a) => a.name === "admin") ??
    initializeApp({ credential: cert(creds), databaseURL }, "admin");
  return cached;
}

export const adminReady = () => Boolean(adminApp());

export function adminAuth() {
  const app = adminApp();
  return app ? getAuth(app) : null;
}

export function adminDb() {
  const app = adminApp();
  return app ? getDatabase(app) : null;
}

/** Read a path. Returns null when missing. */
export async function read(path) {
  const d = adminDb();
  if (!d) return null;
  const snap = await d.ref(path).get();
  return snap.exists() ? snap.val() : null;
}

export async function write(path, value) {
  const d = adminDb();
  if (!d) throw new Error("The portal server is not configured.");
  await d.ref(path).set(value);
}

export async function update(path, value) {
  const d = adminDb();
  if (!d) throw new Error("The portal server is not configured.");
  await d.ref(path).update(value);
}

export async function remove(path) {
  const d = adminDb();
  if (!d) throw new Error("The portal server is not configured.");
  await d.ref(path).remove();
}

/** Email as a Realtime Database key: "a@b.com" -> "a@b,com" (no dots allowed). */
export const emailKey = (email) =>
  String(email).trim().toLowerCase().replace(/\./g, ",");
