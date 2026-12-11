<div align="center">
  <img src="./public/hold.svg" alt="HOLD logo" width="96" height="96" />
  <h1>HOLD — Pending Life Manager</h1>
  <p><em>"HOLD remembers what the world owes you — and makes sure it doesn't forget."</em></p>
</div>

HOLD is a client-side, zero-knowledge tracking and escalation engine for pending life events (insurance claims, refunds, government permits, HR requests, and academic records).

![HOLD System Architecture](./docs/assets/architecture.svg)

## <img src="./docs/assets/icons/shield.svg" alt="" width="18" height="18" align="absmiddle" /> Zero-Knowledge Security
- **Client-Side Cryptography**: Encryption, decryption, and integrity verification run entirely in the browser via the Web Crypto API.
- **Server Blindness**: Firebase stores only AES-GCM-256 ciphertext, per-user random `keySalt` + wrapped master keys, and HMAC-SHA256 signatures.
- **Key Derivation & Rotation**: PBKDF2-SHA256 (600,000 iterations) wraps random 256-bit master keys, enabling password rotation without re-encrypting stored records.
- **Session & Input Hardening**: 15-minute inactivity auto-lock, manual vault lock, persistent login/unlock backoff, email/display-name sanitization, and trusted email provider enforcement on signup.

## <img src="./docs/assets/icons/layers.svg" alt="" width="18" height="18" align="absmiddle" /> Core Features
- **Encrypted Dashboard**: Track pending, overdue, escalated, and resolved holds with search, category/status filters, and urgency/risk scoring.
- **Smart Follow-Up & Leverage Engine**: Generate polite, firm, or escalation messages alongside statutory deadlines (FCBA, HIPAA/ACA, FOIA, FERPA) and direct regulatory links.
- **Encrypted Evidence Locker**: Encrypt attachments client-side (PDF, PNG, JPEG, WebP, TXT, CSV up to 10 MB) before uploading to Firebase Storage, with automatic cleanup on deletion.
- **Portability & Integrations**: Email confirmation parser, `.ics` calendar export (single & batch), formula-safe `.csv` export, and passphrase-encrypted `.enc.json` or plaintext vault backup/import.
- **Recurring Holds & Benchmarks**: Automatic next-cycle creation on resolution for recurring holds, plus optional anonymous community wait-time benchmarking.

## <img src="./docs/assets/icons/cpu.svg" alt="" width="18" height="18" align="absmiddle" /> Tech Stack
- **Frontend**: React 19, TypeScript 6, Vite 8, React Router 7, Lucide Icons, `date-fns`
- **Security**: Web Crypto API (AES-GCM-256, PBKDF2-SHA256, HMAC-SHA256), HIBP k-Anonymity check, CSP & Hosting headers
- **Backend**: Firebase (Auth, Cloud Firestore with offline persistence, Cloud Storage, optional App Check)
- **Testing**: Vitest, Testing Library, ESLint

## <img src="./docs/assets/icons/terminal.svg" alt="" width="18" height="18" align="absmiddle" /> Getting Started
1. **Install dependencies**:
   ```bash
   git clone https://github.com/fam007e/hold.git
   cd hold
   npm install
   ```
2. **Configure environment**:
   Copy `.env.example` to `.env` and fill in your Firebase configuration.
3. **Run locally**:
   ```bash
   npm run dev
   ```
4. **Verify**:
   ```bash
   npm test
   npm run lint
   npm run build
   ```

## <img src="./docs/assets/icons/book.svg" alt="" width="18" height="18" align="absmiddle" /> Documentation
- [Architecture](./docs/architecture.md)
- [Security Model](./docs/security.md)
- [Deployment Guide](./docs/deployment.md)
- [Testing and CI](./docs/testing.md)
- [GitHub Wiki](https://github.com/fam007e/hold/wiki)
- [Live Website (GitHub Pages)](https://fam007e.github.io/hold/)

## <img src="./docs/assets/icons/file-text.svg" alt="" width="18" height="18" align="absmiddle" /> License
Distributed under the MIT License. See [LICENSE](./LICENSE) and [SECURITY.md](./SECURITY.md).
