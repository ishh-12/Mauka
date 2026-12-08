# Mauka — System Architecture

Mauka follows a modular monolith MERN architecture with strict separation between the React + Vite frontend (`frontend/`) and the Node.js + Express backend (`backend/`), plus independent background worker (`backend/worker.js`) and cron scheduler (`backend/schedulers/`) processes.

## Backend Layering (MVC + Agents)
- **Routes (`backend/routes/`)**: HTTP endpoint definitions and middleware wiring only.
- **Middleware (`backend/middleware/`)**: JWT authentication, Zod validation, rate limiting, permissions, and centralized error handling.
- **Controllers (`backend/controllers/`)**: Request parsing, service/agent invocation, and standardized `ApiResponse` formatting.
- **Services (`backend/services/`)**: Domain orchestration, resume parsing, storage, and seeding.
- **Agents (`backend/agents/`)**: Specialized AI & deterministic fallback agents for Job Discovery, Eligibility, Matching, ATS Resume Tailoring, Cover Letters, LinkedIn Optimisation, and Auto-Apply.
- **Queues, Workers & Schedulers (`backend/queues/`, `backend/workers/`, `backend/schedulers/`)**: BullMQ queues with non-blocking in-process fallback when Redis is absent, plus a 30-minute job discovery cron scheduler that runs independently of the frontend.
- **Sockets (`backend/sockets/`)**: Authenticated Socket.IO channels for real-time agent status and notifications.
