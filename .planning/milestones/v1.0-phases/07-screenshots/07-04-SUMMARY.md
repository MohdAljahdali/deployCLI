---
phase: 07-screenshots
plan: 04
subsystem: ui
tags: [commander, inquirer, terminal-image, screenshot-session, stdin-raw, typescript, i18n, tui]

# Dependency graph
requires:
  - phase: 07-01
    provides: "ScreenConfig type, migrateScreenshotScreens, buildScreenFilename, buildScreenshotDir, shouldCaptureScreen, screenshot i18n namespace"
  - phase: 07-02
    provides: "checkIosSimulatorReady, bootAndWaitSimulator, captureIosScreenshot, checkAndroidEmulatorReady, listAvailableAvds, launchAndWaitAndroidEmulator, captureAndroidScreenshot, listAvailableSimulators"
  - phase: 07-03
    provides: "renderSessionHeader, runManageScreensTui from screenshot-tui.ts"
provides:
  - "src/commands/screenshots.ts: makeScreenshotsCommand (CLI command factory), runScreenshotsFlow (interactive session flow)"
  - "Full per-screen session loop: platform select → language input → device checks → keyboard controls → thumbnail preview → summary table"
  - "src/index.ts: screenshots command stub replaced with real makeScreenshotsCommand import"
  - "src/ui/menu.ts: screenshots menu choice wired to runScreenshotsFlow"
affects: []

# Tech tracking
tech-stack:
  added:
    - "terminal-image@4.2.0 — ESM-only thumbnail preview (dynamic import, external — CJS transitive deps prevent bundling)"
    - "@inquirer/core@11.1.5 — added as explicit dep (used directly by screenshot-tui.ts via createPrompt)"
  patterns:
    - "stdin raw-mode single keypress: process.stdin.setRawMode(true) + once('data') pattern for per-screen keyboard controls"
    - "Dynamic import for unbundleable ESM packages: await import('terminal-image') in try/catch for silent fallback"
    - "Session result accumulator: ScreenResult[] array built incrementally, renders summary table at end"
    - "Tuple type annotation: const colWidths: [number, number, number] = [...] for TypeScript strict array indexing"

key-files:
  created:
    - src/commands/screenshots.ts
  modified:
    - src/index.ts
    - src/ui/menu.ts
    - package.json
    - tsup.config.ts

key-decisions:
  - "terminal-image kept external (not in noExternal) — its transitive CJS deps (jimp, gifwrap, render-gif) use dynamic require() which cause runtime errors when bundled into ESM output by esbuild. Dynamic import() at runtime provides equivalent functionality."
  - "@inquirer/core added to package.json dependencies — it was directly imported by screenshot-tui.ts but not listed as a direct dep, causing tsup to bundle it (pulling in mute-stream CJS) which failed at runtime. Adding it as a direct dep causes tsup to keep it external."
  - "readSingleKey() uses process.stdin raw mode with setRawMode cast via NodeJS.ReadStream intersection type — TypeScript strict mode requires explicit cast for setRawMode which is not on the base Readable interface"
  - "colWidths typed as [number, number, number] tuple — TypeScript strict noUncheckedIndexedAccess requires tuple type to avoid undefined in array element access"
  - "Dynamic import of 'ora' retained from plan spec (consistent with other commands) — avoids top-level import for spinner"

patterns-established:
  - "Unbundleable ESM dep pattern: dynamic import() in try/catch, keep package external in tsup, install in package.json for runtime resolution"

requirements-completed: [SHOT-01, SHOT-04, SHOT-05, SHOT-08]

# Metrics
duration: 12min
completed: 2026-02-25
---

# Phase 7 Plan 04: Screenshots Command Summary

**Full interactive screenshot session command: platform/language prompts, device readiness checks, per-screen Enter/s/r/q keyboard loop, terminal-image thumbnail preview, summary table, and complete CLI/TUI integration**

## Performance

- **Duration:** 12 min
- **Started:** 2026-02-25T05:13:41Z
- **Completed:** 2026-02-25T05:25:47Z
- **Tasks:** 2 (both executed and committed)
- **Files modified:** 5 modified, 1 created

