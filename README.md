# NovaDesk UI

NovaDesk is a React/Vite interface for the NovaDesk helpdesk backend. It includes
the support chat and a shared PDF knowledge base for uploading documents,
tracking ingestion, asking cited questions, and escalating an answer to a support
ticket.

## Run locally

The UI expects the backend at `http://localhost:9191` by default. Start the
backend first; this UI does not provide a local RAG or vector-search fallback.

### 1. Start the backend and its local services

Use the separate [helpdesk-bot backend repository](https://github.com/akshat-k/helpdesk-bot).
It requires Java 21+, Maven 3.8+, Docker Compose, a Google OAuth client, and a
Gemini API key. Configure the OAuth client's authorized redirect URI as
`http://localhost:9191/v1/auth/callback`. The backend's development login
redirects back to `http://localhost:5173`, so keep the UI on that origin for
local use.

In the backend repository root, start the databases, Kafka, MinIO, and the
local observability services:

```powershell
docker compose up -d
docker compose ps
```

Wait until MySQL, Kafka, `postgres-rag`, and MinIO are healthy and `minio-init`
has completed. Compose initializes the pgvector schema and creates the
`helpdesk-documents` bucket with local browser CORS rules that expose the S3
`ETag` header required by multipart uploads.

In the same PowerShell window where you will run the backend, set your own
credentials. Keep secrets out of source control:

```powershell
$env:GOOGLE_CLIENT_ID = "your-google-oauth-client-id"
$env:GOOGLE_CLIENT_SECRET = "your-google-oauth-client-secret"
$env:ALLOWED_DOMAIN = "your-company.com"
$env:GEMINI_API_KEY = "your-gemini-api-key"

# Optional, for email notifications when tickets are created:
$env:MAIL_USERNAME = "your-email@gmail.com"
$env:MAIL_PASSWORD = "your-gmail-app-password"
$env:SUPPORT_TEAM_EMAIL = "your-support-inbox@example.com"

mvn spring-boot:run
```

The backend's `dev` profile supplies local MinIO and PostgreSQL defaults. Its
`.env` file is used by Docker Compose for service configuration; Spring Boot
does not automatically load `.env` into the backend process. See the backend
[README](https://github.com/akshat-k/helpdesk-bot#setup--configuration) for
other environment variables and deployment setup.

### 2. Start this UI

From this repository:

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Open `http://localhost:5173`, choose **Continue with Google**, and sign in with
an account in the backend's allowed email domain. The `.env.example` value
points the UI at `http://localhost:9191`; change `VITE_API_BASE_URL` in `.env`
only if your backend uses a different origin. Vite reads this value at build
time. For a Docker build, pass it as a build argument:

```powershell
docker build --build-arg VITE_API_BASE_URL=http://localhost:9191 -t novadesk-ui .
```

### 3. Use the shared PDF knowledge base

1. In the signed-in chat workspace, choose **Knowledge base** in the sidebar.
2. Select or drop a PDF (up to 2 GiB). The browser sends multipart chunks to
   the backend-issued presigned MinIO URLs; do not point `VITE_API_BASE_URL` at
   MinIO.
3. Wait for the document status to become **Ready**. Ingestion runs
   asynchronously on the backend. PDFs need selectable text; scanned or
   image-only files need OCR before upload.
4. Ask a question. The answer includes source file names and page numbers when
   the backend returns citations.
5. If you still need help, choose **Create a support request** under the
   answer. The backend creates a ticket for the signed-in user and returns its
   ticket ID.

The library is shared across authenticated users. Document status and the
library are loaded from the backend; question history is kept in the current
browser tab's session storage and is cleared when you sign out.

## Configuration and troubleshooting

| Setting | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:9191` | Backend origin for authenticated API requests |

- If sign-in or API requests fail, make sure the backend is running and the
  OAuth client, allowed email domain, and Gemini API key are configured.
- Keep the UI at `http://localhost:5173` for the backend's local auth redirect
  and default API CORS origin.
- If an upload cannot start or finish, check that MinIO and `minio-init` are
  ready and that the browser can reach `http://localhost:9000`. The bucket CORS
  policy must allow the UI origin and expose `ETag`.
- Uploading a PDF only stores it. The backend extracts text, creates embeddings,
  and indexes chunks asynchronously; only **Ready** documents can be searched.
- `docker compose down` stops the backend's local services while keeping their
  data volumes. Removing volumes also deletes local database, Kafka, and
  document data.

## Build

```powershell
npm run build
```
