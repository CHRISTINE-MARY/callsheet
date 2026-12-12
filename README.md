# Callsheet

React/Vite frontend in `frontend/`, Express API and Supabase client in `backend/`.
The frontend calls the API; only the backend connects to Supabase.

## Requirements

- Node.js 22 or newer and npm
- A Supabase project

## Local setup

1. In the Supabase dashboard, open **SQL Editor** and run
   `backend/supabase/migrations/202612120001_initial_schema.sql`,
   `backend/supabase/migrations/202612120002_scene_cast_members.sql`, and
   `backend/supabase/migrations/202612120003_nullable_scene_cast_names.sql`, and
   `backend/supabase/migrations/202612120004_atomic_scene_import.sql`
   in order.
2. Copy `backend/.env.example` to `backend/.env`, then set `SUPABASE_URL` and
   `SUPABASE_ANON_KEY` from the Supabase project's API settings. To enable
   AI scene import, also set `NVIDIA_API_KEY`; optionally set `NVIDIA_MODEL`
   to a model ID available to your NVIDIA NIM account. Keep provider keys
   server-side and out of frontend configuration.
3. Copy `frontend/.env.example` to `frontend/.env`.
4. From the repository root, run `npm install` and then `npm run dev`.
5. Open <http://localhost:5173>. The backend health endpoint is
   <http://localhost:3001/api/health>.

## Workspace commands

- `npm run dev` starts backend and frontend together.
- `npm run build` builds both workspaces.
- `npm run typecheck` type-checks both workspaces.
- `npm start` starts the backend and serves the built frontend from the same port.

## Vercel Services deployment

The root `vercel.json` defines separate `backend` and `frontend` services on
one Vercel project. Set the Vercel project framework to **Services**, then add
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and (if using AI import) `NVIDIA_API_KEY`
and optional `NVIDIA_MODEL` as project environment variables. The browser uses
same-origin `/api` paths, which Vercel routes to the backend service.
