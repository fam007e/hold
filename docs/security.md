# Security Model

HOLD is designed so that Firebase stores only ciphertext, public salts/wrapped keys, and HMAC signatures. Plaintext hold data never leaves the browser.

![Zero-Knowledge Key Wrapping and Signing Flow](./assets/encryption-flow.svg)

## 1. Key Derivation and Rotation
- **PBKDF2-SHA256**: 600,000 iterations derive a 256-bit AES-GCM Key Encryption Key (KEK) from the user's password and a per-user random 128-bit `keySalt`.
- **Non-Exportable Runtime Keys**: Master keys (AES-GCM-256 for encryption, HMAC-SHA256 for signing) are imported with `extractable: false` and held only in React state.
- **Zero-Re-Encryption Password Rotation**: `AuthProvider.changePassword` unwraps `users/{uid}.wrappedKeys` in memory using the current password, re-wraps the same master keys under a new `keySalt` and new password, and updates Firebase Auth + `users/{uid}` without re-encrypting existing holds.
- **Vault Locking**: Reloading the page, clicking the navbar Lock button, or remaining idle for 15 minutes clears runtime keys from memory (`isLocked = true`) while keeping the Firebase session active.

## 2. Record Encryption and Tamper Detection
- Every encrypted field uses **AES-GCM-256** with a fresh random 96-bit IV.
- Every hold document is signed with **HMAC-SHA256** over `canonicalizeRecord()` (`src/lib/security.ts`), which recursively sorts object keys at all nesting depths before serialization.
- On read (`docToHold`), the signature is verified before decryption. Any mismatch marks `_isTampered = true` and prevents untrusted data from rendering.

## 3. Input, Auth, and Abuse Controls
- **Email & Display Name Sanitization** (`src/lib/validation.ts`): Strips control, zero-width, and bidi-override characters, removes `<`/`>`, normalizes emails, and enforces length bounds.
- **Trusted Email Allowlist & Temp-Mail Blocking**: Signup requires an allowlisted provider (Google, Microsoft, Proton, Tuta, Apple, Yahoo, Fastmail, Zoho, GMX) and rejects known disposable domains.
- **Anti-Enumeration Errors**: `auth/user-not-found`, `auth/wrong-password`, and `auth/invalid-credential` map uniformly to `Invalid email or password`.
- **Client-Side Rate Limiting** (`src/lib/rateLimit.ts`): Exponential backoff (5 failures -> 30s to 5m cooldown) persisted in `sessionStorage` across `login`, `signup`, and `unlock`.
- **Attachment Controls** (`src/lib/validation.ts`, `src/lib/storage.ts`): Enforces a 10 MB size cap, MIME allowlist (`application/pdf`, `image/png`, `image/jpeg`, `image/webp`, `text/plain`, `text/csv`), and filename sanitization before client-side encryption.
- **CSV Formula Neutralization** (`src/lib/integrations.ts`): Prefixes cells starting with `=`, `+`, `-`, `@`, tab, or CR with `'` during CSV export.

## 4. Server & Browser Perimeter
- **Firestore & Storage Rules** (`firestore.rules`, `storage.rules`): Enforce per-user ownership on `users/{uid}`, `holds/{holdId}`, and `users/{uid}/attachments/**`.
- **HTTP Security Headers & CSP** (`firebase.json`, `index.html`): `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Content-Security-Policy` with `frame-ancestors 'none'`.
- **Firebase App Check**: Opt-in `ReCaptchaV3Provider` initialized when `VITE_FIREBASE_APPCHECK_SITE_KEY` is configured.

> Note: Client-side domain allowlists and rate limits protect the application UI, but direct Firebase REST API abuse and volumetric DDoS require server-side enforcement via Firebase Auth Blocking Functions (`beforeUserCreated`), App Check enforcement, and an edge WAF.
