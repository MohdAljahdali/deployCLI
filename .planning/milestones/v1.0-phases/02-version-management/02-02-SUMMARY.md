---
phase: 02-version-management
plan: 02
subsystem: version-command
tags: [i18n, interactive-cli, inquirer, version-management, build-number-protection]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: startup context, i18n loader, theme, prompts infrastructure
  - phase: 02-01
    provides: computeBumpResult, getProtectedBuildNumber, validateCustomVersion, analyzeCommits, getCommitCount, readPubspecVersion, writePubspecVersion, ProjectConfig with published build fields
provides:
  - makeVersionCommand() with full interactive version management flow
  - Bilingual i18n version namespace (English + Arabic, 29 strings each)
  - Version dashboard display (current, published, commits, last deploy, file)
  - Build number protection check with platform conflict detection
  - Bump selection with last-used pre-selection and suggested label
  - Confirmation screen with smart bump warning (non-blocking)
  - Atomic pubspec.yaml write and preference persistence
affects:
  - 03-ios-deploy (version command provides the bump flow used before iOS deploy)
  - 04-android-deploy (version command provides the bump flow used before Android deploy)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - formatDeployDate helper: relative time + absolute date "(X days ago (Feb 22))" local to version command
    - Bump choice ordering for warning comparison: ['build','patch','minor','major','custom'] index comparison
    - effectiveLastPublished: user-confirmed maxPublished (raw) passed to computeBumpResult — not protectedBuild (which has +1 applied)
    - select<BumpChoice> with default: projectConfig.lastBumpPreference ?? 'patch' (research pitfall 6 compliance)

key-files:
  created:
    - src/commands/version.ts
  modified:
    - src/i18n/en/index.ts
    - src/i18n/ar/index.ts
    - src/i18n/i18n-types.ts
    - src/index.ts

key-decisions:
  - "effectiveLastPublished passes raw maxPublished to computeBumpResult — NOT protectedBuild — to prevent double +1 counting"
  - "custom bump type does not update lastBumpPreference — keeps previous preference"
  - "Bump warning is informational only (does not block) — user can proceed regardless of suggestion"
  - "formatDeployDate is a local helper (not reusing formatTimeAgo from prompts.ts) to produce the richer 'X days ago (Feb 22)' format required by the plan"

# Metrics
duration: 3min
completed: 2026-02-24
---

# Phase 2 Plan 02: Version Command Summary

**Interactive version management UI: bilingual i18n namespace, full CLI flow (dashboard, build-number protection, bump selection with smart labels, confirmation, atomic write), registered in CLI**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-24T05:43:10Z
- **Completed:** 2026-02-24T05:46:00Z
- **Tasks:** 2
- **Files modified:** 5 (4 modified, 1 created)

## Accomplishments

- Added complete `version` namespace to English locale (29 strings, typed `{param:string}`/`{param:number}` syntax)
- Added Arabic translations for version namespace (29 strings, plain `{param}` syntax)
- Regenerated i18n-types.ts with full version namespace type definitions
- Created `src/commands/version.ts` with `makeVersionCommand()` exporting the full interactive flow:
  - Step 4: Version dashboard with padded label columns (Current, Published, Commits, Last deploy, File)
  - Step 5: "Bump version?" gate — No exits cleanly with dim message
  - Step 6: Build number protection check BEFORE bump list (VER-07, VER-08 satisfied)
  - Step 8: Bump selection with `(last used)` pre-selection and `← suggested` label on correct choices
  - Step 9: Custom version input with `validateCustomVersion` validation
  - Step 10: Confirmation screen with smart warning when selected bump < suggested (non-blocking)
  - Step 11: Atomic pubspec.yaml write via `writePubspecVersion`
  - Step 12: Preference persistence via `saveProjectConfig` (custom choice does not update preference)
  - Step 13: Single-line success message with old and new version
- Registered `makeVersionCommand()` in `src/index.ts` alongside projects and config commands
- All 11 verification assertions from plan confirmed via TypeScript compilation and CLI help check

## Task Commits

Each task was committed atomically:

1. **Task 1: Add version i18n namespace to English and Arabic locale files** - `3d39e2d` (feat)
2. **Task 2: Create version command with full interactive flow and register in CLI** - `1db917c` (feat)

**Plan metadata:** (docs commit — see final commit hash)

## Files Created/Modified

- `src/i18n/en/index.ts` - Added version namespace with 29 English strings (BaseTranslation typed)
- `src/i18n/ar/index.ts` - Added version namespace with 29 Arabic translations (Translation plain param)
- `src/i18n/i18n-types.ts` - Regenerated with version namespace types
- `src/commands/version.ts` - New: makeVersionCommand() with complete interactive version management flow
- `src/index.ts` - Added import and registration of makeVersionCommand()

## Decisions Made

- `effectiveLastPublished` passes raw `maxPublished` to `computeBumpResult` (not `protectedBuild`) — `protectedBuild` already has +1 applied, passing it would cause double-counting the build number increment
- Custom bump type does not update `lastBumpPreference` — the preference tracks actual bump types (build/patch/minor/major) not arbitrary custom entries
- Smart bump warning is informational only and does not block — user can proceed with any bump type regardless of commit analysis suggestion (VER-12)
- `formatDeployDate` is a local helper in version.ts rather than reusing `formatTimeAgo` from prompts.ts — the version command requires a richer "X days ago (Feb 22)" format with absolute date appended

## Deviations from Plan

None - plan executed exactly as written.

## User Setup Required

None.

## Next Phase Readiness

- Version command is fully functional and CLI-registered
- `lastBumpPreference` persists and will pre-select the right bump type on next invocation
- Version command integrates with all Plan 01 utilities (pubspec, version computation, git analysis)
- Plan 03 (iOS deploy) and Plan 04 (Android deploy) can now call the version command flow or reference its patterns

---
*Phase: 02-version-management*
*Completed: 2026-02-24*

## Self-Check: PASSED

- src/commands/version.ts: FOUND
- src/i18n/en/index.ts (version namespace): FOUND
- src/i18n/ar/index.ts (version namespace): FOUND
- src/i18n/i18n-types.ts (version namespace): FOUND
- src/index.ts (makeVersionCommand registered): FOUND
- Commit 3d39e2d (Task 1): FOUND
- Commit 1db917c (Task 2): FOUND