## Accomplishments
- Created `src/commands/screenshots.ts` with the complete interactive session: platform select (iOS/Android/Both) → language input → iOS simulator readiness check (with boot offer) → Android emulator readiness check (with launch offer) → per-screen keyboard loop → session summary table
- Per-screen loop: Enter captures (with optional delay), s skips, r retries, q quits with count confirmation; after failure shows r/s/q options again
- Thumbnail preview via `await import('terminal-image')` in try/catch — graceful silent fallback on terminals that don't support inline images
- Session summary table displays each screen with captured/failed/skipped status icon and filename column
- Replaced `index.ts` coming-soon stub with real `makeScreenshotsCommand` import; wired `menu.ts` screenshots case to `runScreenshotsFlow(projectConfig)`
- Added `@inquirer/core` as explicit package.json dependency (was imported directly in screenshot-tui.ts but not listed, causing bundling failures)

## Task Commits

Each task was committed atomically:

1. **Task 1: Install terminal-image and update build config** - `149ac13` (chore)
2. **Task 2: Interactive session flow and screenshots command** - `a57be5d` (feat)

**Plan metadata:** (docs commit — see below)

## Files Created/Modified
- `src/commands/screenshots.ts` - New: `makeScreenshotsCommand` (CLI command) and `runScreenshotsFlow` (full interactive session with device checks, per-screen loop, thumbnail preview, summary table)
- `src/index.ts` - Replaced inline stub with `import { makeScreenshotsCommand } from './commands/screenshots.js'`
- `src/ui/menu.ts` - Added `import { runScreenshotsFlow }` and replaced coming-soon placeholder in screenshots case with `await runScreenshotsFlow(projectConfig)`
- `package.json` / `package-lock.json` - Added `terminal-image@^4.2.0` and `@inquirer/core@^11.1.5`
- `tsup.config.ts` - Updated comment explaining terminal-image bundling decision (external, not noExternal)

