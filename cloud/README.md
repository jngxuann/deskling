# Deskling Cloud (`cloud/`)

Web landing page and backend service for **Deskling** — *"Your little companion for healthier workdays."*

## Tech Stack

- **Framework:** Next.js (App Router, standalone output)
- **Language:** TypeScript + React
- **Styling:** Tailwind CSS (warm cream, sage green, and soft pastel palette)
- **Deployment Target:** Google Cloud Run (Docker container)

## Local Development

```powershell
cd cloud
Copy-Item .env.example .env.local
npm.cmd install
npm.cmd run dev
```

- Website: http://localhost:3000
- Health check: http://localhost:3000/api/health (`{"status":"ok"}`)

## Production Build & Server

```powershell
cd cloud
npm.cmd run build
npm.cmd run start
```

The production server listens on `0.0.0.0` and uses the `PORT` environment variable (defaulting to `8080`).

## Google Cloud Run Deployment

Build and deploy from inside `cloud/`:

```powershell
cd cloud
gcloud run deploy deskling-web --source . --region asia-southeast1 --allow-unauthenticated
```
