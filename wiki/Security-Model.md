# Security Model

![Zero-Knowledge Key Wrapping and Signing Flow](https://raw.githubusercontent.com/fam007e/hold/main/docs/assets/encryption-flow.svg)

## Key Management
- **PBKDF2-SHA256** (600,000 iterations) derives an AES-GCM Key Encryption Key from the user's password and a per-user random 128-bit `keySalt`.
- Master keys (AES-256 + HMAC-256) are unwrapped into non-exportable `CryptoKey`s in React state.
- **Password Rotation** re-wraps existing master keys under a new `keySalt` without re-encrypting stored holds.
- **Auto-Lock** clears keys from memory after 15 minutes of inactivity, manual lock, or page reload.

## Integrity & Perimeter
- **HMAC-SHA256** signs recursively canonicalized hold records (`canonicalizeRecord()`).
- **Temp-Mail & Enumeration Defense**: Signup requires an allowlisted provider (Google, Microsoft, Proton, Tuta, Apple, Yahoo, Fastmail, Zoho, GMX); login errors are normalized to `Invalid email or password`.
- **Server Rules & Headers**: `firestore.rules`, `storage.rules`, and `firebase.json` enforce tenant isolation, file size limits, and strict CSP/framing headers.
