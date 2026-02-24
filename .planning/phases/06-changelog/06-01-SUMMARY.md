---
phase: 06-changelog
plan: 01
subsystem: changelog
tags: [clipboardy, execa, fs-extra, conventional-commits, keep-a-changelog, i18n]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: typesafe-i18n setup, i18n BaseTranslation/Translation types, execa usage pattern
  - phase: 02-version-management
    provides: analyzeCommits pattern with stale SHA graceful degradation (git.ts)

provides:
  - generateAndWriteChangelog function with full conventional commit parsing and rendering
  - ChangelogOptions, ChangelogResult, ChangelogSections, ChangelogEntry interfaces
  - changelog i18n namespace in both en and ar locales
  - clipboardy dependency installed

affects:
  - 06-02-changelog-command (wires changelog.ts into CLI command, TUI menu, deploy orchestrator)

# Tech tracking
tech-stack:
  added: [clipboardy]
  patterns:
    - Pure utility module with no i18n/theme imports (consumer handles user-facing strings)
    - Stale SHA graceful degradation via recursive call with sinceSha=undefined (mirrors git.ts analyzeCommits pattern)
    - record separator \x1e used to split multi-line git log bodies (prevents newline ambiguity)
    - Non-fatal clipboard failure (try/catch returning clipboardCopied: false)

key-files:
  created:
    - src/utils/changelog.ts
  modified:
    - src/i18n/en/index.ts
    - src/i18n/ar/index.ts
    - src/i18n/i18n-types.ts
    - package.json
    - package-lock.json

key-decisions:
  - "changelog.ts is a pure utility module — no i18n or theme imports; consumer (command/orchestrator) handles user-facing strings"
  - "Breaking commits appear in both sections.breaking AND their normal bucket (added/fixed/changed/other) per plan spec"
  - "clipboardy failure is non-fatal: caught in try/catch, clipboardCopied returns false without throwing"
  - "Stale SHA triggers recursive call with sinceSha=undefined — same graceful degradation pattern as analyzeCommits in git.ts"
  - "ci/build/test commit types return null from getBucket() and are dropped entirely from all sections"
  - "formatTerminalSummary uses arrow character per existing codebase style"

patterns-established:
  - "getBucket(): string -> BucketKey | null — returns null for excluded types (ci/build/test)"
  - "parseCommit(): rawBody -> ParsedCommit — handles both conventional and non-conventional commits"
  - "renderChangelogMarkdown(): appName + version + sections -> string in Keep a Changelog format"
  - "formatTerminalSummary(): sections + version -> compact count summary with arrow"

requirements-completed: [LOG-01, LOG-02]

# Metrics
duration: 6min
completed: 2026-02-24
---

# Phase 6 Plan 01: Changelog Core Utility Summary

**Changelog generation utility using execa git log with conventional commit parsing, five-bucket categorization (breaking/added/fixed/changed/other), Keep a Changelog markdown rendering, fs-extra file write, and clipboardy copy**

## Performance

- **Duration:** 6 min
- **Started:** 2026-02-24T19:15:15Z
- **Completed:** 2026-02-24T19:21:20Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Installed clipboardy and added changelog i18n namespace to both English and Arabic locale files
- Created `src/utils/changelog.ts` as a pure data-layer utility (no i18n/theme imports)
- Conventional commit regex parses type, scope, breaking marker, and description from commit subjects
- Five buckets with ci/build/test excluded entirely; breaking commits appear in breaking section AND normal bucket
- Keep a Changelog markdown format with section order: Breaking Changes -> Added -> Fixed -> Changed -> Other
- Stale SHA graceful degradation mirrors existing git.ts analyzeCommits pattern
- Dry-run mode produces markdown without writing file or copying to clipboard
- Build passes with no TypeScript errors after i18n regeneration

## Task Commits

Each task was committed atomically:

1. **Task 1: Install clipboardy and add i18n changelog namespace** - `015dec6` (feat)
2. **Task 2: Create src/utils/changelog.ts — core changelog generation utility** - `dcd7b4e` (feat)

## Files Created/Modified
- `src/utils/changelog.ts` - Core changelog generation: commit fetching, parsing, categorization, markdown rendering, file write, clipboard copy
- `src/i18n/en/index.ts` - Added changelog namespace with 11 English strings
- `src/i18n/ar/index.ts` - Added changelog namespace with 11 Arabic translations (plain {param} syntax)
- `src/i18n/i18n-types.ts` - Auto-regenerated with new changelog namespace types
- `package.json` - Added clipboardy dependency
- `package-lock.json` - Updated with clipboardy and its 27 transitive dependencies

## Decisions Made
- changelog.ts is a pure utility module — no i18n or theme imports; the consumer (CLI command / orchestrator) handles user-facing strings and spinner logic
- Breaking commits appear in both `sections.breaking` AND their normal bucket; this matches the plan spec and ensures breaking entries are visible in both the dedicated Breaking Changes section and their type-appropriate section
- clipboardy failure is non-fatal: caught in try/catch, `clipboardCopied` returns `false` without throwing (headless CI environments do not have a clipboard)
- Stale SHA triggers recursive call with `sinceSha=undefined` — identical graceful degradation pattern already established in `analyzeCommits` in `git.ts`
- `ci`, `build`, `test` commit types return `null` from `getBucket()` and are filtered before any section is modified

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- `npm run build` triggered typesafe-i18n in watcher mode (the build script `typesafe-i18n && tsup` runs i18n in watch mode by default). Resolved by running `npx typesafe-i18n --no-watch` and `npx tsup` separately. Build succeeded without issues.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- `src/utils/changelog.ts` is complete and all exports are ready for Plan 02 to consume
- Plan 02 will wire `generateAndWriteChangelog` into the `changelog` CLI command, TUI menu entry, and the deploy orchestrator (post-upload hook)
- i18n namespace `L.changelog.*` is available for Plan 02 command/UI strings
- No blockers

---
*Phase: 06-changelog*
*Completed: 2026-02-24*
