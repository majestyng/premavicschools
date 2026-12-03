# Premavic Schools

Website and portal for Premavic Schools, Abule-Egba (Lagos) and Ota (Ogun State).
Next.js App Router, Firebase Realtime Database, hosted on Vercel.

## Running locally

```powershell
npm install
npm run dev
```

The public website works without Firebase. The portal needs the variables below.

## Connecting Firebase

Two sets of credentials are needed, for two different jobs.

**1. Web config — public, used in the browser for sign-in.**
Firebase console → Project settings → General → Your apps → SDK setup and configuration.
Copy each value into `.env.local` (see `.env.example`) as `NEXT_PUBLIC_FIREBASE_*`.

**2. Service account — secret, used by the server.**
Firebase console → Project settings → Service accounts → **Generate new private key**.
Save the downloaded JSON file *outside* this repository, then:

```powershell
npm run env:service-account -- "C:\path\to\service-account.json"
```

That writes `FIREBASE_SERVICE_ACCOUNT` into `.env.local` as a single line. Copy the
same value into Vercel → Settings → Environment Variables.

Everything that must not be forgeable — creating accounts, reading and writing
results, issuing PINs — runs server-side through this key. The browser only ever
holds a sign-in token.

**3. In the Firebase console**, turn on:

- Authentication → Sign-in method → **Email/Password**
- Realtime Database (any region)

**4. Publish the database rules.** Copy `database.rules.json` into
Realtime Database → Rules → Publish. They deny the browser everything except the
public website forms, because all portal access goes through the server.

## Seeding the two administrators

Set `SEED_SECRET` in `.env.local` (and on Vercel) to a long random string, then
call the seed endpoint once:

```powershell
curl -X POST https://premavicschools.edu.ng/api/admin/seed -H "Content-Type: application/json" -d "{\"secret\":\"YOUR_SEED_SECRET\"}"
```

This creates `christybol@yahoo.com` and `majolat2000@gmail.com` with the initial
password `PASSWORD`. Calling it again is safe: existing accounts are left alone, so
a changed password is never reset.

**Seed only when you are ready to sign in straight away**, and change both passwords
immediately. Until an account sets its own password, the server refuses every request
from it except the change-password screen — so `PASSWORD` cannot be used to read or
change anything — but sign in and change it promptly anyway. Then delete
`SEED_SECRET`.

## How the portal works

**Sign-in only.** There is no sign-up. An administrator creates each account and
passes on the generated password; the user changes it from *My account*.

**Three roles, three dashboards** — all behind `/portal`:

| Role | Can do |
| --- | --- |
| Student / parent | Fill bio data on first sign-in, buy a result-checker PIN, check a term's result |
| Staff | Set their classroom's subjects per term, upload results one pupil at a time |
| Admin | Create accounts, change classes and classrooms, reset passwords, set the PIN price and bio fields, search students and view everything |

**Sessions and promotion.** An academic session runs 1 September to 31 August, judged
by the clock in Lagos. The current session is derived from today's date, so it rolls
over on its own — nothing is scheduled and nothing needs remembering.

A pupil's class is stored once as a baseline (`Year 2` in `2026/2027`); their class
today is that baseline plus the number of 1 Septembers since, stopping at
**Graduated**. So promotion also happens by itself, and an admin changing a class
just writes a new baseline.

Results, subjects and PINs are all stored under their session key
(`results/2026-2027/1st/<uid>`), so a new session begins with empty slots and can
never overwrite the last one.

**Result-checker PINs.** A PIN belongs to one pupil and one session. To read an
earlier session's result, the pupil uses the PIN bought in that session. PINs are
stored hashed, shown once, and can be regenerated free of charge within the session
already paid for. The price is set by an admin and applies to purchases from then on.

Payment is Paystack, and is switched off until `PAYSTACK_SECRET_KEY` is set. Both
halves are already built: `POST /api/student/pin {action:"start"}` opens a checkout
with the price and metadata set on the server, and Paystack's redirect back is
verified with the payment reference. Verification insists on a **live** transaction,
in NGN, for at least the current price, made with the student's email, and carrying
this portal's metadata for that student and session — so neither a test payment nor
some other payment to the school's Paystack account can be turned into a PIN. The
reference is claimed atomically so it cannot be redeemed twice; a second payment for
a session that already has a PIN is flagged for refund instead of replacing it.
For local testing with a test key, set `PAYSTACK_ALLOW_TEST=true` (never on Vercel).

Five wrong PINs within 15 minutes locks result checking for 15 minutes.

**Corrections.** Staff can only enter results for the current session. After 1
September, an administrator corrects an earlier session from the student's page.
Saving merges into the stored result, so removing a subject from a term's list
never deletes scores already entered.

**Enrolling in August.** When setting a class, the admin chooses whether it is for
the current session or the next one, so a pupil enrolled in August for the coming
year is not promoted a second time on 1 September.

**Classroom access.** A classroom is a class at a campus (`year-3__lagos`). Staff
access is checked against their current classroom on every request, so the moment an
admin reassigns a teacher they lose access to their former pupils.

## Adding gallery photos

Photos live in the repository, so no Firebase Storage (and no Blaze plan) is
needed. Each folder under `public/gallery/` becomes one album on `/gallery`:

```
public/gallery/
  sports-day-2026/
    01-relay-race.jpg
    02-medals.jpg
```

Copy photos in, commit, push — Vercel rebuilds and the album appears. Titles and
captions are taken from the folder and file names, and `album.json` /
`captions.json` can override them. Full instructions, including the practical
notes on file size, are in [`public/gallery/README.txt`](public/gallery/README.txt).

## Editing school details

`lib/site.js` holds the name, motto, founding year, phone numbers, email, the
navigation menu and both campuses. `lib/academic.js` holds the class ladder, terms
and grade boundaries. Change them there and every page follows.
