# Idmealem React client — cPanel deployment

## 1. Build locally
```powershell
npm install
npm run build
```

The output is `dist/`.

## 2. Publish on cPanel
For `https://itaprinting.com`:
- Open cPanel File Manager.
- Open the frontend document root, normally `public_html`.
- Remove only the previous frontend build files.
- Upload the contents of `dist/` into `public_html`.
- Keep `.htaccess` in `public_html` for React deep-link routing.

Do not upload `node_modules` to `public_html`.

## 3. API URL
The production build must use:
`VITE_API_BASE_URL=https://v1.api.itaprinting.com`

The production browser therefore calls:
`https://v1.api.itaprinting.com/api/v1/...`

## 4. Local development
The local build uses Vite's `/api` proxy and targets Node on port 5000. Production does not use the Vite proxy.
