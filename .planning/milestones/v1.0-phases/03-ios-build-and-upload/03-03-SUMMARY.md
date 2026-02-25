---
phase: 03-ios-build-and-upload
plan: 03
subsystem: ios
tags: [commander, inquirer, ora, xcrun-altool, fastlane, typesafe-i18n, dry-run, testflight]

# Dependency graph
requires:
  - phase: 03-01
    provides: ProjectConfig iOS fields, api-key.ts resolution chain, ios i18n namespace
  - phase: 03-02
    provides: runIosBuild, uploadWithAltool, uploadWithAltoolAppPassword, uploadWithFastlane, checkFastlaneInstalled

provides:
  - makeIosCommand() — Commander Command instance for 'flutter-deploy ios'
  - Full interactive iOS build-to-TestFlight flow with confirmation gates
  - --dry-run mode that prints commands without executing
  - Auth method selection (API Key or App-Specific Password) per run
  - Credential validation before build (locked decision enforced)
  - Upload method selection (altool or Fastlane) per run
  - Upload retry/cancel loop on failure with actionable error suggestions
  - Terminal bell on build and upload completion
  - Temp .p8 key cleanup after upload
  - ios command registered in CLI entry point (src/index.ts)
affects: [any future ios plans, phase 5 TUI integration]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "makeIosCommand() pattern matching makeVersionCommand() — Commander Command factory function"
    - "try/catch-equivalent cleanup via explicit cleanup call after upload loop completes"
    - "Retry loop via while(!uploadDone) with select prompt offering retry/cancel on failure"
    - "Auth method drives both credential resolution AND upload API selection — single authMethod variable"

key-files:
  created:
    - src/commands/ios.ts
  modified:
    - src/index.ts
    - src/i18n/i18n-types.ts

key-decisions:
  - "i18n-types.ts (auto-generated) staged with ios.ts commit — it was generated from Plan 01 ios namespace but not yet committed"
  - "Fastlane upload requires api-key auth only — app-password + Fastlane combination exits with error (Fastlane pilot requires API key)"
  - "Dry-run mock BuildResult uses ipaPath 'build/ios/ipa/App.ipa' and '—' for size/time — allows summary display path without real build"

patterns-established:
  - "All locked decisions from 03-RESEARCH.md implemented: confirmation gates, retry/cancel, terminal bell, actionable errors, warnings section, upload method selection each time, Fastlane no-fallback"
  - "Process flow order strictly enforced: config prompts -> auth selection -> credential validation -> build confirmation -> build -> upload confirmation -> upload method -> upload -> summary"

requirements-completed: [IOS-01, IOS-02, IOS-03, IOS-04, IOS-05]

# Metrics
duration: 2min
completed: 2026-02-24
---

# Phase 3 Plan 03: iOS Command Handler Summary

**Commander ios command orchestrating full build-to-TestFlight flow: auth method selection, credential validation before build, IPA build with spinner, upload confirmation gate, upload method selection, retry/cancel loop, and dry-run mode**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-24T13:53:01Z
- **Completed:** 2026-02-24T13:55:00Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- Created `src/commands/ios.ts` implementing the full iOS flow: missing config prompts (appleId, bundleId), auth method selection, credential resolution and validation (BEFORE build, per locked decision), pre-build confirmation with version/platform display, IPA build via runIosBuild, post-build summary with warnings section, upload confirmation gate, upload method selection (altool or Fastlane), Fastlane installation check (no fallback), upload with retry/cancel loop, full success summary, terminal bell, and temp key cleanup
- Registered `makeIosCommand()` in `src/index.ts` — `flutter-deploy ios` and `flutter-deploy ios --dry-run` are accessible via CLI
- All locked decisions from 03-RESEARCH.md enforced: confirmation gates between build and upload, retry/cancel on failure, terminal bell on completion, actionable error suggestions by error type, warnings in separate section, upload method selection each run, Fastlane no-fallback-to-altool
- Auto-committed pending `i18n-types.ts` update (auto-generated from Plan 01's ios namespace addition, was not yet committed)

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement ios.ts command handler with full interactive flow** - `14b99fc` (feat)
2. **Task 2: Register ios command in CLI entry point** - `0b431ac` (feat)

**Plan metadata:** (docs commit below)

## Files Created/Modified

- `src/commands/ios.ts` - Full iOS build-to-TestFlight command handler: makeIosCommand() factory, all interactive flow steps, dry-run mode, error handling
- `src/index.ts` - Added makeIosCommand import and program.addCommand(makeIosCommand())
- `src/i18n/i18n-types.ts` - Auto-generated types for ios namespace (pending from Plan 01, committed here)

## Decisions Made

- Staged `i18n-types.ts` with Task 1 commit — the auto-generated types file was regenerated when the ios namespace was added in Plan 01 but not yet committed. Required by ios.ts at compile time.
- Fastlane + app-password combination exits with error message — Fastlane pilot requires API key JSON; app-password flows are altool-only.
- Dry-run mock `BuildResult` uses placeholder path `build/ios/ipa/App.ipa` and `—` strings for size/time to allow the upload dry-run path to display meaningfully without a real build.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 3 is complete: all three plans delivered the full iOS build-to-TestFlight CLI flow
- `flutter-deploy ios` command is accessible and orchestrates the complete end-to-end flow
- Phase 4 (Android Build and Upload) can follow the same command handler pattern established here
- The auth method selection, credential resolution, upload method selection, and retry loop patterns from ios.ts can be directly ported for Android

## Self-Check: PASSED

- FOUND: src/commands/ios.ts
- FOUND: src/index.ts (contains makeIosCommand)
- FOUND: .planning/phases/03-ios-build-and-upload/03-03-SUMMARY.md
- FOUND: commit 14b99fc (ios.ts)
- FOUND: commit 0b431ac (index.ts)

---
*Phase: 03-ios-build-and-upload*
*Completed: 2026-02-24*
