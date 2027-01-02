# Taza frontend — Vercel deployment & GitHub Actions CI/CD

## Automated CI/CD (`.github/workflows/main.yml`)

Pushing or opening a pull request against `main` in `TazaPrintingWorks/tazaClient` triggers:

1. **`ci` (Lint & Build):** Runs `npm ci`, `npm run lint`, and `npm run build`.
2. **`deploy` (Deploy to Vercel Production):** Runs on `push` to `main` (or manual `workflow_dispatch`) after `ci` passes, using the Vercel CLI (`vercel pull` → `vercel build --prod` → `vercel deploy --prebuilt --prod`).

### Required GitHub Secrets (`Settings → Secrets and variables → Actions`, or Environment `env`)

- `VERCEL_TOKEN`: Vercel Personal Access Token
- `VERCEL_ORG_ID`: Vercel Team/Account ID (`prj` link `.vercel/project.json` → `orgId`)
- `VERCEL_PROJECT_ID`: Vercel Project ID (`prj` link `.vercel/project.json` → `projectId`)

### Optional GitHub Variable

- `VITE_API_BASE_URL`: Used during the `ci` build check (Vercel production deployments pull `VITE_API_BASE_URL` directly from Vercel Project Environment Variables).

## Fix direct URL refreshes (for example `/login`)

This client uses React Router's `BrowserRouter`. Vercel must serve `index.html` for client-side routes. The accompanying `vercel.json` provides that fallback rewrite.

## Set the production API URL in Vercel

In Vercel → Project → Settings → Environment Variables, add:

- Name: `VITE_API_BASE_URL`
- Value: `https://taza.azaelprinting.com/api` (or your live cPanel API base URL)
- Environment: Production (and Preview if testing preview deployments)

## Verify

1. Open `https://tazaprintingworks.vercel.app/`.
2. Open `https://tazaprintingworks.vercel.app/login` directly and refresh; it should load the React app cleanly.
3. In browser Developer Tools → Network, verify API calls target your configured backend, not `localhost`.
