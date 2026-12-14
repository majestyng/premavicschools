// Firebase client (browser). Used for signing in and out, and for getting the
// ID token that every API call carries.
//
// Everything else — creating accounts, reading or writing results, issuing
// PINs — goes through the API routes under /app/api, which run the Admin SDK
// on the server. The browser is never trusted with those.
//
// Stays inactive until the NEXT_PUBLIC_FIREBASE_* variables are set (see
// .env.example), so the site builds and runs on Vercel before Firebase is
// configured.

import { initializeApp, getApps } from "firebase/app";
import { getDatabase, ref, push, serverTimestamp } from "firebase/database";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
} from "firebase/auth";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseReady = Boolean(config.apiKey && config.databaseURL);

function app() {
  if (!firebaseReady) return null;
  return getApps()[0] ?? initializeApp(config);
}

export function db() {
  const a = app();
  return a ? getDatabase(a) : null;
}

export function auth() {
  const a = app();
  return a ? getAuth(a) : null;
}

// Save a form submission under /<collection>. Returns true if stored.
export async function saveSubmission(collection, data) {
  const database = db();
  if (!database) return false;
  await push(ref(database, collection), { ...data, createdAt: serverTimestamp() });
  return true;
}

// --- Portal sign-in ---------------------------------------------------------

// A small hint in localStorage: "someone was signed in here, as this role".
// Firebase takes a moment to restore a session on page load; the hint lets the
// portal show a loader (not the sign-in form) and go straight to the right
// dashboard. It is only a hint for the UI — every request is still checked
// on the server, and a stale or edited hint just costs one extra redirect.
const HINT_KEY = "premavic.portal";

export function portalHint() {
  try {
    return JSON.parse(localStorage.getItem(HINT_KEY) || "null");
  } catch {
    return null;
  }
}

export function setPortalHint(hint) {
  try {
    if (hint) localStorage.setItem(HINT_KEY, JSON.stringify(hint));
    else localStorage.removeItem(HINT_KEY);
  } catch {
    /* private mode etc. — the hint is optional */
  }
}

export async function signIn(email, password) {
  const a = auth();
  if (!a) throw new Error("The portal is not configured yet.");
  const cred = await signInWithEmailAndPassword(a, email.trim(), password);
  return cred.user;
}

export async function signOut() {
  setPortalHint(null);
  const a = auth();
  if (a) await fbSignOut(a);
}

export function watchUser(cb) {
  const a = auth();
  if (!a) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(a, cb);
}

/** A fresh ID token to send to our API routes. */
export async function idToken(force = false) {
  const user = auth()?.currentUser;
  if (!user) return null;
  return user.getIdToken(force);
}

// Password changes go through /api/account/password, not the browser SDK, so
// the server can clear the "must change password" lock only when it is true.

// The child a parent is looking at. When set, every API call acts for that
// child (the server checks it belongs to this account). Null means the account's own student.
let activeStudentId = null;
export function setActiveStudent(id) {
  activeStudentId = id || null;
}

/** Call one of our API routes as the signed-in user. */
export async function api(path, { method = "POST", body, force } = {}) {
  const token = await idToken(force);
  if (!token) throw new Error("You are not signed in.");
  const res = await fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(activeStudentId ? { "X-Student-Id": activeStudentId } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}
