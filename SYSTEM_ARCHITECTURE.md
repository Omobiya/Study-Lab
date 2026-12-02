# StudyHub System Architecture

## 1. Architecture overview

StudyHub uses a modular, server-assisted web architecture. Next.js renders the responsive interface and exposes versioned REST-style API routes. Supabase provides authentication, PostgreSQL persistence, private file storage, signed URLs, and row-level security.

```mermaid
flowchart LR
    Student[Student browser]

    subgraph Vercel["Vercel / Next.js"]
        UI["React dashboard<br/>Next.js App Router"]
        API["Server route handlers<br/>/api/v1"]
        Proxy["Proxy / auth guard"]
    end

    subgraph Supabase["Supabase"]
        Auth["Auth<br/>email/password and recovery"]
        DB[("PostgreSQL<br/>profiles, courses, resources,<br/>saved resources")]
        Storage[("Private Storage<br/>studyhub-resources")]
    end

    Student --> UI
    UI --> Proxy
    Proxy --> API
    UI -->|authenticated API requests| API
    API --> Auth
    API --> DB
    UI -->|1. signed upload URL| API
    UI -->|2. direct file upload| Storage
    API -->|3. signed download URL| Storage
    DB -. "Row-level security" .-> API
    Storage -. "owner/course path policies" .-> UI
```

## 2. Main components

| Component | Responsibility |
|---|---|
| Next.js React interface | Dashboard, course catalogue, authentication forms, resource management, search/filter UI, and responsive presentation |
| Next.js proxy | Session claim validation and protected-route handling |
| API route handlers | Authentication and data operations, validation, ownership checks, signed-URL creation, and HTTP responses |
| Supabase Auth | Account registration, sign-in, sign-out, email confirmation, password reset, and sessions |
| Supabase PostgreSQL | Profiles, personal courses, resource metadata, saved-resource relationships, and constraints |
| Supabase Storage | Private PDFs, DOCX, PPTX, and TXT files stored below an owner/course path |

## 3. Request flows

### Account and session flow

1. The browser calls `GET /api/v1/auth` to inspect the session.
2. Registration, sign-in, and recovery operations use `POST /api/v1/auth`.
3. The server creates a Supabase server client from the request cookies.
4. Supabase Auth establishes the session and the auth trigger creates a matching profile.
5. Sign-out uses `DELETE /api/v1/auth`.
6. Email confirmation and password recovery return through `/auth/callback`, which exchanges the callback code for a session.
7. Authenticated profile-name updates use `PATCH /api/v1/auth` and update the caller's own profile row.

### Course flow

1. `/api/v1/courses` combines the read-only CCMAS catalogue with owner-scoped personal courses.
2. Authenticated users copy catalogue courses or create custom courses.
3. Database policies ensure that users can only read and mutate courses where `owner_id` equals their authenticated user ID.

### Link resource flow

1. The interface sends resource metadata to `POST /api/v1/resources`.
2. The API verifies authentication and course ownership.
3. PostgreSQL stores the external URL, tags, course relationship, and resource metadata.

### File resource flow

1. The interface sends file name, content type, size, title, and course ID to `POST /api/v1/resources/upload`.
2. The API verifies authentication, course ownership, format, MIME type, and the 25 MB limit.
3. Supabase issues a two-hour signed upload URL for a path shaped as `<user-id>/<course-id>/<uuid>.<extension>`.
4. The browser uploads the file bytes directly to private Supabase Storage.
5. The interface calls `POST /api/v1/resources/upload/complete`.
6. The API verifies the storage object and creates matching PostgreSQL metadata.
7. Downloads call `GET /api/v1/resources/:id/download` to obtain a short-lived signed URL.

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Next.js API
    participant S as Supabase Storage
    participant D as Supabase PostgreSQL

    B->>A: POST /resources/upload
    A->>D: Verify course ownership
    A->>S: Create signed upload URL
    A-->>B: Signed URL and storage path
    B->>S: Upload file bytes directly
    B->>A: POST /resources/upload/complete
    A->>S: Verify object, MIME type, and size
    A->>D: Insert resource metadata
    D-->>A: Resource record
    A-->>B: Resource created
