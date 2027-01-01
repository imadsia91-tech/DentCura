# DentCura Mobile (foundation)

A fully offline React Native / Expo rewrite of DentCura, starting point. Everything runs
on-device: SQLite database, photos, the login system — no server, no internet connection
needed to use the app.

## What's in this first slice

- The complete database schema (every table from the desktop app — patients, consultations,
  appointments, billing, dental chart, lab orders... — so later screens can be added without a
  migration).
- Login: first-run `admin` / `admin123` flow, forced password change, lockout after repeated
  failures, and "forgotten password" — bound to this one installation, no USB key, compatible
  with the same `reset-tool/ResetKeyTool.java` already built for the free desktop edition (same
  product id, same signing key: a RESET.DAT you generate for one will work for the other).
- Patients: list with search, create/edit, archive, delete (blocked once a patient has history —
  consultations, appointments, treatment plan or lab orders — same rule as the desktop app),
  weight history, and a photo (camera or library).

## What isn't built yet

Consultations, the dental chart, appointments, the waiting room, billing/treasury, WhatsApp
reminders, PDF/Excel export, stock. The tables exist; the screens don't.

## Running it during development

```
npm install
npx expo start
```

Scan the QR code with the **Expo Go** app on your phone (same Wi-Fi network as your computer).
Changes you save reload instantly on the phone. No Mac needed for Android; you do need a Mac +
Xcode to test on a physical iPhone build (Expo Go itself works on iPhone without a Mac for this
quick-iteration stage).

## Building a real, installable app (no Expo Go needed)

Two options:

**A. EAS Build (cloud, easiest)** — needs a free Expo account:
```
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```
This produces a downloadable `.apk` (or `.aab` for the Play Store) without needing Android
Studio installed locally. For iOS you'll additionally need an Apple Developer account ($99/year)
to sign the build.

**B. Local build** — needs Android Studio (and a Mac + Xcode for iOS) installed on your machine:
```
npx expo run:android
npx expo run:ios   # Mac only
```

## Testing the "forgotten password" flow end-to-end

1. In the app, tap **Mot de passe oublié ?** — it shows a 12-character install code.
2. On your computer, with the DentCura free edition's `reset-tool/ResetKeyTool.java` and your
   existing `private-key.b64`:
   ```
   java ResetKeyTool.java reset private-key.b64 <THE-CODE-FROM-THE-APP> 7
   ```
3. This writes `RESET.DAT` in the current folder. Get its *text content* onto the phone any way
   you like (email it to yourself, AirDrop, etc.) and pick it with **Choisir RESET.DAT…** in the
   app, then set new credentials.

## Project layout

```
src/
  db/            SQLite schema + a small query/transaction helper
  lib/crypto.ts  PBKDF2 + Ed25519, wired for React Native (no WebCrypto dependency)
  licensing/     The same public key as the desktop app
  models/        TypeScript types (Patient, ...)
  services/      Business logic — authService, patientService
  navigation/    AuthContext (login state) + the screen stack
  screens/       Login, SetCredentials, PatientList, PatientDetail
  components/ui.tsx   Small shared UI kit, colors taken from the desktop app's app.css
```

Continue from here by adding one service + one screen pair at a time (e.g. `consultationService`
+ a consultation list/editor), the same pattern `patientService`/`PatientDetailScreen` already
follow.
