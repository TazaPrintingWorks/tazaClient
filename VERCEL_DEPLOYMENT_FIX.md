# Taza frontend — Vercel deployment fix

## Fix direct URL refreshes (for example `/login`)

This client uses React Router's `BrowserRouter`. Vercel must serve `index.html` for client-side routes. The accompanying `vercel.json` provides that fallback rewrite.

Place `vercel.json` in the Vercel project's **Root Directory**. In this source bundle that is the `client/` directory. If your Vercel project Root Directory is set to `client`, this file is already in the correct location after copying the client source into your repository.

## Set the production API URL

In Vercel → Project → Settings → Environment Variables, add:

- Name: `VITE_API_BASE_URL`
- Value: `https://taza.azaelprinting.com/api`
- Environment: Production (and Preview too if you test preview deployments)

Then trigger a new Production deployment. Vite embeds `VITE_` variables at build time, so simply editing the variable without a redeploy will not update the already-built frontend.

## Verify

After deployment:

1. Open `https://tazaprintingworks.vercel.app/`.
2. Open `https://tazaprintingworks.vercel.app/login` directly.
3. Refresh `/login`; it should load the React application instead of returning Vercel's `404 NOT_FOUND`.
4. In browser Developer Tools → Network, verify API calls go to `https://taza.azaelprinting.com/api/...`, not `localhost:3000`.

The rewrite fixes SPA route fallback only. It does not fix backend CORS, database connectivity, or login credentials; those must be verified separately.