```

## 4. Data model

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : creates
    AUTH_USERS ||--o{ COURSES : owns
    COURSES ||--o{ RESOURCES : contains
    AUTH_USERS ||--o{ SAVED_RESOURCES : saves
    RESOURCES ||--o{ SAVED_RESOURCES : is_saved_by

    AUTH_USERS {
        UUID id PK
    }
    PROFILES {
        UUID id PK_FK
        TEXT full_name
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }
    COURSES {
        UUID id PK
        UUID owner_id FK
        TEXT catalog_course_id
        VARCHAR title
        VARCHAR code
        TEXT color
        INTEGER level
        INTEGER semester
    }
    RESOURCES {
        UUID id PK
        UUID owner_id FK
        UUID course_id FK
        VARCHAR title
        TEXT kind
        TEXT detail
        VARCHAR external_url
        TEXT storage_path
        TEXT tags
    }
    SAVED_RESOURCES {
        UUID user_id PK_FK
        UUID resource_id PK_FK
    }
```

The database separates external-link resources and uploaded files:

- `LINK` resources require an HTTP(S) URL and cannot contain a storage path.
- `PDF`, `DOC`, and `PPT` resources require a private storage path and cannot contain an external URL.
- Resources belong to one course and one owner.
- Tags are stored as PostgreSQL arrays.
- Saved resources use a composite key of user and resource.

## 5. Security and isolation

- Supabase Auth is the identity provider.
- API operations retrieve the authenticated user through `auth.getUser()`.
- PostgreSQL row-level security is enabled for profiles, courses, resources, and saved resources.
- Each table has owner-scoped policies for its permitted operations.
- Resource inserts also verify that the course belongs to the authenticated owner.
- The private storage bucket accepts only PDF, DOCX, PPTX, and TXT objects up to 25 MB.
- Storage object paths begin with the authenticated user ID and course ID.
- Storage policies verify that the path owner and course owner match the authenticated user.
- Signed upload and download URLs are short-lived and are not stored as permanent public links.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is public application configuration; service-role credentials must not be exposed to the client.
- Public curriculum/course content remains available when Supabase is not configured, while private features return unavailable or authentication errors.

## 6. API surface

| Area | Routes | Purpose |
|---|---|---|
| Authentication | `/api/v1/auth`, `/auth/callback` | Session, registration, sign-in, sign-out, password recovery, profile updates |
| Courses | `/api/v1/courses`, `/api/v1/courses/:id` | Catalogue and personal-course operations |
| Resources | `/api/v1/resources`, `/api/v1/resources/:id` | Create, list, update, save, and delete resources |
| File upload | `/api/v1/resources/upload`, `/api/v1/resources/upload/complete` | Prepare direct upload and persist metadata |
| File download | `/api/v1/resources/:id/download` | Create a short-lived private download URL |

## 7. Deployment topology

- Local development: Next.js development server plus a configured Supabase project.
- Production: Next.js application and server route handlers deployed on Vercel.
- Data: Supabase-hosted PostgreSQL and Auth.
- Files: Supabase private Storage bucket.
- Configuration: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Database setup: apply the Phase 1 migration first, then the private-storage migration.

## 8. MVP boundaries

The current architecture implements:

- Student accounts and password recovery
- Read-only curriculum catalogue
- Personal and custom course folders
- External-link resources
- Private uploaded documents
- Tags, saved resources, basic search, and dashboard filters

The MVP does not include:

- A student-to-student sharing model
- A public content model
- An administrative UI
- Cross-user resource moderation
- Offline synchronisation
- Advanced full-text search
- Per-user storage quota accounting

These items may require additional services or schema changes and should not be inferred from the owner-scoped MVP design.
