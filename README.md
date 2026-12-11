# Bloom 🌸

An all-in-one everyday wellness app for women, built with React + Vite. It has a clean rose-gold UI with smooth Framer Motion animations.

## Spaces

| Category | Sections |
| --- | --- |
| **Today** | Dashboard: greeting, cycle phase, today's tasks, hydration, glow routine, mindfulness, monthly money, goals |
| **Health** | Cycle tracker (predictions, fertile window, symptom log, phase guide) · Diet (meals, calories, protein, water) · Fitness (weekly gym plan, workout log, 7-day chart) |
| **Mind** | Meditation (animated breathing timer: calm, box, 4-7-8) · Journal (diary with moods and gratitude, learnings log, important-events timeline) |
| **Self-care** | Skincare (AM/PM routines, product shelf with expiry) · Haircare (wash day / daily care, products) |
| **Planner** | Daily planner (week strip, priorities, times, carry-over, task steps and statuses) · Vision board (goals with steps, progress, target dates) |
| **Career** | Office tasks and Growth & Upskilling (job search, learning…) as kanban boards: Backlog, To do, In progress, On hold, Blocked, Done, Cancelled, with steps per task |
| **Finance** | Expenses · Earnings · Investments (returns, allocation) · Reports (income vs spend, savings rate, insights) · Documents (statements, tax papers, receipts) |

Tasks, goals, journal entries, finance records, meals, workouts, cycle logs and skincare/haircare products can all carry **photos and documents** (up to 1 MB each). Signed in, files are encrypted in the browser (AES-GCM, key protected by your journal PIN) and stored as unreadable `.enc` files in a **"bloomjournal" folder in your own Google Drive** (Bloom can only see files it created); as a guest they stay unencrypted in this browser (IndexedDB). JSON backups include the attachment details but not the files themselves.

## Getting started

Activate the project-local environment first (the Node equivalent of a Python venv). It keeps npm's cache, any `npm install -g` packages, and CLI logins like `firebase login` inside `bloom\.venv` (git-ignored), and puts project tools (`vite`, `firebase`) on your PATH:

```powershell
. .\activate.ps1     # prompt shows (bloom)
deactivate           # when you're done
```

If PowerShell blocks the script, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once. Project packages always install into `node_modules`, activated or not.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run lint
```

## Project structure

```
src/
  components/      Layout (sidebar, topbar, page transitions), UI kit, charts
  config/          navigation.js: categories and sub-sections (add new sections here)
  lib/
    storage.js     persistence adapter (localStorage for guests, Firestore when signed in)
    firebase.js    Firebase app/auth/Firestore init from .env.local
    auth.js        useAuth() hook (provider lives in components/AuthProvider.jsx)
    hooks.js       usePersistentState, useCollection, useSettings, useMoney, useForm
    cycle.js       cycle analysis and predictions
    defaults.js    storage keys, categories, default data
  pages/           one folder per category
```

## Data, Google sign-in & Firebase

Bloom works in two modes:

- **Guest** (default): data is saved in the browser's localStorage under keys prefixed with `bloom:`.
- **Signed in with Google**: data is stored in Cloud Firestore at `users/{uid}/data/{key}` and synced live across devices. Firestore's offline cache keeps the app usable without a connection. On a user's **first** sign-in, everything saved as a guest in that browser is copied into the account.

All reads and writes go through `src/lib/storage.js`, so pages don't know which mode they're in. The Profile page has a JSON backup download/restore in both modes.

### Setting up Firebase

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com) and add a **Web app**.
2. **Authentication** → Sign-in method → enable **Google**. For production, add your domain under Authentication → Settings → Authorized domains (`localhost` is allowed by default).
3. **Firestore Database** → Create database. For file attachments also enable the **Google Drive API** (see Google Sheets setup below; no Blaze plan needed).
4. Copy `.env.example` to `.env.local` and fill in the values from the Web app's SDK config. `.env.local` is git-ignored. Restart `npm run dev`.
5. Deploy the security rules (each user can only access their own data):
   ```bash
   npx firebase login
   npx firebase deploy --only firestore:rules --project <your-project-id>
   ```
6. Optional hosting: `npm run build` then `npx firebase deploy --only hosting --project <your-project-id>`.

### Deploying with GitHub Actions

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) lints and builds on every push/PR to `main`, and on push to `main` (or manual run) deploys Firebase Hosting and the Firestore rules.

One-time setup in the GitHub repo (Settings → Secrets and variables → Actions):

1. Create a service account in the Firebase project (Project settings → Service accounts, or Google Cloud IAM) with the roles **Firebase Hosting Admin**, **Firebase Rules Admin** and **Service Usage Consumer**, create a JSON key, and save the whole JSON as the secret `FIREBASE_SERVICE_ACCOUNT`.
2. Add the values from `.env.example` as secrets: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`, `VITE_GOOGLE_CLIENT_ID`.
3. Add the deployed URL (`https://<project>.web.app`) to Firebase Authentication → Authorized domains and to the Google OAuth client's Authorized JavaScript origins.

