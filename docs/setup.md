# Setup & Deployment Guide

## Local Development
1. Copy environment templates:
   - `cp backend/.env.example backend/.env`
   - `cp frontend/.env.example frontend/.env`
2. Install dependencies from `career-copilot/`:
   - `npm install`
3. Start API + Frontend together:
   - `npm run dev`
4. (Optional) Start independent background worker + scheduler process:
   - `npm run worker`

## Production Deployment
- **Backend API + Worker**: Deploy `career-copilot/render.yaml` to Render (Web Service running `node backend/server.js` + Background Worker running `node backend/worker.js`) with `MONGODB_URI` (MongoDB Atlas) and `JWT_SECRET` / `JWT_REFRESH_SECRET` configured.
- **Frontend**: Deploy `career-copilot/frontend` to Vercel (`npm run build`, output `dist/`) with `VITE_API_URL` pointing to your deployed backend `/api/v1` URL.
