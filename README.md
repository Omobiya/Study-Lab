# Study-Lab

Study lab is a dedicated space, physical or virtual, where students work on their learning in a structured, supportive environment.

## StudyHub application

StudyHub is a responsive MVP for organizing private course resources. The web app is built with Next.js and is intended for deployment on Vercel; Supabase provides authentication and the PostgreSQL database.

For the component, request-flow, data, security, deployment, and MVP architecture, see [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md).

For the two-sprint implementation sequence, backlog, acceptance gates, and pilot plan, see [SPRINT_PLAN.md](./SPRINT_PLAN.md).

## Phase 1

- Supabase Auth account creation, sign-in, email confirmation, password reset, sign-out, and profile-name updates
- Dedicated `/login` page linked from the dashboard, with sign-up and password-reset flows
- Private, owner-scoped course folders and resource records protected by row-level security
- Read-only CCMAS curriculum catalog with personal course copies and custom courses
- External-link resource creation, editing API, tags, saved state, and basic search
- Responsive dashboard

Private file upload and downloads are integrated into the dashboard through the Phase 2 storage backend. Richer search and filtering remain planned.

## Phase 2 upload backend

The upload API uses a private Supabase Storage bucket and signed upload URLs, so file bytes go directly to storage rather than through the application server. The backend accepts PDF, DOCX, PPTX, and TXT files up to 25 MB.

1. Apply `supabase/migrations/20261130101500_phase2_private_storage.sql` after the Phase 1 migration.
2. To start an upload, send an authenticated `POST /api/v1/resources/upload` request with `courseId`, `title`, `fileName`, `contentType`, and `fileSize` (bytes). The response contains the private bucket name, storage path, signed URL, and upload token.
3. Upload the file directly to Supabase Storage using the signed URL/token. After the upload succeeds, call `POST /api/v1/resources/upload/complete` with `storagePath`, `title`, `fileName`, and optional `tags` to persist its resource record.
4. Retrieve a short-lived private download URL with `GET /api/v1/resources/:id/download`. Deleting a file resource removes its stored object as well.

In the dashboard, choose **Add resource**, select **Upload a file**, then pick a course and a PDF, DOCX, PPTX, or TXT file up to 25 MB. The dashboard requests a signed upload URL, sends the file directly to private Supabase Storage, and saves the resource metadata when the upload succeeds.

## Run locally

```sh
npm install
npm run dev
```

Open `http://localhost:3000`.

Run the Sprint 1 checks with:

```sh
npm run lint
npm run test
npm run build
```

Tests use Node.js's built-in test runner and the TypeScript compiler already included in the development dependencies.

## Configure Supabase

1. Create a Supabase project.
2. In the Supabase SQL Editor, run `supabase/migrations/20261123155000_phase1_schema.sql`. For private file uploads, also run `supabase/migrations/20261130101500_phase2_private_storage.sql` afterward.
3. Copy the project URL and publishable key from the Supabase project API settings.
4. Add these values to `.env.local` for local development and to the Vercel project environment for deployment:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
   ```

These are public client configuration values; never expose or commit a Supabase service-role key. The app uses Supabase's authenticated API and row-level security rather than a privileged database connection.

In Supabase Auth settings, configure the site URL and allowed redirect URLs for both the local development origin and the deployed Vercel domain. Email confirmation and password reset emails return through `/auth/callback`.

When Supabase is not configured, the public curriculum remains viewable, but authentication and private data features are unavailable. Existing SQLite/Turso data is not automatically migrated. The legacy `data/studyhub.sqlite` file is intentionally excluded from this repository.
