---
phase: 06-changelog
plan: 02
subsystem: changelog
tags: [cli-command, tui-menu, deploy-orchestrator, i18n]

# Dependency graph
requires:
  - phase: 06-01
    provides: generateAndWriteChangelog utility, ChangelogResult/ChangelogOptions interfaces, changelog i18n namespace

provides:
  - makeChangelogCommand() Commander command with --dry-run support
  - runChangelogFlow() reusable function for TUI menu
  - Changelog auto-generation in deploy orchestrator (Step 6, non-fatal)
  - Changelog entry in TUI menu Tools group

affects:
  - src/index.ts (changelog command registered)
  - src/ui/menu.ts (Tools group now has changelog entry)
  - src/utils/deploy-orchestrator.ts (Step 6 changelog generation after successful upload)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - runChangelogFlow() extracted for TUI reuse — same pattern as runVersionFlow() in version.ts
    - previousDeployedSha captured before Step 5 mutation — ensures correct commit range
    - try/catch around non-fatal deploy step — changelog failure never propagates as deploy failure
    - Optional chaining (Ld.changelogGenerated?.()) for new deploy namespace strings — safe before type regen

key-files:
  created:
    - src/commands/changelog.ts
  modified:
    - src/utils/deploy-orchestrator.ts
    - src/ui/menu.ts
    - src/index.ts
    - src/i18n/en/index.ts
    - src/i18n/ar/index.ts
    - src/i18n/i18n-types.ts

key-decisions:
  - "previousDeployedSha captured before Step 5 mutation — changelog covers commits from PREVIOUS deploy SHA to current HEAD, not HEAD to HEAD"
  - "Changelog generation in orchestrator is wrapped in try/catch — any failure (git, disk, clipboard) is non-fatal after deploy succeeds"
  - "runChangelogFlow() always runs in non-dry-run mode — TUI users explicitly chose the action"
  - "changelogGenerated/changelogCopied added to deploy namespace (not changelog namespace) for orchestrator use"

requirements-completed: [LOG-01, LOG-03]

# Metrics
duration: 3min
completed: 2026-02-24
---

# Phase 6 Plan 02: Changelog Command Wiring Summary

**Standalone `flutter-deploy changelog` command with `--dry-run` support, TUI menu entry in Tools group, and auto-generation after successful deploy via non-fatal try/catch Step 6 in orchestrator**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-24T19:25:16Z
- **Completed:** 2026-02-24T19:28:18Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- Created `src/commands/changelog.ts` exporting `makeChangelogCommand()` and `runChangelogFlow()`
- `--dry-run` flag shows full markdown preview without writing file or copying to clipboard
- `runChangelogFlow()` reusable function for TUI menu (non-dry-run mode, receives projectConfig directly)
- Integrated changelog generation into deploy orchestrator as Step 6 (non-fatal, try/catch)
- Captured `previousDeployedSha` before Step 5 mutates `projectConfig.lastDeployedCommitSha` for correct commit range
- Added changelog entry in TUI Tools group between version and screenshots
- Registered `changelog` command in `src/index.ts` at position 9 (renumbered bump commands to 10-13)
- Added `changelogGenerated`/`changelogCopied` strings to deploy namespace in both en and ar locales
- Build passes with no TypeScript errors

## Task Commits

Each task was committed atomically:

1. **Task 1: Create changelog command and integrate into deploy orchestrator** - `0b0266f` (feat)
2. **Task 2: Add changelog to TUI menu and register CLI command** - `68df1fa` (feat)

## Files Created/Modified
- `src/commands/changelog.ts` - Standalone command + reusable flow function
- `src/utils/deploy-orchestrator.ts` - previousDeployedSha capture, Step 6 changelog (non-fatal), dry-run message
- `src/ui/menu.ts` - 'changelog' type added, menu entry in Tools group, case in handleMenuChoice
- `src/index.ts` - makeChangelogCommand import, command registered at position 9
- `src/i18n/en/index.ts` - changelogGenerated + changelogCopied in deploy namespace
- `src/i18n/ar/index.ts` - Arabic translations for the two new deploy strings
- `src/i18n/i18n-types.ts` - Auto-regenerated with new deploy namespace strings

## Decisions Made
- `previousDeployedSha` captured at the top of `runCombinedDeployFlow` before Step 5 mutates `projectConfig.lastDeployedCommitSha` to current HEAD. Without this capture, changelog would cover zero commits (HEAD..HEAD).
- Changelog generation in orchestrator is in a dedicated `try/catch` block after the config save success log — any failure is swallowed and logged as dim text. The deploy already succeeded at this point.
- `runChangelogFlow()` always uses `dryRun: false` — TUI users explicitly selected the action and expect the file and clipboard output.
- New i18n strings placed in the `deploy` namespace (not `changelog`) because they are used via `Ld` (the deploy namespace accessor) in the orchestrator.

## Deviations from Plan

None - plan executed exactly as written.

## Self-Check: PASSED

- `src/commands/changelog.ts` exists and exports both functions
- `src/utils/deploy-orchestrator.ts` contains `previousDeployedSha` capture and changelog try/catch
- `src/ui/menu.ts` contains `'changelog'` type and menu entry
- `src/index.ts` registers `makeChangelogCommand()`
- Build passes: `dist/index.js 176.45 KB`
- `npx tsx src/index.ts --help` shows `changelog` command
- `npx tsx src/index.ts changelog --help` shows `--dry-run` option
- Commits `0b0266f` and `68df1fa` exist in git log
