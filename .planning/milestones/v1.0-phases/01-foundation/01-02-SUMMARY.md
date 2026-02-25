---
phase: 01-foundation
plan: 02
subsystem: data-layer
tags: [config, fs-extra, js-yaml, execa, boxen, inquirer, i18n, ui]

# Dependency graph
requires:
  - 01-01 (ProjectConfig/GlobalConfig/CheckResult interfaces, getL()/initLocale() singleton, theme module)
provides:
  - Config CRUD with atomic writes (temp+rename) for global and per-project JSON files
  - Env var override for APP_STORE_KEY_ID, APP_STORE_ISSUER_ID, GOOGLE_PLAY_KEY_PATH
  - pubspec.yaml version reader using js-yaml (version + buildNumber + fullVersion)
  - Prerequisite checker for 5 tools with platform detection and mandatory/warn distinction
  - Boxen header box renderer with project name and version
  - Prerequisite check status table with pass/warn/fail/skip symbols
  - Interactive prompts: language, project select (time-ago), project add wizard (pubspec.yaml validation), confirm, edit
affects:
  - 01-03 (startup pipeline wires config + checks + UI together)
  - All subsequent phases (import utils/config, utils/checks, ui/header, ui/table, ui/prompts)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Atomic write: outputJson to .tmp then rename — prevents partial-write corruption"
    - "Env var overlay: process.env.X ?? stored.X — env vars always override stored API keys"
    - "js-yaml load() for pubspec parsing — handles all YAML edge cases, never regex"
    - "xcode-select -p for Xcode detection (not xcrun --version which is unreliable)"
    - "getL() called at call site in all UI files — never cached, reflects locale switches"

key-files:
  created:
    - src/utils/config.ts
    - src/utils/pubspec.ts
    - src/utils/checks.ts
    - src/ui/header.ts
    - src/ui/table.ts
    - src/ui/prompts.ts
  modified: []

key-decisions:
  - "xcode-select -p used for Xcode CLI detection (not xcrun --version) per research pitfall"
  - "Atomic write via temp file + rename in both saveGlobalConfig and saveProjectConfig"
  - "sanitizeProjectName prevents path traversal: My App/Prod -> my-app-prod, ../../../etc -> etc"
  - "promptAddProject re-prompts in loop until pubspec.yaml found — no partial project registration"

# Metrics
duration: 4min
completed: 2026-02-23
---

# Phase 1 Plan 02: Config Management, Pubspec Reader, Prerequisite Checker, and UI Components Summary

**Config CRUD with atomic temp+rename writes, env var override for API credentials, js-yaml pubspec parser, 5-tool prerequisite checker with xcode-select -p, boxen header, status table, and bilingual interactive prompts with pubspec.yaml validation**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-02-23T20:52:54Z
- **Completed:** 2026-02-23T20:57:23Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- `src/utils/config.ts`: Full config CRUD — loadGlobalConfig (first-run default), saveGlobalConfig, loadProjectConfig (env var merge), saveProjectConfig, listProjectNames, deleteProjectConfig, projectConfigExists, sanitizeProjectName. Atomic writes use temp+rename pattern throughout.
- `src/utils/pubspec.ts`: readPubspecVersion using `yaml.load()` — parses version string, splits on `+` to extract version and buildNumber, returns null if pubspec missing or has no version field.
- `src/utils/checks.ts`: runPrerequisiteChecks checks Flutter, Git, xcode-select (macOS only), adb, fastlane. Flutter/Git failures are `fail`; adb/fastlane are `warn`. xcrun uses `xcode-select -p` per research pitfall. Non-macOS skips xcrun with i18n message.
- `src/ui/header.ts`: renderHeader/showHeader using boxen with cyan round border, shows project name + version or "No project selected".
- `src/ui/table.ts`: renderStatusTable/showStatusTable with ✓/⚠/✗/○ symbols and getL() i18n strings.
- `src/ui/prompts.ts`: promptLanguage (select), promptSelectProject (time-ago relative display), promptAddProject (input loop with pubspec.yaml validation), promptConfirm, promptEditProject (select → input for path/appStoreUrl/playConsoleUrl).

## Task Commits

1. **Task 1: Config management, pubspec reader, prerequisite checks** — `de1f9f2` (feat)
2. **Task 2: UI components — header, table, prompts** — `f6fc111` (feat)

## Files Created/Modified

- `src/utils/config.ts` — CONFIG_DIR, GLOBAL_CONFIG_PATH, projectConfigPath, loadGlobalConfig, saveGlobalConfig, loadProjectConfig, saveProjectConfig, listProjectNames, deleteProjectConfig, projectConfigExists, sanitizeProjectName
- `src/utils/pubspec.ts` — readPubspecVersion (js-yaml, not regex)
- `src/utils/checks.ts` — TOOLS array, runPrerequisiteChecks, hasMandatoryFailures, isIosAvailable
- `src/ui/header.ts` — renderHeader, showHeader (boxen, cyan border)
- `src/ui/table.ts` — renderStatusTable, showStatusTable (CheckResult[] → formatted string)
- `src/ui/prompts.ts` — promptLanguage, formatTimeAgo, promptSelectProject, promptAddProject, promptConfirm, promptEditProject

## Decisions Made

- `xcode-select -p` used for Xcode CLI detection. `xcrun --version` is unreliable across Xcode versions (per research pitfall #2); `xcode-select -p` returns the Xcode path and reliably exits non-zero when Xcode CLI tools are not installed.
- Atomic write (temp+rename) applied to both saveGlobalConfig and saveProjectConfig — prevents partial-write corruption on power loss or process kill.
- sanitizeProjectName converts to lowercase, replaces all non-alphanumeric chars with hyphens, deduplicates hyphens, strips leading/trailing hyphens. Tested: "My App/Prod" → "my-app-prod", "../../../etc" → "etc".
- promptAddProject re-prompts in a loop until pubspec.yaml is found at the given path — no project is registered until the path is valid.

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- Config CRUD ready: loadProjectConfig/saveProjectConfig with atomic writes and env var overlay
- Prerequisite checker ready: runPrerequisiteChecks, hasMandatoryFailures, isIosAvailable
- UI components ready: renderHeader, renderStatusTable, all interactive prompts
- Plan 03 (startup pipeline + first-run UX) can proceed

---
*Phase: 01-foundation*
*Completed: 2026-02-23*

## Self-Check: PASSED

All required files exist and commits verified:
- `de1f9f2` feat(01-02): implement config management, pubspec reader, and prerequisite checks - FOUND
- `f6fc111` feat(01-02): build UI components — header box, status table, and interactive prompts - FOUND
- All 6 source files found on disk
- All 1 planning file found on disk
