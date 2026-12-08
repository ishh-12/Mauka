# Mauka — AI Career & Opportunity Copilot

Full-stack MERN application for discovering Freshers, Startup, Product-Based, and FinTech roles across India/Bengaluru, Remote, and Abroad, tailoring ATS resumes & cover letters, and auto-applying in one click.

## Project Structure
- `frontend/` — React + Vite + JavaScript SPA (Bento Grid UI, Carbon Black / Cobalt Blue / Acid Lime)
- `backend/` — Node.js + Express + Mongoose MVC API, AI agents, BullMQ/cron workers, Socket.IO
- `shared/` — Shared constants & validation helpers
- `docs/` — Architecture, API reference, and setup/deployment docs
- `tests/` — Unit, integration, and E2E test suites

## Quick Start
```bash
cd career-copilot
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
npm install
npm run dev
```

Run the independent background worker & 30-minute job discovery scheduler:
```bash
npm run worker
```

## Docker Architecture

The production topology uses separate containers:

```text
Browser
  -> frontend (Nginx, port 8080)
       -> /api/*, /socket.io/* -> backend-api (Node.js, port 5001)
                                  -> MongoDB Atlas
                                  -> Redis/BullMQ
                                  -> backend-worker
                                  -> backend-scheduler
```

File uploads are stored in a Docker volume for local/container deployments. Production deployments should replace local disk storage with managed object storage before horizontal scaling.

### Prerequisites

- Docker Engine or Docker Desktop
- Docker Compose v2
- MongoDB Atlas connection string
- GitHub account with GitHub Container Registry access
- Optional OpenAI, SMTP, and Twilio credentials

### Local Container Setup

```bash
cd career-copilot
cp .env.example .env
# Edit .env and set MONGODB_URI, JWT_SECRET, JWT_REFRESH_SECRET
docker compose up --build -d
docker compose ps
docker compose logs -f
```

Open:

- Frontend: `http://localhost:8080`
- API health: `http://localhost:8080/api/v1/health` or `http://localhost:5001/health`
- Worker health: `docker compose exec backend-worker wget -qO- http://127.0.0.1:5101/health`
- Scheduler health: `docker compose exec backend-scheduler wget -qO- http://127.0.0.1:5102/health`

Docker commands:

```bash
docker compose up --build -d
docker compose down
docker compose down --remove-orphans
docker compose build --no-cache
docker compose logs -f backend-api
docker compose restart backend-api
docker compose ps
docker compose exec backend-api sh
docker compose down -v        # only use this to delete Redis and uploads volumes
```

MongoDB is intentionally external. The Compose Redis and upload volumes persist across normal `down` and `up` commands.

### Environment Variables

Backend variables are listed in `.env.example`. The frontend only receives `VITE_API_URL` at build time. Do not add backend secrets to `VITE_*` variables.

Required in production:

- `MONGODB_URI`
- `JWT_SECRET`
- `JWT_REFRESH_SECRET`
- `CLIENT_URL`
- `ALLOWED_ORIGINS`

Optional integrations:

- `OPENAI_API_KEY`
- `SMTP_*`
- `TWILIO_*`
- `ENCRYPTION_KEY`

The server refuses production startup when required MongoDB or JWT values are missing.

## CI/CD

### Workflows

- `.github/workflows/ci.yml`: lint, tests, build, dependency audit.
- `.github/workflows/docker-build.yml`: GHCR login, frontend/backend image builds, tags, caching and Trivy scans.
- `.github/workflows/deploy.yml`: SSH deployment to an EC2/VM host after a successful image publish.

CI runs for `main`, `development`, and pull requests targeting `main`.

### GitHub Secrets

Repository secrets:

- `DEPLOY_HOST`: production host/IP
- `DEPLOY_USER`: SSH deployment user
- `DEPLOY_SSH_KEY`: private SSH key (corresponding public key in `authorized_keys`)
- `DEPLOY_PORT`: SSH port, normally `22`
- `DEPLOY_PATH`: directory containing the application and compose files
- `GHCR_TOKEN`: PAT with `read:packages` if GHCR images are private

Configure environment secrets through the GitHub `production` environment for additional deployment protection.

The server `.env` must be created on the host and contain `MONGODB_URI`, JWT secrets, CORS settings, and optional integrations. Never commit it.

### Container Registry

The workflows publish:

- `ghcr.io/<owner>/mauka-frontend:<sha>`
- `ghcr.io/<owner>/mauka-frontend:latest`
- `ghcr.io/<owner>/mauka-backend:<sha>`
- `ghcr.io/<owner>/mauka-backend:latest`

GitHub Actions obtains package write permission using `GITHUB_TOKEN`. Private package pulls on a server require `GHCR_TOKEN`.

### Production Deployment

On the production host:

```bash
mkdir -p /opt/mauka
cd /opt/mauka
cp .env.example .env
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml ps
```

The deployment workflow:

1. Runs only after successful CI and image publishing.
2. Logs in to GHCR.
3. Pulls and starts the commit-SHA-tagged images.
4. Checks frontend and API health.
5. Saves the new successful tag.
6. Rolls back to the previous successful tag if health checks fail.

Workers and schedulers are restarted with the same backend image and process-specific commands.

## Security and Operations

- Containers run as non-root where practical.
- Redis is not published to the host in Compose.
- API binds only on localhost in the production Compose overlay.
- CORS is restricted through `ALLOWED_ORIGINS`.
- `/health` is used for API liveness.
- `/health` on port `5101` is used for worker liveness.
- `/health` on port `5102` is used for scheduler liveness.
- Trivy fails image publication on unfixed critical/high vulnerabilities.
- Application and container logs can be viewed with `docker compose logs`.

## Troubleshooting

- **Compose says a required variable is unset:** copy `.env.example` to `.env` and set MongoDB/JWT values.
- **MongoDB connection failure:** verify the Atlas IP allowlist and URI.
- **Redis unavailable:** inspect `docker compose logs redis` and ensure `REDIS_URL=redis://redis:6379`.
- **Frontend cannot reach API:** verify `/api/` proxy and `ALLOWED_ORIGINS`.
- **Worker jobs do not run:** set `USE_EXTERNAL_WORKER=true`, start the worker, and inspect BullMQ logs.
- **401 Socket.IO connections:** confirm `CLIENT_URL` and `ALLOWED_ORIGINS` match the browser origin.