Without the config Bloom runs in guest-only mode and the sign-in button is hidden.

#### If Google sign-in fails on a company network

Firebase's standard Google pop-up loads a page from `<project>.firebaseapp.com`. Some corporate filters (e.g. Zscaler) block that domain, so the pop-up opens and immediately closes. Setting `VITE_GOOGLE_CLIENT_ID` makes Bloom sign in through `accounts.google.com` instead (Google Identity Services) and exchange the token with Firebase, so `firebaseapp.com` is never needed:

1. Firebase console → Authentication → Sign-in method → **Google** → expand *Web SDK configuration* → copy the **Web client ID**.
2. Add it to `.env.local` as `VITE_GOOGLE_CLIENT_ID=...` and restart `npm run dev`.
3. Google Cloud console → APIs & Services → [Credentials](https://console.cloud.google.com/apis/credentials?project=bloom-64e58) → open that Web client → **Authorized JavaScript origins** → add `http://localhost:5173` (and your production URL when you deploy). Changes can take a few minutes to apply.

The same route is used to grant Google Sheets access.

### Google Sheets sync (finance)

Signed-in users can sync **expenses, earnings and investments** with a Google Sheet from **Profile → Google Sheets → Create & connect sheet** (click your name at the bottom of the sidebar). Bloom creates a **Bloom Finance** spreadsheet in your Drive with these tabs:

| Tab | Columns |
| --- | --- |
| Expenses Normal | Date, Amount, Payment Mode, Category, Note, ID |
| Expenses Credit Cards | Date, Amount, Payment Mode, Category, Note, ID |
| Earnings | Date, Amount, Source, Note, ID |
| Investments | Name, Type, Invested, Current Value, Monthly SIP, Start Date, ID |

- Each expense goes to one of the two expense tabs depending on its payment mode. Payment modes, and which ones are credit cards, are managed in **Profile → Payment modes**. A new payment mode typed on the Credit Cards tab is added automatically as a card.
- Sync is two-way and automatic while Bloom is open: when you open the app, every 5 minutes, when you return to the tab, and a few seconds after any change. If the same row changed on both sides, the app's version wins. Deleting a row on either side deletes it on both.
- To add a row in the sheet, leave **ID** blank; Bloom fills it in. Dates can be `yyyy-mm-dd` or `dd/mm/yyyy`. Rows missing a date or amount are left alone until they're complete.
- Bloom manages columns A–F/G of each tab; extra columns you add on the right won't stay aligned when rows are re-sorted.
- Bloom uses the `drive.file` permission, so it can only see sheets it created. Google asks for this permission once, in the same pop-up as sign-in. Google access tokens last about an hour, so Bloom renews them quietly in the background for as long as you stay signed in (it falls back to a one-click **Reconnect** only if Google needs you to interact again, e.g. after you sign out of Google in the browser). Signing out of Bloom ends the connection.

**One-time setup:** enable the Google Sheets API for the Firebase project at
https://console.cloud.google.com/apis/library/sheets.googleapis.com?project=bloom-64e58

**File attachments** use the same Google access (`drive.file`) and the Google Drive API, so also enable it at
https://console.cloud.google.com/apis/library/drive.googleapis.com?project=bloom-64e58
Drive is connected automatically when you sign in; just set (or enter) your PIN when adding a file, since files are encrypted with a key that only exists while the PIN is unlocked, so you also need the PIN to open them. The Drive connection is renewed in the background while you're signed in. A forgotten PIN can't be recovered and the files stay unreadable.

The sync logic lives in `src/lib/sheets.js`; the auto-sync and Google permission handling are in `src/components/SheetsSyncProvider.jsx`.

### Local emulators (optional)

`npm run emulators` starts the Auth and Firestore emulators (requires **Java 21+**). Set `VITE_USE_FIREBASE_EMULATORS=true` in `.env.local` (any placeholder config values work with the `demo-bloom` project) to point the app at them.

Each data section is stored as a single Firestore document, which has a 1 MB limit. That's plenty for years of personal use; very large journals could later be split into one document per entry.
