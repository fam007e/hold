# Deployment Guide

## Firebase Setup
1. Create a Firebase project with Email/Password Auth, Cloud Firestore, and Cloud Storage.
2. Copy `.env.example` to `.env` and set `VITE_FIREBASE_*` variables (plus optional `VITE_FIREBASE_APPCHECK_SITE_KEY`).
3. Restrict the Firebase Browser API key in Google Cloud Console:
   - HTTP referrers: your production domain(s)
   - API restrictions: `Identity Toolkit API`, `Token Service API`, `Cloud Firestore API`, `Cloud Storage for Firebase API`, `Firebase App Check API`.
4. Deploy rules and hosting:
   ```bash
   npm run build
   firebase deploy --only firestore:rules,storage,hosting
   ```

## GitHub Pages & Wiki
- **Pages**: Enable **Settings -> Pages -> Source: GitHub Actions**. Add `VITE_FIREBASE_*` repository secrets for live Firebase connectivity.
- **Wiki**: Initialize the Wiki tab once in GitHub so `.github/workflows/wiki-sync.yml` can push updates from `wiki/` on `main`.
