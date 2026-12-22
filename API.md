# DesignForge REST API Reference

Base URL: `http://localhost:4000/api`

## Health
- `GET /health` — Service status, active `storageBackend` (`postgresql` | `json-file`), `aiProvider`, and `codeRunner`.

## Authentication (`/api/auth`)
- `POST /auth/signup` — Create learner account `{ email, username, password, displayName? }`
- `POST /auth/login` — Sign in `{ email, password }` → returns JWT `token` + `user`
- `POST /auth/logout` — Sign out
- `GET /auth/me` *(Auth)* — Current profile, achievements, bookmarks
- `PATCH /auth/profile` *(Auth)* — Update displayName, bio, title, editorLang

## Core Platform
- `GET /dashboard` — Metrics, daily challenges, recent designs, weekly XP, skill breakdown, leaderboard preview
- `GET /components` — Full 36-item HLD component catalog
- `GET /problems?category=LLD|HLD&difficulty=EASY|MEDIUM|HARD&search=...` — Problem catalog
- `GET /problems/:idOrSlug?revealSolution=true` — Detailed problem brief (solution locked by default)
- `POST /problems/:id/bookmark` *(Auth)* — Toggle problem bookmark
- `GET /patterns` — All 14 GoF design patterns
- `GET /patterns/:slug` — Single design pattern details + UML + multi-language code
- `GET /roadmaps?track=LLD|HLD` — Structured learning roadmaps & completion status
- `POST /lessons/:lessonId/complete` *(Auth)* — Mark lesson complete and award XP

## Designs, Sharing & Versioning
- `GET /designs` *(Auth)* — List user's saved designs
- `GET /designs/:id` — Fetch design (private requires owner/admin)
- `GET /designs/share/:shareToken` — Public read-only shared blueprint
- `POST /designs` *(Auth)* — Create or update design (auto-snapshots `DesignVersion`)
- `DELETE /designs/:id` *(Auth)* — Delete design

## Engines
- `POST /validate` — Heuristic HLD architecture validation `{ nodes, edges }`
- `POST /simulate` — System design capacity, latency, throughput, storage & chaos simulator
- `POST /code/run` — Safe code verification sandbox (delegates to Judge0 if configured; otherwise static OOP verifier)
- `POST /evaluate` — Multi-criteria LLD/HLD Evaluation Engine (0–100 score + rubric + risks + suggestions)

## Interview Simulator *(Auth)*
- `GET /interviews` — User's interview sessions
- `POST /interviews/start` — Start 10-stage session `{ problemId, nodes?, edges? }`
- `POST /interviews/:id/message` — Submit candidate turn & get interviewer follow-up
- `POST /interviews/:id/finish` — End interview & generate scored final report

## Analytics & Leaderboard
- `GET /leaderboard` — Global ranking by XP
- `GET /analytics` *(Auth)* — Score trends, XP ledger, practice history, achievements

## Admin *(Auth + ADMIN Role)*
- `GET /admin/overview` — Platform stats, users, problems, patterns, topics
- `POST /admin/problems` — Publish new LLD/HLD problem
- `PATCH /admin/problems/:id/daily` — Toggle Daily Challenge flag
- `PATCH /admin/users/:id/role` — Update user role or active state

## WebSocket (Socket.IO)
- Path: `/socket.io`
- Events: `join-room` `{ roomId, userName }`, `diagram-update` `{ roomId, nodes, edges }`
- Broadcasts: `room-presence`, `diagram-sync`
