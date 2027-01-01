# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.

## Project overview

ZZLink is a WhatsApp link generator — a web port of the ZapLink Flutter app. The user types or pastes a phone number (Brazil by default, eight countries available) and the app produces a `https://wa.me/<number>` link with copy, share, QR code, and direct-open actions.

**Stack:** Vite + TypeScript (no framework), Alpine.js (its CSP build) for reactivity, `qrcode` for QR generation. Everything, fonts included, comes from npm and is served by the site itself, except the analytics script that Cloudflare adds when it publishes.

## Commands

```bash
npm run dev          # Vite dev server at http://localhost:5173
npm run build        # tsc --build (type-check) then vite build → dist/
npm run preview      # Serve the dist/ build locally

npm run lint         # ESLint on the whole project (warnings fail)
npm run lint:fix     # ESLint with --fix
npm run format       # Prettier on .ts, .css, index.html and 404.html
npm run format:check # Prettier check (no writes)

npm test             # Vitest single run
npm run test:watch   # Vitest in watch mode
npm run test:coverage # Vitest with V8 coverage, fails below 75% of lines
npm run test:e2e     # Playwright against dist/ (build first)

npm run verify       # Everything: lint, format check, unit tests with coverage, build, browser tests

# Run a single test file
npx vitest run src/phone.test.ts
npx playwright test e2e/phone.spec.ts

# Once per clone: dependencies and Git hooks
npm install

# Once per machine, before the browser tests
npx playwright install chromium
```

Run `npm run verify` before considering a change done. CI runs the same script, only on pull requests to `main`.

Git hooks (Husky), which must never be bypassed with `--no-verify`:

- **Pre-commit (light):** lint-staged runs `eslint --fix` and `prettier --write` on staged `.ts` files, and `prettier --write` on staged `.css` files, `index.html` and `404.html`.
- **Pre-push (full):** runs `npm run verify`, and a failure blocks the push.

## Architecture

### Alpine.js integration pattern

Alpine.js and its focus plugin are imported and started in `src/main.ts`. This entry point ([src/main.ts](src/main.ts)) registers a single component with `Alpine.data('zzlink', …)`, which `index.html` references via `x-data="zzlink()"`.

All component state and methods live in the object that `createZzlink` returns, in `src/zzlink.ts`. That file does not import Alpine or the CSS, so the unit tests can create the component on their own. Methods use `this: ZZLinkData` explicit typing to get type safety inside the object literal — this is intentional and why `unicorn/no-this-outside-of-class` is disabled.

The Alpine magic properties `$watch` and `$nextTick` are declared in the `ZZLinkData` interface in `zzlink.ts`. Alpine calls `init()` by itself, so do not add `x-init`.

The CSP build (`@alpinejs/csp`) parses the expressions in `index.html` by itself and supports less syntax: no `?.`, arrow functions, template literals or globals such as `window`. Move anything complex to a method in `zzlink.ts`. `src/alpine-csp.d.ts` gives it Alpine's types.

### Security policy

`public/_headers` holds the Content-Security-Policy that Cloudflare sends. It only allows files from the site and the two domains of Cloudflare Web Analytics, whose script Cloudflare adds when it publishes: no inline scripts or `style=""`, no `data:` URLs, no other domains. `vite.config.ts` reads the same file, so `npm run preview` and the browser tests run under the published policy. `npm run dev` does not.

### Accessibility

Text needs a contrast of at least 4.5:1, every control needs a name, and everything must work with the keyboard and at 320px. `e2e/accessibility.spec.ts` and `e2e/small-screen.spec.ts` check this.

### Module responsibilities

| File | Purpose |
|---|---|
| `src/phone.ts` | Pure functions, testable without DOM. `parsePhoneInput` detects the country code and refuses ambiguous text; it never cuts digits, because a shortened number would lead to someone else. `toWaUrl` expects the full international number. |
| `src/countries.ts` | The country list and what changes with the country: example, grouping and minimum of digits. |
| `src/history.ts` | Reads, checks and stores the history in `localStorage`, and describes how long ago a link was made. |
| `src/toast.ts` | Pure factory `createToastController` — timer management for show/hide. Testable without DOM. |
| `src/qr.ts` | Draws, clears and downloads the QR code. Imports `qrcode` on demand, in its own chunk. |
| `src/zzlink.ts` | The component: bridges the other modules to Alpine reactive state. |
| `src/main.ts` | Entry point: loads the CSS, registers the component and starts Alpine. Keep logic out of it. |
| `src/style.css` | Single CSS file, used by `main.ts` and `404.html` (Vite processes it). Colors come from `docs/design_handoff_zzlink/README.md`. |
| `404.html` | Page that Cloudflare shows for unknown addresses. Static, without Alpine. Use only addresses that start with `/`. |
| `public/manifest.webmanifest` | Makes the site installable in Chrome. There is no service worker, so the app does not open offline. `e2e/install.spec.ts` asks Chrome whether it can be installed. |
| `public/favicon.svg` | The app icon, also shown in the header and in the sharing image. |

The PNGs in `public/` come from the pages in `docs/brand/`. After changing the icon or the text, render them again:

```bash
npx playwright screenshot --viewport-size=1200,630 "file://$PWD/docs/brand/og.html" public/og.png
npx playwright screenshot --viewport-size=180,180 "file://$PWD/docs/brand/apple-touch-icon.html" public/apple-touch-icon.png
node docs/brand/render-icons.ts # the icons of the installed app
```

### TypeScript project structure

Uses Vite's recommended composite tsconfig split:
- `tsconfig.json` — root references file only, no `compilerOptions`
- `tsconfig.app.json` — `src/` with `noEmit: true` (Vite handles emit)
- `tsconfig.node.json` — root config files and `e2e/`, includes `@types/node` and the DOM types

