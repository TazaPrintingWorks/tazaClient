# Local API setup

I run the Node API on port 5000 and the Vite client on port 3000.

## Start the backend

```powershell
npm run dev
```

Expected:

```text
Idmealem API running on port 5000
```

## Start the client

In a second terminal:

```powershell
npm run dev
```

The client uses the Vite `/api` proxy and forwards to `http://127.0.0.1:5000`.

## Verify the backend

```powershell
curl.exe -i http://127.0.0.1:5000/health
```

The response must be `200 OK`.

## Check duplicate Node processes

```powershell
netstat -ano | findstr ":5000"
```

Only one Node process should own port 5000.

## Login diagnosis

A `503` from `/api/v1/auth/login` means the database is temporarily unavailable. A `401` means the backend is reachable and the credentials are incorrect.

I no longer send login through a separate Axios client; login uses the same configured API client as the rest of the application.
