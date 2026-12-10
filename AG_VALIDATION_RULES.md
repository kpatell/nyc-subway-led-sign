# Antigravity Validation Rules

All tasks in this repository must pass every gate below before being marked complete.

## 1. Git & Security Hygiene
- Active branch is **not** `main` (`git branch --show-current`).
- No `.env` files, credentials, or API keys are committed (`server/.env.example` only).
- Git hooks in `.githooks/pre-commit` and `.githooks/commit-msg` are executable (`-x`) and active via `git config --get core.hooksPath` returning `.githooks`.
- All commit messages and PR titles follow Conventional Commits (`commitlint.config.mjs`).

## 2. TypeScript & Code Quality
- `npm run typecheck` (`tsc --noEmit` in both `server/` and `frontend/`) exits `0`.
- Zero uses of `any` or `@ts-ignore` in `server/src/` and `frontend/src/`.
- All internal frontend imports under `frontend/src/` use the `@/` path alias (no `../` relative imports).
- Each React component file under `frontend/src/components/` stays under 150 lines and uses Function Components only.
- Async fetches use `try/catch` with user-visible `toast` error feedback; the LED matrix display is wrapped in an `ErrorBoundary`.
- TailwindCSS uses theme tokens and standard spacing/utility classes (no arbitrary bracket values like `w-[350px]`); interactive elements define `:hover` and `:focus-visible` states.

## 3. Product Spec & Runtime Verification
- `server/` exposes `GET /api/health` and `GET /api/arrivals` grouped by `A30`, `130`, `D18` and `uptown` / `downtown`, sorted ascending in minutes.
- `frontend/` renders the walnut-framed wide 2-row HTML5 `<canvas>` circular RGB LED matrix with 6-slide carousel (`23&8 ▲/▼`, `23&7 ▲/▼`, `23&6 ▲/▼`), Filter Mode A (`ETA >= walkTime`), and color-only ETA urgency (green/amber/white, no `"GO"` text, no `"UPTOWN"`/`"DOWNTOWN"` text in header).
- `npm run lint` and `npm run build` exit `0`.
- `npm run test:hardware` (`python3 -m unittest discover -s hardware/tests -v`) exits `0`, verifying `128×32` bounds/non-overlap, Filter Mode A (`minutes >= walkTime`), slack colors, `90s` `FEED OFFLINE` fallback, and day/night brightness schedules.
- Live `server/` (`:3001`) and `frontend/` (`:5173`) run together cleanly with zero console or runtime errors.
