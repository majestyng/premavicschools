// Turn a downloaded Firebase service-account JSON file into the one-line
// value for FIREBASE_SERVICE_ACCOUNT.
//
//   npm run env:service-account -- "C:\path\to\service-account.json"
//
// Writes it into .env.local (creating or updating that line) and prints only
// the project and client email, never the private key.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const file = process.argv[2];
if (!file) {
  console.error('Usage: npm run env:service-account -- "<path-to-service-account.json>"');
  process.exit(1);
}

let json;
try {
  json = JSON.parse(readFileSync(resolve(file), "utf8"));
} catch (err) {
  console.error("Could not read that file as JSON:", err.message);
  process.exit(1);
}

for (const key of ["project_id", "client_email", "private_key"]) {
  if (!json[key]) {
    console.error(`That file has no "${key}". Is it a service-account key?`);
    process.exit(1);
  }
}

const line = `FIREBASE_SERVICE_ACCOUNT=${JSON.stringify(json)}`;
const envPath = resolve(".env.local");
let env = existsSync(envPath) ? readFileSync(envPath, "utf8") : "";
env = /^FIREBASE_SERVICE_ACCOUNT=.*$/m.test(env)
  ? env.replace(/^FIREBASE_SERVICE_ACCOUNT=.*$/m, line)
  : `${env.trimEnd()}${env ? "\n" : ""}${line}\n`;
writeFileSync(envPath, env);

console.log(`Saved FIREBASE_SERVICE_ACCOUNT to .env.local`);
console.log(`  project:      ${json.project_id}`);
console.log(`  client email: ${json.client_email}`);
console.log("For Vercel, copy the whole FIREBASE_SERVICE_ACCOUNT value from .env.local.");
