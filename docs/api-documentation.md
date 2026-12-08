# Mauka — API Documentation

Base URL: `/api/v1`

- `GET /health` — Service health check
- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`
- `GET /profile`, `PUT /profile`, `POST /profile/resume/upload`
- `GET /jobs` (supports `category=fresher|startup|product|fintech|ai`, `location`, `workMode`, `source`, `search`)
- `GET /jobs/recommended`, `POST /jobs/discover`, `POST /jobs/analyse-all`, `POST /jobs/:id/analyse`
- `GET /resumes`, `POST /resumes/generate`, `POST /resumes/:id/regenerate`, `GET /resumes/:id/download`
- `GET /resumes/cover-letters`, `POST /resumes/cover-letters/generate`, `GET /resumes/cover-letters/:id/download`
- `GET /applications`, `POST /applications/quick-apply`, `PATCH /applications/:id/status`
- `GET /billing/plans`, `POST /billing/subscribe`
- `GET /agent/status`, `POST /agent/start`, `POST /agent/pause`, `POST /agent/linkedin-optimise`
- `GET /analytics`, `GET /notifications`, `GET /permissions`
