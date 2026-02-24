---
phase: 05-tui-and-deployment-flows
plan: 03
subsystem: tui
tags: [commander, inquirer, tui, menu, version, bump, i18n]

# Dependency graph
requires:
  - phase: 05-01
    provides: deploy i18n namespace (menuTitle, groupDeploy, groupTools, groupSettings, screenshotsComingSoon, languageMenu)
  - phase: 05-02
    provides: runCombinedDeployFlow orchestrator, makeBetaCommand, makeReleaseCommand

provides:
  - runVersionFlow(projectConfig) — reusable interactive version flow called by both version command and TUI menu
  - showMainMenu(projectConfig) — interactive TUI menu with while(true) loop, three Separator groups, full dispatch
  - bump command — interactive alias for full version flow
  - bump-patch/minor/major commands — non-interactive version shortcuts with confirmation
  - screenshots command — stub that prints coming-soon message
  - All 12 direct commands registered in CLI entry point

affects:
  - 05-04-PLAN.md (if any — plan 04 may build on this TUI foundation)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - while(true) menu loop with getL() called fresh each iteration for language toggle support
    - new Separator() receives plain strings (not chalk-wrapped) per inquirer pitfall 5
    - loop:false on select() prevents wrapping from last item to first
    - try/catch around each menu action — errors print and menu continues (never crash-out)
    - thin wrapper pattern: makeVersionCommand() delegates to runVersionFlow()
    - makeBumpCommand() factory creates 4 variants from single function (interactive + 3 non-interactive)

key-files:
  created:
    - src/ui/menu.ts
  modified:
    - src/commands/version.ts
    - src/index.ts

key-decisions:
  - "runVersionFlow extracted from makeVersionCommand to enable reuse by both version command and TUI menu — single implementation, two entry points"
  - "bump (interactive) calls runVersionFlow directly — identical behavior to flutter-deploy version, not a redirect"
  - "bump-patch/minor/major are non-interactive but still confirm before writing — prevents accidental bumps from scripted use"
  - "menu.ts try/catch around handleMenuChoice — errors print message and menu re-displays (no crash-out on any action)"
  - "process.exit(0) only in exit case of main menu — all other exit paths removed from menu scope"

patterns-established:
  - "Pattern: TUI menu reuses shared orchestrator functions (runCombinedDeployFlow, runVersionFlow) — no inline duplication"
  - "Pattern: Command factory function (makeBumpCommand) with variant parameter creates consistent family of commands"

requirements-completed: [CLI-01, CLI-02, CLI-06]

# Metrics
duration: 4min
completed: 2026-02-24
---

# Phase 5 Plan 03: TUI Main Menu and CLI Command Wiring Summary

**Interactive TUI main menu with categorized groups, full command wiring including bump shortcuts, and extracted runVersionFlow function enabling both CLI and menu-driven version management from a single implementation**

## Performance

- **Duration:** 4 min
- **Started:** 2026-02-24T18:21:25Z
- **Completed:** 2026-02-24T18:25:15Z
- **Tasks:** 2
- **Files modified:** 3 (1 new, 2 updated)

## Accomplishments

- Extracted `runVersionFlow(projectConfig: ProjectConfig): Promise<void>` from `makeVersionCommand()` in `src/commands/version.ts` — the full version dashboard, bump selection, build number protection, confirmation, write, and config save flow is now reusable
- Updated `makeVersionCommand().action()` to a thin wrapper calling `runVersionFlow`
- Created `src/ui/menu.ts` with `showMainMenu()` — `while (true)` loop, three `Separator` groups (Deploy, Tools, Settings), `loop: false`, `getL()` called fresh each iteration for language toggle, try/catch error handling, and dispatch to `runCombinedDeployFlow` / `runVersionFlow` / sub-menus
- Updated `src/index.ts` to register all 12 direct commands: `ios`, `android`, `version`, `projects`, `config`, `beta`, `release`, `screenshots`, `bump`, `bump-patch`, `bump-minor`, `bump-major`
- Created `makeBumpCommand()` factory producing interactive `bump` (calls `runVersionFlow`) and non-interactive `bump-patch/minor/major` (compute + confirm + write)
- Created `makeScreenshotsCommand()` stub printing coming-soon message
- Replaced placeholder menu with real TUI menu (`isDefault: true`, hidden)

## Task Commits

Each task was committed atomically:

1. **Task 1: Extract runVersionFlow and create TUI main menu** - `fbddfc0` (feat)
2. **Task 2: Wire all commands into CLI entry point with bump shortcuts** - `bb78077` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified

- `src/commands/version.ts` — Refactored: `runVersionFlow(projectConfig)` exported; `makeVersionCommand()` is now a thin wrapper
- `src/ui/menu.ts` — New: `showMainMenu()` with `while (true)` loop, three `Separator` groups, full dispatch for all 9 menu choices
- `src/index.ts` — Updated: all 12 commands registered; `makeBumpCommand` factory; `makeScreenshotsCommand` stub; real TUI menu replacing placeholder

## Decisions Made

- `runVersionFlow` extracted (not duplicated) — both `version` command and `bump` command share the exact same logic
- `bump-patch/minor/major` are non-interactive but require confirmation — prevents accidental writes, aligns with CLI expectation of deliberate action
- `menu.ts` try/catch around all action dispatches — any error prints and menu re-displays (never crashes the user out of the menu)
- `process.exit(0)` appears exactly once in menu.ts: in the `'exit'` case — no other exit paths in menu scope
- Plain strings passed to `new Separator()` — per inquirer pitfall 5 from Phase 5 research, chalk-wrapped strings cause display issues

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

- Build output is `dist/index.js` (ESM format per tsup config) not `dist/index.cjs` — plan verification step referenced `.cjs` which is incorrect for this project. All verification performed against `dist/index.js` instead. Build and functionality confirmed working.
- `src/ui/menu.ts` initially had `../ui/theme.js` and `../ui/prompts.js` import paths (incorrect for a file already in `src/ui/`). Fixed to `./theme.js` and `./prompts.js` before final build.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- Full TUI menu available via `showMainMenu()` — ready for any Phase 5 Plan 04 work
- All CLI commands registered and discoverable via `--help`
- `bump`, `bump-patch`, `bump-minor`, `bump-major` available for scripted use
- Language toggle mid-session works (next menu iteration calls `getL()` fresh)
- `screenshots` stub registered and prints coming-soon

## Self-Check: PASSED

- `src/ui/menu.ts` exists: FOUND
- `src/commands/version.ts` exports `runVersionFlow`: FOUND
- `dist/index.js` built successfully: FOUND
- `fbddfc0` commit exists in git log: FOUND
- `bb78077` commit exists in git log: FOUND
