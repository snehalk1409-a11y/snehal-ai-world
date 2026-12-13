# Snehal AI World — Backend architecture

This repository contains an initial Node.js API at `backend/server.js`, deployed separately from Jatav Finance and Aai Baba Fashion.

## What is running now
- `GET /api/health`: basic server health
- `GET /api/capabilities`: truthful feature readiness
- `POST /api/videos`: returns 503 until authenticated generation is configured; does not charge credits

## Next implementation stages
1. Create a **separate** Supabase project for Snehal AI World (the current Supabase organization has reached its free-project limit).
2. Add Supabase Auth JWT verification on every user-owned endpoint.
3. Add tables: `profiles`, `video_jobs`, `credit_ledger`, `payments`, `characters`. Enforce user ownership with RLS and server-side authorization.
4. Add private object storage for uploads and generated videos, signed URLs, file-size and type limits.
5. Integrate Razorpay: create orders server-side, verify signatures and webhooks, deduplicate events, credit users via an atomic ledger transaction.
6. Add queue + worker for AI generation, with job states, retries, concurrency limits and provider/GPU adapter. **Do not promise video generation until a GPU or provider is configured and tested.**
7. Add admin-only endpoints using server-controlled roles, audit logs, abuse/rate limiting, monitoring and load testing.

## Security
- Never store Supabase service-role credentials, Razorpay secrets, or GPU/provider tokens in GitHub Pages or frontend JavaScript.
- Use Render secret environment variables and least-privilege service access.
- Do not mix user data from the other two businesses.
- Payments and credit balances must be authoritative on the backend, not in browser local storage.

## Production note
This is an architecture plan, **not a claim that the integrations are already working**.
