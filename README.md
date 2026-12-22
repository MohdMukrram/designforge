# DesignForge — The Complete System Design Practice Lab

DesignForge is an interactive full-stack System Design Practice Lab combining:
- **LLD Lab**: Interactive UML Class, Object, Sequence, Activity & State Machine editor (`@xyflow/react`) + offline-bundled Monaco Coding Workspace (TypeScript, Python, Java, C++).
- **HLD Lab**: Figma-like infinite architecture canvas with 36+ draggable components across 7 categories, protocol/direction edges, real-time heuristic **Architecture Validation Engine**, and collapsible **System Design Simulator**.
- **System Design Simulator**: Interactive traffic/latency/throughput/utilization/storage charts (`recharts`) + 5 one-click chaos scenarios.
- **Problem Library**: **15 complete LLD** problems and **20 complete HLD** problems (reference architectures stay hidden until attempted or explicitly revealed).
- **Design Patterns Library**: All **14 essential GoF patterns** with visual UML, multi-language implementations, trade-offs, and interactive exercises.
- **Guided Roadmaps**: Structured LLD & HLD tracks with concept lessons, Mermaid visual examples, mini-projects, and quizzes.
- **Interview Simulator**: 10-stage mock interview loop with live timer, optional attached blueprint snapshot, configurable OpenAI/Gemini provider, built-in rule-based fallback, and scored evaluation report.
- **Architecture Playground**: Free-play canvas with undo/redo, copy/paste, grouping, version history, PNG/SVG/JSON/Mermaid export, public share links (`/share/:token`), and **Socket.IO live collaboration rooms**.
- **Accounts, Analytics, Leaderboard & RBAC Admin Console**.

---

## Local Setup

### Prerequisites
- Node.js 20+ (verified on v24.14.1)
- npm 10+
- Optional: Docker Desktop (for PostgreSQL + Redis full stack)

### Option A: Quick Local Dev (Zero DB Setup Required)
DesignForge includes a full **PostgreSQL Prisma schema** (`server/prisma/schema.prisma`) AND an automatic persistent local JSON store fallback (`server/data/designforge-db.json`) when PostgreSQL isn't reachable (`STORAGE_MODE=auto`).

```bash
# 1. Install dependencies (already done if cloned/generated here)
npm install
npm --prefix server install
npm --prefix client install

# 2. Copy environment template (optional)
cp .env.example .env

# 3. Run backend + frontend together
npm run dev
```

- Frontend: http://localhost:5173
- Backend API & Socket.IO: http://localhost:4000
- Health check: http://localhost:4000/api/health

### Option B: Full PostgreSQL + Redis via Docker Compose
```bash
docker compose up --build
```
To seed PostgreSQL after services are healthy:
```bash
npm run db:generate
npm run db:push
npm run db:seed
```

---

## Demo Accounts (Seeded)
| Role | Email | Password |
| --- | --- | --- |
| Learner (`USER`) | `demo@designforge.dev` | `DesignForge@123` |
| Administrator (`ADMIN`) | `admin@designforge.dev` | `AdminForge@123` |

---

## Environment Variables (Optional Integrations)
See [.env.example](./.env.example):
- `STORAGE_MODE`: `auto` (default), `postgres`, or `file`.
- `DATABASE_URL`: PostgreSQL connection string for Prisma.
- `REDIS_URL`: Optional Redis URL.
- `AI_PROVIDER`, `OPENAI_API_KEY`, `GEMINI_API_KEY`: Optional LLM interviewer provider. When unset, DesignForge uses its built-in **10-stage rule-based interviewer fallback**.
- `JUDGE0_API_URL`, `JUDGE0_API_KEY`: Optional remote isolated code execution sandbox.

> **Code Execution Security Notice:** DesignForge **NEVER** executes untrusted user C++, Java, Python, or TypeScript code on the application server. Without `JUDGE0_API_URL`, it runs a safe deterministic static/syntax/OOP contract verifier.

---

## Running Tests & Builds
```bash
# Build backend + frontend
npm run build

# Run backend API, security, validator, simulator, interview tests
npm --prefix server run test
```

---

## Known Limitations & Honest Notes
1. **Runtime DB Mode**: In environments without a running PostgreSQL instance, `STORAGE_MODE=auto` transparently persists all state to `server/data/designforge-db.json`. Set `STORAGE_MODE=postgres` to require PostgreSQL via Prisma.
2. **Code Runner**: Without an external Judge0 sandbox, code verification uses static syntax & OOP contract checks rather than compiling/running arbitrary binaries.
3. **Simulations & Validation**: All simulator metrics and architecture validation warnings are **educational heuristics/estimates**, not production performance guarantees.
4. **AI Interviewer**: Without `OPENAI_API_KEY` or `GEMINI_API_KEY`, the interviewer uses a structured rule-based engine evaluating reasoning signals and attached diagram nodes.
