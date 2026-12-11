# Testing and CI

## Local Commands

```bash
# Run the Vitest unit and integration suite
npm test

# Watch mode during development
npx vitest

# Run ESLint
npm run lint

# Type-check and build production bundle
npm run build
```

## Test Suite Overview

| Test File | Coverage |
|---|---|
| `src/lib/__tests__/security.test.ts` | Recursive HMAC canonicalization, nested tampering detection, AES-GCM roundtrips, random-salt key wrapping/unwrapping, key rotation (`rewrapMasterKeys`), encrypted vault backup |
| `src/lib/__tests__/AuthProvider.test.tsx` | Random-salt `signup`, local `unlock` without network re-auth, `lockVault`, password rotation, email/name sanitization, temp-mail rejection, anti-enumeration errors |
| `src/lib/__tests__/HoldsProvider.test.tsx` | `addHold` attachment preservation, non-mutating `docToHold`, `importHolds` validation, Storage cleanup on `deleteHold`, recurring hold rollover |
| `src/lib/__tests__/validation.test.ts` | Email/display-name sanitization, trusted provider allowlist, attachment MIME/size/filename validation |
| `src/lib/__tests__/rateLimit.test.ts` | Exponential backoff cooldowns and reset behavior |
| `src/lib/__tests__/integrations.test.ts` | Batch `.ics` export, CSV formula-injection neutralization, email regex parser |
| `src/components/__tests__/HoldCard.test.tsx` | Hold card rendering and recurring interval badge |
| `src/pages/__tests__/Dashboard.test.tsx` | Vault import flow and locked-vault import guard |

## Standalone Crypto Verification Scripts
```bash
npx tsx scripts/verify_security.ts
npx tsx scripts/verify_encryption.ts
```

## CI Workflows
- `.github/workflows/lint.yml`: Runs `npm run lint` on pushes and PRs to `main`.
- `.github/workflows/test.yml`: Runs `npm test` and `npm run build` on pushes and PRs to `main`.
- `.github/workflows/security-audit.yml`: Runs `npm audit --audit-level=high --omit=dev` weekly and on `main` pushes/PRs.
- `.github/workflows/codeql.yml`: Static code analysis for JavaScript/TypeScript.
- `.github/workflows/pages.yml`: Builds and deploys the static site to GitHub Pages.
- `.github/workflows/wiki-sync.yml`: Syncs `wiki/` documentation to the GitHub Wiki.
