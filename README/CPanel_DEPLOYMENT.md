# Idmealem Print — cPanel deployment

## 1. Production API URL
The React production build must call:

`https://v1.api.itaprinting.com/api/v1/`

Do not use the local Vite proxy in production.

## 2. Build the client locally

```powershell
cd E:\Coding\MyCodStaff\realtimeProject\cloned-idme\idme\Updated\Printing-client
npm install
```

Create/verify `.env.production`:

```env
VITE_API_BASE_URL=https://v1.api.itaprinting.com/
```

Then:

```powershell
npm run build
```

This creates `dist/`.

## 3. Upload to cPanel

Open **cPanel → File Manager → public_html** for `itaprinting.com`.

Upload the **contents of `dist/`**, not the `dist` folder itself.

The final structure should look like:

```text
public_html/
  index.html
  assets/
  fonts/
  .htaccess
```

The included `public/.htaccess` is copied into `dist/.htaccess` during the Vite build and keeps React routes working after refresh.

## 4. Do not upload development files
Do not put these in `public_html`:

- `src/`
- `node_modules/`
- `.env`
- `vite.config.js`
- package source files

## 5. Backend
The Node API remains on the existing cPanel Node application:

`https://v1.api.itaprinting.com`

The API application must stay running and healthy.

Test:

```powershell
curl.exe -i https://v1.api.itaprinting.com/health
```

Expected:

```json
{"status":"healthy","version":"1.0.0","database":"connected"}
```

## 6. Authentication test
After deployment, open:

`https://itaprinting.com/login`

The login request should be made to the public API, not `localhost`:

`https://v1.api.itaprinting.com/api/v1/auth/login`

## 7. Current local 502 issue
`502 Bad Gateway` with Vite showing `read ECONNRESET` means the local proxy reached the Node process but the backend connection was reset before a response completed.

That is different from a React routing error. Production cPanel will not use the Vite proxy, so verify the public API directly before publishing the frontend.
