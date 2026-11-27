# OSON FAN

QR orqali ochiladigan 3D va AR ta’lim platformasi. Talaba darslikdagi QR kodni skanerlaydi — mavzu brauzerda darhol ochiladi; ilova o‘rnatish va ro‘yxatdan o‘tish shart emas.

*Sayxunobod tumani, 23-maktab · «Raqamli avlod qizlari» tanlovi.*

## Quick start (web only — no database needed)

```powershell
npm install
npm run dev:web
```
Open http://localhost:5173 · try a QR link: http://localhost:5173/t/odam-yuragi · legacy link: http://localhost:5173/?mavzu=11

## Full stack

```powershell
copy .env.example .env   # set POSTGRES_PASSWORD and JWT_ACCESS_SECRET
docker compose up --build
docker compose exec api npm run db:seed
```
Web: http://localhost:8080 · API docs (non-production): http://localhost:3000/api/docs when running the API locally with `npm run dev:api`.

## Scripts

| Command | What it does |
|---|---|
| `npm test` | shared (Vitest) + web (Vitest/RTL) + api (Jest + supertest) |
| `npm run build` | builds shared, web, api |
| `npm run models:build` | regenerates `apps/web/public/models/*.glb` from the procedural generators |
| `npm run content:migrate` | re-extracts the 20 topics from `legacy/index.html` |
| `npm run models:realistic` | builds realistic model variants from `assets-src/` (see [assets-src/README.md](assets-src/README.md)) into `apps/web/public/models/real/` |

## Layout
`legacy/` original app (untouched) · `packages/shared` content, schemas, quiz logic · `apps/web` React app · `apps/api` NestJS API · `docs/` audit, requirements, architecture, schema, roadmap, decisions.

Start with [docs/PROJECT_AUDIT.md](docs/PROJECT_AUDIT.md).
