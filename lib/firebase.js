// Firebase Realtime Database client.
// Stays inactive until the NEXT_PUBLIC_FIREBASE_* variables are set (see .env.example),
// so the site builds and runs on Vercel before Firebase is configured.

import { initializeApp, getApps } from "firebase/app";
import { getDatabase, ref, push, serverTimestamp } from "firebase/database";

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

export function db() {
  if (!firebaseReady) return null;
  const app = getApps()[0] ?? initializeApp(config);
  return getDatabase(app);
}

// Save a form submission under /<collection>. Returns true if stored.
export async function saveSubmission(collection, data) {
  const database = db();
  if (!database) return false;
  await push(ref(database, collection), { ...data, createdAt: serverTimestamp() });
  return true;
}
