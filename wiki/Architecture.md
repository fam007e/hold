# Architecture

![HOLD System Architecture](https://raw.githubusercontent.com/fam007e/hold/main/docs/assets/architecture.svg)

## Layers
- **Routing & Shell** (`src/App.tsx`): Auth-guarded routes (`/`, `/new`, `/hold/:id`), manual vault lock button, and CSS page transitions.
- **State Providers** (`src/lib/`): `AuthProvider` (in-memory non-exportable keys, 15m idle auto-lock), `HoldsProvider` (real-time encrypted Firestore sync, recurring rollover), `NotificationProvider`.
- **Cryptography** (`src/lib/security.ts`): PBKDF2-SHA256 (600,000 iterations), AES-GCM-256, recursive JSON canonicalization, HMAC-SHA256.
- **Validation & Rate Limiting** (`src/lib/validation.ts`, `src/lib/rateLimit.ts`): Input sanitization, trusted email provider allowlist, attachment MIME/size validation, `sessionStorage`-persisted backoff.
- **Storage & Integrations** (`src/lib/storage.ts`, `src/lib/integrations.ts`): Client-side file encryption/cleanup, email regex parser, batch `.ics` and formula-safe `.csv` export.
