---
phase: 07-screenshots
plan: 03
subsystem: ui
tags: [inquirer, inquirer-core, tui, typescript, screenshot-management, i18n]

# Dependency graph
requires:
  - phase: 07-01
    provides: "ScreenConfig type, migrateScreenshotScreens utility, screenshot i18n namespace (52 keys)"
provides:
  - "reorderScreensPrompt: custom @inquirer/core createPrompt with Space drag-and-drop and arrow key navigation"
  - "renderSessionHeader: per-screen capture header using i18n strings"
  - "runManageScreensTui: interactive TUI loop for add/reorder/toggle/delete screen management"
  - "src/ui/screenshot-tui.ts exporting all three symbols"
affects: [07-04]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "@inquirer/core createPrompt pattern used for custom interactive prompt (drag-to-reorder) — useState/useKeypress hooks"
    - "TUI loop pattern: while(true) + select menu, break on 'back', similar to showMainMenu in menu.ts"
    - "Atomic config writes via saveProjectConfig on every screen mutation — never direct fs.writeFile"
    - "Strict TS array indexing: explicit undefined guard before destructuring/accessing array elements by index"

key-files:
  created:
    - src/ui/screenshot-tui.ts
  modified: []

key-decisions:
  - "setDragging(!dragging) used instead of functional update form — @inquirer/core useState does not accept updater functions, only direct values"
  - "Explicit undefined guards (if a !== undefined && b !== undefined) used for array swap — required by strict TypeScript noUncheckedIndexedAccess mode"
  - "reorder option only shown when screens.length > 1 — guard prevents single-item reorder which is meaningless"
  - "Empty screen list shows warning text and only offers add/back — no crash path"

patterns-established:
  - "Custom inquirer prompt pattern: createPrompt<ReturnType, ConfigType> with useState for items/cursor/dragging state"

requirements-completed: [SHOT-06]

# Metrics
duration: 2min
completed: 2026-02-25
---

# Phase 7 Plan 03: Screenshot TUI Summary

**Custom @inquirer/core drag-to-reorder prompt and full screen management TUI (add/reorder/toggle/delete) with atomic config persistence**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-25T05:08:36Z
- **Completed:** 2026-02-25T05:10:44Z
- **Tasks:** 2 (implemented together in single file creation)
- **Files modified:** 1 created

## Accomplishments
- Created `src/ui/screenshot-tui.ts` with all three required exports: `reorderScreensPrompt`, `renderSessionHeader`, `runManageScreensTui`
- `reorderScreensPrompt` implements drag-and-drop reordering via Space key (grab/release) + arrow keys using `@inquirer/core` `createPrompt` — not legacy inquirer
- `runManageScreensTui` provides the full screen management TUI loop: add (name only, defaults to enabled + both platforms), reorder (2+ screens required), toggle (cycles enabled/disabled), delete — all with atomic `saveProjectConfig` writes and bilingual confirmation messages
- `renderSessionHeader` renders per-screen capture session header using i18n strings for both English and Arabic

## Task Commits

Each task was committed atomically:

1. **Task 1 + Task 2: Custom reorder prompt, session header, and manage-screens TUI loop** - `915711f` (feat)

**Plan metadata:** (docs commit — see below)

## Files Created/Modified
- `src/ui/screenshot-tui.ts` - New: exports `reorderScreensPrompt` (custom createPrompt drag-to-reorder), `renderSessionHeader` (per-screen i18n header), `runManageScreensTui` (interactive add/reorder/toggle/delete loop with saveProjectConfig)

## Decisions Made
- `setDragging(!dragging)` used instead of functional updater — `@inquirer/core` `useState` only accepts direct values, not updater functions
- Array swap uses explicit undefined checks (`if (a !== undefined && b !== undefined)`) due to TypeScript strict mode; plain destructuring assignment `[arr[i], arr[j]] = [arr[j], arr[i]]` causes TS2322 errors
- Toggle and delete actions use `const target = screens[idx]` + `if (target !== undefined)` guard for same strict-mode reason
- Tasks 1 and 2 both specify the same file (`src/ui/screenshot-tui.ts`); implemented atomically in a single creation pass

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed TypeScript strict-mode errors in array operations**
- **Found during:** Task 1 (reorderScreensPrompt implementation) and Task 2 (runManageScreensTui)
- **Issue:** Destructuring swap `[arr[cursor], arr[next]] = [arr[next], arr[cursor]]` fails strict TS (indexed access returns `T | undefined`). `setDragging((d) => !d)` fails because `useState` only accepts direct values. Array indexing for `screens[idx]` in toggle/delete similarly produces `T | undefined`.
- **Fix:** Replaced destructuring swap with explicit undefined-checked temp variables; changed `setDragging(!dragging)` to use current state directly; added `const target = screens[idx]; if (target !== undefined)` guards; removed unused `confirm` import.
- **Files modified:** `src/ui/screenshot-tui.ts`
- **Verification:** `npm run typecheck` — zero errors on screenshot-tui.ts (pre-existing errors in changelog.ts and deploy-orchestrator.ts remain, documented in deferred-items.md)
- **Committed in:** `915711f` (part of task commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 - Bug, strict TypeScript compliance)
**Impact on plan:** Fix required for TypeScript compliance; no behavior change, same logic expressed with explicit guards.

## Issues Encountered

- `npm run typecheck` exits with code 2 due to pre-existing errors in `src/utils/changelog.ts` and `src/utils/deploy-orchestrator.ts`. These are documented out-of-scope issues from Phase 07 Plan 01. The `screenshot-tui.ts` file itself has zero errors.

## Next Phase Readiness
- `screenshot-tui.ts` is complete and ready for Plan 04 to import `runManageScreensTui` and `renderSessionHeader`
- All three exports type-check cleanly and build succeeds (`npx tsup` — 189.97 KB, 12ms)
- No blockers for Plan 04

---
*Phase: 07-screenshots*
*Completed: 2026-02-25*
