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

4. Stop all containers when finished:

   ```bash
   docker compose down
   ```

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

## Optional External Integrations

AgriWise starts cleanly without external API keys. The following integrations activate only when configured in `.env`:

- **Google Earth Engine (`GEE_SERVICE_ACCOUNT`, `GEE_PRIVATE_KEY_JSON` or `GEE_PRIVATE_KEY_PATH`, `GEE_PROJECT_ID`)**: Enables real Sentinel-2 NDVI retrieval via `POST /api/fields/{field_id}/observations/fetch`.
- **Ollama (`OLLAMA_BASE_URL`, `OLLAMA_MODEL=qwen3.5:4b`)**: Enables local agricultural Q&A via `POST /api/assistant/query`. When Ollama is not running, the assistant returns `503` with grounded field context rather than fabricating answers.
- **Gemini (`GEMINI_API_KEY`, `GEMINI_TRANSCRIBE_MODEL=gemini-3.5-transcribe`)**: Enables Hindi/Hinglish voice transcription via `POST /api/voice/transcribe`. When unconfigured, the frontend falls back to browser `SpeechRecognition` where supported.
