# Snehal AI World API

## Run locally

Requires Node.js 20 or newer.

```bash
cd backend
npm start
```

Visit `http://localhost:3000/api/health` for a health check and `/api/capabilities` for integration status.

## Deployment

Deploy the `backend` directory to a Node.js hosting provider with start command `npm start` and set `ALLOWED_ORIGINS=https://snehalk1409-a11y.github.io`.

## Important

This is an initial scaffold, not a working AI video service. `/api/videos` returns HTTP 503 until a secure authenticated video queue and engine are implemented. Do not commit Razorpay keys, Supabase service keys, or AI provider secrets. Configure them only in the hosting provider's private environment settings.