### ESLint configuration

Flat config in `eslint.config.ts`. Uses `typescript-eslint` strict + stylistic and `unicorn` recommended, for every `.ts` file. Formatting is checked by Prettier alone (`format:check`). Key disabled unicorn rules and their reasons are documented inline in the config file.

### Testing scope

- **Unit (Vitest, `src/*.test.ts`):** every module except `main.ts`. They run in Node, without a DOM: `zzlink.test.ts` and `qr.test.ts` simulate only what the code uses from the browser.
- **Browser (Playwright, `e2e/`):** the component connected to Alpine and to the markup in `index.html`, and the real QR code, against the production build. Import `test` and `expect` from `e2e/test.ts`, not from Playwright: it fails any test in which the security policy blocks something or an Alpine expression breaks.

Unit tests must cover at least 75% of the lines of the code. `npm run verify` measures it with Vitest and fails below that. When it fails, write the missing tests: never lower the minimum, exclude code or write tests without assertions just to pass.

## Limits

- **Without asking:** commit in the task's branch, and integrate finished work as described in "Worktrees and integration".
- **Only when the user asks:** push, open a pull request, merge into `main` or deploy.
- **Ask first, even if the task seems to require it:**
  - running migrations, or deleting or changing data, outside the local development environment;
  - creating or changing credentials or `.env` files;
  - adding a dependency or service that is not in the approved plan;
  - any action with an effect outside this machine, such as sending messages, using paid resources or changing cloud settings.
- **Never:** commit directly to `main`, commit secrets, or show them in logs and replies.

## Commits

Use Conventional Commits, in English: `feat:`, `fix:`, `docs:`, `refactor:`, `test:` and `chore:`. Example: `fix: keep the country code when pasting a number`.

## Choosing the track

Choose by risk, not only by size. When in doubt, use the full track.

| Track | When | What to do |
| --- | --- | --- |
| Trivial | Typo, text or documentation only | Commit directly to `dev` |
| Light | Small, well-defined change or bug fix, with no effect on a public contract, stored data, permissions or production behavior beyond the fix | No brainstorming, spec or plan. Use a worktree, start with a failing test when there is behavior to test, and run `npm run verify` |
| Full | Everything else | Superpowers flow, from `superpowers:brainstorming` to the merge, with a spec and a plan |

For a bug in any track, start with `superpowers:systematic-debugging`. If the Superpowers skills are not available, tell the user before continuing.

The sections "Plans and specs", "Worktrees and integration" and "Integration with `main`" take precedence over the defaults of the skills.

## Plans and specs

Plans live in `docs/superpowers/plans/` and their specs in `docs/superpowers/specs/`. Each of those directories has an `archived/` folder for completed work, which is history and not current instructions.

Work that has a plan is only finished after the plan and its spec are moved to `archived/`. If anything in the plan is left undone, both stay where they are.

## Worktrees and integration

Work in the light and full tracks happens in its own git worktree, never in the main checkout. Several tasks may be in progress at the same time, so never touch the worktrees or branches of other tasks.

1. **Start from `dev`.**
   - If the session is already in a worktree, stay in it, whatever its folder. Create a branch if there is none, and run `git merge dev` before starting, because it may have been created from an older commit.
   - Otherwise, if there is a spec and a plan, commit them to `dev` first. Then run `git worktree add .worktrees/<name> -b <branch> dev`, even if a native worktree tool is available.
2. **Install the dependencies** in the worktree with `npm ci`. Without them, the Git hooks may be skipped silently.
3. **Implement** the work and commit it.
4. **Archive** the plan and the spec, if there are any, with `git mv`, and commit.
5. **Bring in the latest work:** run `git merge dev` in the worktree, resolve any conflicts and run `npm run verify`.
6. **Integrate:** from the main checkout, with `dev` checked out, run `git merge --ff-only <branch>`. If Git refuses because `dev` has moved, go back to step 5. If the main checkout is on another branch, or its local changes get in the way, stop and ask.
7. **Clean up:** run `git worktree remove .worktrees/<name>` and `git branch -d <branch>`. Never use `--force` or `-D`: if Git refuses, there is work that would be lost. If a tool created the worktree, leave the cleanup to it.

The integration choice is already made: do not show the menu of `superpowers:finishing-a-development-branch`, do not run `git pull`, do not open a pull request and do not push. Several tasks share `dev`, and pushing after each one would waste CI credits.

## Integration with `main`

`main` is what runs in production. It only changes through a pull request from `dev`, and only when the user asks for a deployment. Merging the pull request triggers the deployment.

1. Run `npm run verify` on `dev`.
2. Raise the version with `npm version <patch|minor|major> --no-git-tag-version`, move "Não lançado" in `CHANGELOG.md` to that version, and commit.
3. Push `dev`, never the local `main`, and open the pull request: `gh pr create --base main --head dev`, with `--title` and `--body` describing what will be deployed. Without them, the command fails when an agent runs it.
4. Wait for CI to pass, and check the preview that Cloudflare builds. Cloudflare publishes `main` without waiting for CI, so never merge while it is failing. Leave the merge to the user, unless they ask for it. Use a merge commit, not squash or rebase, so that the two branches do not diverge.
5. After the merge, bring `main` back: run `git fetch origin` and `git merge origin/main` on `dev`.

While the pull request is open, push to `dev` only to fix it, because each push runs CI again and changes what will be deployed.

## Agentic workflow

This project follows the practices of the `agentic-workflow` repository. When a rule in this file differs from them on purpose, it is listed here.

- Version: 2.0.0
- Deviations: none
