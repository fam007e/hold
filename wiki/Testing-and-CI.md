# Testing and CI

## Local Commands
```bash
npm test       # Vitest unit & integration suite
npm run lint   # ESLint
npm run build  # TypeScript check + Vite production build
```

## GitHub Actions Workflows
- `lint.yml`: ESLint on push/PR to `main`
- `test.yml`: `npm test` and `npm run build` on push/PR to `main`
- `security-audit.yml`: `npm audit --audit-level=high --omit=dev`
- `codeql.yml`: CodeQL static analysis
- `pages.yml`: Builds and deploys the static site to GitHub Pages
- `wiki-sync.yml`: Mirrors `wiki/*.md` to the GitHub Wiki
