# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.

## Project overview

ZZLink is a WhatsApp link generator — a web port of the ZapLink Flutter app. The user types or pastes a phone number (Brazil by default, eight countries available) and the app produces a `https://wa.me/<number>` link with copy, share, QR code, and direct-open actions.

**Stack:** Vite + TypeScript (no framework), Alpine.js for reactivity, `qrcode` for QR generation. Both come from npm.

## Commands

```bash
npm run dev          # Vite dev server at http://localhost:5173
npm run build        # tsc --build (type-check) then vite build → dist/
npm run preview      # Serve the dist/ build locally

npm run lint         # ESLint on the whole project (warnings fail)
npm run lint:fix     # ESLint with --fix
npm run format       # Prettier on .ts, .css and index.html
npm run format:check # Prettier check (no writes)

npm test             # Vitest single run
npm run test:watch   # Vitest in watch mode
npm run test:coverage # Vitest with V8 coverage
npm run test:e2e     # Playwright against dist/ (build first)

npm run verify       # Everything: lint, format check, unit tests, build, browser tests

# Run a single test file
npx vitest run src/phone.test.ts
npx playwright test e2e/phone.spec.ts

# Once per machine, before the browser tests
npx playwright install chromium
```

Run `npm run verify` before considering a change done. CI runs the same script.

Pre-commit hook (Husky + lint-staged) runs `eslint --fix` and `prettier --write` on staged `.ts` files, and `prettier --write` on staged `.css` files and `index.html`.

Pre-push hook runs `npm run verify`, and a failure blocks the push.

## Architecture

### Alpine.js integration pattern

Alpine.js and its focus plugin are imported and started in `src/main.ts`. This entry point ([src/main.ts](src/main.ts)) registers a single component by assigning `window.zzlink`, which `index.html` references via `x-data="zzlink()"`.

All component state and methods live in the object returned by `window.zzlink()`. Methods use `this: ZZLinkData` explicit typing to get type safety inside the object literal — this is intentional and why `unicorn/no-this-outside-of-class` is disabled.

The Alpine magic property `$watch` is declared in the `ZZLinkData` interface in `main.ts`. Alpine calls `init()` by itself, so do not add `x-init`.

### Module responsibilities

| File | Purpose |
|---|---|
| `src/phone.ts` | Pure functions, testable without DOM. `parsePhoneInput` detects the country code and refuses ambiguous text; it never cuts digits, because a shortened number would lead to someone else. `toWaUrl` expects the full international number. |
| `src/toast.ts` | Pure factory `createToastController` — timer management for show/hide. Testable without DOM. |
| `src/qr.ts` | Draws, clears and downloads the QR code. Imports `qrcode` on demand, in its own chunk. |
| `src/main.ts` | Alpine component wiring — bridges the pure modules to Alpine reactive state. |
| `src/style.css` | Single CSS file imported by `main.ts` (Vite processes it). Colors come from `docs/design_handoff_zzlink/README.md`. |

### TypeScript project structure

Uses Vite's recommended composite tsconfig split:
- `tsconfig.json` — root references file only, no `compilerOptions`
- `tsconfig.app.json` — `src/` with `noEmit: true` (Vite handles emit)
- `tsconfig.node.json` — root config files and `e2e/`, includes `@types/node` and the DOM types

### ESLint configuration

Flat config in `eslint.config.ts`. Uses `typescript-eslint` strict + stylistic and `unicorn` recommended, for every `.ts` file. Formatting is checked by Prettier alone (`format:check`). Key disabled unicorn rules and their reasons are documented inline in the config file.

### Testing scope

- **Unit (Vitest, `src/*.test.ts`):** the pure modules, `phone.ts` and `toast.ts`.
- **Browser (Playwright, `e2e/`):** the Alpine wiring in `main.ts`, the markup in `index.html` and `qr.ts`, against the production build. These files are excluded from unit coverage.

## Plans and specs

Plans live in `docs/superpowers/plans/` and their specs in `docs/superpowers/specs/`. When a plan is completely implemented, move both the plan and its spec to the `archived/` folder inside each of those directories.

## Worktrees

All implementation work on plans, and any other implementation done with superpowers, must happen in a separate git worktree, never in the main checkout. Worktrees live in `.worktrees/` at the project root, which is git-ignored.

1. Create the worktree from the local `dev` branch: `git worktree add .worktrees/<name> -b <branch> dev`
2. Implement the plan there.
3. When the work is finished, merge the branch into the local `dev` branch.
4. After the merge, delete the worktree: `git worktree remove .worktrees/<name>`
