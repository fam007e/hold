# Deployment Guide

## Prerequisites
- Node.js 20.19+, 22.13+, or 24+
- A Firebase project with **Authentication** (Email/Password), **Cloud Firestore**, and **Cloud Storage** enabled
- Firebase CLI (`npm install -g firebase-tools`) for deploying rules and hosting

## 1. Environment Configuration
Copy `.env.example` to `.env` and populate your Firebase project values:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=...
VITE_FIREBASE_APPCHECK_SITE_KEY=... # Optional reCAPTCHA v3 site key
```

## 2. Google Cloud API Key Restrictions
In Google Cloud Console (**APIs & Services -> Credentials -> Browser key**):
1. Set **Application restrictions** to **Websites** (HTTP referrers) and allow only your production/staging domains (e.g., `https://<project>.firebaseapp.com/*`, `https://<project>.web.app/*`).
2. Set **API restrictions** to **Restrict key** and allow only:
   - `Identity Toolkit API`
   - `Token Service API`
   - `Cloud Firestore API`
   - `Cloud Storage for Firebase API`
   - `Firebase App Check API`

## 3. Deploy Firebase Rules & Hosting
```bash
npm run build
firebase deploy --only firestore:rules,storage,hosting
```
Hosting headers in `firebase.json` configure `Content-Security-Policy` (`frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy`.

## 4. GitHub Pages & Wiki Automation
- **GitHub Pages** (`.github/workflows/pages.yml`): Builds the app with `VITE_BASE_PATH=/hold/` and deploys `dist/` on pushes to `main`.
  - Enable **Settings -> Pages -> Source: GitHub Actions**.
  - Add `VITE_FIREBASE_*` values under **Settings -> Secrets and variables -> Actions** if you want the Pages build connected to a live Firebase project.
- **GitHub Wiki** (`.github/workflows/wiki-sync.yml`): Syncs `wiki/*.md` to `https://github.com/fam007e/hold/wiki` on changes to `wiki/**`.
  - Initialize the Wiki tab once in GitHub (create the first page) so the `.wiki.git` repository exists before the workflow pushes.
