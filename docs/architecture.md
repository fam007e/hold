# Architecture

HOLD is a client-side, zero-knowledge web application built with React 19, TypeScript, Vite, and Firebase (Auth, Cloud Firestore, Cloud Storage).

![HOLD System Architecture](./assets/architecture.svg)

## Application Layers

| Layer | Responsibility | Key Modules |
|---|---|---|
| **Routing & Shell** | Auth-guarded routes, navigation bar, manual vault lock trigger, page transitions | `src/App.tsx`, `src/index.css` |
| **Pages** | Dashboard (search, filters, export/import, password rotation), HoldDetail (inline edit, attachments, benchmarks), NewHold, Login, Signup | `src/pages/` |
| **State Providers** | Session & key lifecycle (`AuthProvider`), encrypted hold CRUD & recurrence (`HoldsProvider`), in-app alerts (`NotificationProvider`) | `src/lib/AuthProvider.tsx`, `src/lib/HoldsProvider.tsx`, `src/lib/NotificationProvider.tsx` |
| **Cryptography & Integrity** | PBKDF2-SHA256 key wrapping, AES-GCM-256 encryption, recursive JSON canonicalization, HMAC-SHA256 signing | `src/lib/security.ts` |
| **Validation & Rate Limiting** | Input sanitization, trusted email provider allowlist, attachment MIME/size checks, `sessionStorage`-backed backoff | `src/lib/validation.ts`, `src/lib/rateLimit.ts` |
| **Storage & Integrations** | Client-side file encryption/decryption/deletion, email regex parser, batch `.ics` and formula-safe `.csv` export | `src/lib/storage.ts`, `src/lib/integrations.ts` |
| **Leverage & Scoring** | Urgency/risk scoring, statutory benchmarks (FCBA, HIPAA/ACA, FOIA, FERPA), actionable escalation paths | `src/lib/utils.ts`, `src/hooks/useOverdueCheck.ts` |

## Data Model

### `users/{uid}` (Firestore)
- `email`: Normalized lowercase email (max 254 chars).
- `displayName`: Sanitized display name (2–60 chars).
- `keySalt`: 128-bit random Base64 salt.
- `wrappedKeys`: AES-GCM encrypted payload containing the 256-bit AES and HMAC master keys.
- `keyVersion`: `2` (random-salt key wrapping; accounts without `keyVersion: 2` fall back to legacy deterministic UID-salted derivation).

### `holds/{holdId}` (Firestore)
- `userId`: Owner UID (enforced by `firestore.rules`).
- Encrypted fields (`{ ciphertext, iv }`): `title`, `counterparty`, `notes`, `category`, `status`, `startDate`, `expectedResolutionDays`, `createdAt`, `followUps[].message`, `resolution.notes`, and attachment metadata (`name`, `originalName`, `type`).
- `_signature`: HMAC-SHA256 over the recursively canonicalized signed fields (`_encryptionVersion: 'v2-zk'`).

### `public_benchmarks/{docId}` (Firestore)
- Anonymous community wait-time records (`category`, `daysWaited`, `contributedAt`) contributed explicitly by the user upon resolving a hold.