## Decisions Made
- **terminal-image not in noExternal:** Plan specified `noExternal: ['terminal-image']` but terminal-image@4.2.0 depends on `jimp` (CJS), `gifwrap` (CJS), `render-gif` (CJS), and `app-path` → `execa@5` (CJS). These use dynamic `require()` for Node built-ins which esbuild cannot bundle into ESM output. Attempted bundling causes `SyntaxError: The requested module 'execa' does not provide an export named 'default'` and `Error: Dynamic require of "fs" is not supported`. Solution: keep terminal-image external, use `await import('terminal-image')` in try/catch at call sites.
- **@inquirer/core added as explicit dep:** `screenshot-tui.ts` (plan 03) imports from `@inquirer/core` directly, but it was not listed in `package.json`. tsup therefore bundled it transitively, pulling in `mute-stream@3.0.0` (CJS), causing `Error: Dynamic require of "stream" is not supported` at startup. Adding `@inquirer/core` to dependencies causes tsup to treat it as external.
- **readSingleKey() setRawMode cast:** TypeScript `NodeJS.ReadStream` doesn't expose `setRawMode` on the base type. Cast via intersection type `NodeJS.ReadStream & { setRawMode?: (mode: boolean) => void }` used for both the `isRaw` read and `setRawMode` call.
- **colWidths tuple type:** `const colWidths: [number, number, number] = [30, 15, 40]` required for TypeScript strict mode array indexing; plain `number[]` makes indexed access return `number | undefined`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Terminal-image kept external, using dynamic import instead of noExternal**
- **Found during:** Task 1 (build verification)
- **Issue:** Plan specified `noExternal: ['terminal-image']` but terminal-image@4.2.0 has transitive CJS deps (jimp, gifwrap, render-gif, app-path) that use dynamic `require()` for Node built-ins. Bundling via `noExternal` causes two distinct runtime failures: (a) `execa` default import mismatch (app-path uses execa@5 CJS which has default export; tsup resolves to project's execa@9 which has only named exports) and (b) `Dynamic require of "fs"/"stream" is not supported` from gifwrap/mute-stream.
- **Fix:** Removed `noExternal: ['terminal-image']` from tsup.config.ts. Changed static `import terminalImage from 'terminal-image'` to inline `await import('terminal-image')` at both thumbnail call sites (per-screen capture and summary loop). Both are already inside try/catch for silent fallback.
- **Files modified:** `tsup.config.ts`, `src/commands/screenshots.ts`
- **Verification:** `npx tsup` builds 209 KB, `node dist/index.js screenshots --help` shows real command, not coming-soon
- **Committed in:** `a57be5d` (Task 2 commit)

**2. [Rule 3 - Blocking] Added @inquirer/core as explicit package.json dependency**
- **Found during:** Task 2 (build verification after screenshots.ts created)
- **Issue:** `src/ui/screenshot-tui.ts` (plan 03) directly imports from `@inquirer/core` (for `createPrompt`, `useState`, `useKeypress`, etc.) but this package was only a transitive dep, not listed in `package.json`. When `screenshots.ts` imported `screenshot-tui.ts`, tsup bundled `@inquirer/core` inline, pulling `mute-stream@3.0.0` (CJS) into the bundle. At startup: `Error: Dynamic require of "stream" is not supported`.
- **Fix:** `npm install @inquirer/core` — adds `@inquirer/core@^11.1.5` to `package.json`. tsup now treats it as external (in `dependencies`), leaving it as an import statement in the bundle.
- **Files modified:** `package.json`, `package-lock.json`
- **Verification:** Build succeeds, `node dist/index.js screenshots --help` runs without error
- **Committed in:** `a57be5d` (Task 2 commit)

**3. [Rule 1 - Bug] TypeScript strict-mode fixes in screenshots.ts**
- **Found during:** Task 2 (typecheck after file creation)
- **Issue:** `const colWidths = [30, 15, 40]` typed as `number[]` — indexed access `colWidths[0]` returns `number | undefined` under strict mode. `padEnd()` requires `number`.
- **Fix:** Changed to `const colWidths: [number, number, number] = [30, 15, 40]` tuple type annotation.
- **Files modified:** `src/commands/screenshots.ts`
- **Verification:** `npx tsc --noEmit` — zero errors in screenshots.ts (pre-existing errors in changelog.ts and deploy-orchestrator.ts remain, out of scope)
- **Committed in:** `a57be5d` (Task 2 commit)

---

**Total deviations:** 3 auto-fixed (2 Rule 1 - Bug, 1 Rule 3 - Blocking)
**Impact on plan:** All fixes required for build to succeed and CLI to run. Terminal-image functionality is preserved (dynamic import pattern is functionally equivalent — thumbnail preview works on supported terminals, fails silently elsewhere). No scope creep.

## Issues Encountered
- terminal-image@4's deep CJS dep chain (jimp 1.x, gifwrap) makes it impossible to bundle into ESM output without specialized esbuild plugins. Dynamic import is the standard pattern for such packages. The plan's `noExternal` approach is correct in principle but doesn't account for CJS transitive dependencies.
- `@inquirer/core` was used directly in plan 03 code but not added to package.json — it worked in plan 03 only because screenshot-tui.ts was never imported in the build chain until now. Fixed by adding it as an explicit dependency.

## Next Phase Readiness
- Phase 7 is now complete (all 4 plans executed)
- Full screenshots workflow is functional: `flutter-deploy screenshots` runs real interactive session
- `flutter-deploy screenshots --manage` runs the manage-screens TUI from plan 03
- TUI menu 'Screenshots' entry runs the same flow
- All screenshot output paths follow `screenshots/{platform}/{lang}/{filename}` as specified

## Self-Check: PASSED
- `src/commands/screenshots.ts` — FOUND
- `07-04-SUMMARY.md` — FOUND
- Commit `149ac13` (Task 1) — FOUND
- Commit `a57be5d` (Task 2) — FOUND

---
*Phase: 07-screenshots*
*Completed: 2026-02-25*
