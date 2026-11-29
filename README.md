# AgriWise

AgriWise is a geospatial precision agriculture platform foundation built with a **Next.js (App Router + TypeScript + Tailwind CSS)** frontend, a **Python FastAPI** backend, and **PostgreSQL + PostGIS**.

## Milestone 1 Scope

- Next.js App Router + TypeScript + Tailwind CSS frontend (`frontend/`)
- Python FastAPI backend (`backend/`) with `/health` endpoint verifying PostgreSQL and PostGIS
- PostgreSQL 16 + PostGIS 3.4 database configuration (`db/init.sql`)
- Initial AgriWise dashboard styled in forest green, lime accents, and warm off-white
- Clearly labelled **Demo Mode** (static sample data; no external integrations connected)
- Docker Compose orchestration (`docker-compose.yml`) requiring no real API keys

## Quick Start (Docker Compose)

1. Copy the example environment file:

   ```bash
   cp .env.example .env
   ```

2. Start all services (PostgreSQL/PostGIS, FastAPI backend, Next.js frontend):

   ```bash
   docker compose up --build
   ```

3. Open the services:
   - Frontend Dashboard: <http://localhost:3000>
   - Backend Health Check: <http://localhost:8000/health>
   - Backend API Docs: <http://localhost:8000/docs>

## Local Development (Without Docker)

### Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

Run backend tests:

```bash
cd backend
pytest
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Run frontend checks:

```bash
cd frontend
npm run typecheck
npm run lint
npm run build
```

## Demo Mode

By default, `DEMO_MODE=true` and `NEXT_PUBLIC_DEMO_MODE=true` are enabled so the dashboard renders a clearly labelled **DEMO MODE ACTIVE** banner and sample farm parcels without any external API keys or live sensor/satellite connections.
