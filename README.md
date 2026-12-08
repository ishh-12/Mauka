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
