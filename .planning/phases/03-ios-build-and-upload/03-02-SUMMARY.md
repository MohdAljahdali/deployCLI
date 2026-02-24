---
phase: 03-ios-build-and-upload
plan: 02
subsystem: ios
tags: [flutter, ios, ipa, xcrun, altool, fastlane, ora, execa, testflight]

# Dependency graph
requires:
  - phase: 03-01
    provides: ProjectConfig types with iOS fields (appStoreKeyId, appStoreIssuerId, appleIdEmail), api-key.ts resolution chain

provides:
  - Flutter IPA build runner (runIosBuild) with multi-stage spinner (compiling -> signing -> packaging)
  - IPA file discovery post-build (findBuiltIpa)
  - TestFlight upload via xcrun altool with JSON silent-failure detection (uploadWithAltool, uploadWithAltoolAppPassword)
  - TestFlight upload via Fastlane pilot (uploadWithFastlane)
  - Error classification into signing/network/auth/generic for actionable suggestions
  - Failure log writer to ~/.flutter-deploy/logs/ (saveFailureLog)
  - Fastlane installation detector (checkFastlaneInstalled)

affects: [03-ios-build-and-upload/03-03, commands/ios.ts]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - execa async iteration for real-time subprocess output streaming
    - ora stopAndPersist with theme.success checkmark for completed stage display
    - xcrun altool --output-format json with tool-errors field parsing for silent failure detection
    - error type classification for actionable user-facing error messages

key-files:
  created:
    - src/utils/ios-build.ts
    - src/utils/ios-upload.ts
  modified: []

key-decisions:
  - "formatElapsed duplicated in ios-upload.ts (not imported from ios-build.ts) to avoid circular deps"
  - "err.stdout/err.stderr cast via 'as unknown' to handle complex execa generic types safely under strict TypeScript"
  - "saveFailureLog is exported from ios-upload.ts (not ios-build.ts) — ios-build.ts defines its own local version to avoid cross-dependency"

patterns-established:
  - "Stage detection: conservative pattern — stay in current stage if line doesn't match any known transition keyword, preventing premature stage advances"
  - "Silent failure detection: always parse altool JSON output, check tool-errors array regardless of process exit code"
  - "Error classification: classifyError() maps error text to 4 types (signing/network/auth/generic) for UX-appropriate suggestions"

requirements-completed: [IOS-01, IOS-02, IOS-03]

# Metrics
duration: 3min
completed: 2026-02-24
---

# Phase 3 Plan 02: iOS Build and Upload Utilities Summary

**Flutter IPA build with execa async iteration + multi-stage ora spinner, and dual TestFlight upload (xcrun altool with JSON silent-failure detection + Fastlane pilot)**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-24T13:47:36Z
- **Completed:** 2026-02-24T13:50:21Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- `runIosBuild()` streams `flutter build ipa --release` in real-time via execa async iteration, detecting stage transitions (compiling -> signing -> packaging) and persisting each completed stage with elapsed time via ora stopAndPersist
- `uploadWithAltool()` and `uploadWithAltoolAppPassword()` parse xcrun altool `--output-format json` output and check the `tool-errors` field to detect silent failures (exit code 0 but errors in JSON), per IOS-02
- `uploadWithFastlane()` invokes `fastlane pilot upload` with `--api_key` JSON object and `--skip_waiting_for_build_processing true`, per IOS-03
- Error classification categorizes upload failures into `signing`/`network`/`auth`/`generic` for actionable user-facing messages
- All failure paths save full output to timestamped log files in `~/.flutter-deploy/logs/`

## Task Commits

Each task was committed atomically:

1. **Task 1: ios-build.ts — Flutter IPA build with multi-stage spinner** - `2ae4782` (feat)
2. **Task 2: ios-upload.ts — altool and Fastlane pilot upload with error detection** - `7283018` (feat)

**Plan metadata:** (pending final docs commit)

## Files Created/Modified
- `src/utils/ios-build.ts` - Flutter IPA build runner: runIosBuild, findBuiltIpa, formatElapsed, formatFileSize
- `src/utils/ios-upload.ts` - TestFlight upload: uploadWithAltool, uploadWithAltoolAppPassword, uploadWithFastlane, checkFastlaneInstalled, saveFailureLog

## Decisions Made
- `formatElapsed` duplicated in both modules (not cross-imported) to keep modules independent with no circular dependency risk
- `err.stdout` and `err.stderr` on ExecaError accessed via `as unknown` intermediate cast — execa's generic types resolve to `never` under strict TypeScript without explicit options, making direct property access impossible; the cast is safe since we check `typeof x === 'string'` before use
- `saveFailureLog` exported from `ios-upload.ts` (ios-build.ts has its own private copy) so the upload module is self-contained and usable without importing ios-build.ts

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- **ExecaError stdout/stderr type resolution:** Under strict TypeScript with `noUncheckedIndexedAccess`, `ExecaError.stdout` resolves to a complex generic type that TypeScript narrows to `never` without explicit options type parameters. Fixed by casting to `as unknown` and guarding with `typeof x === 'string'` (Rule 1 auto-fix — type error preventing compilation).

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Both utility modules compile cleanly and export their full public APIs
- `ios-build.ts` is ready to be called by the ios command handler (Plan 03)
- `ios-upload.ts` is ready to be called by the ios command handler (Plan 03)
- Plan 03 (ios command handler) can import from both modules with confidence

## Self-Check: PASSED

- FOUND: src/utils/ios-build.ts
- FOUND: src/utils/ios-upload.ts
- FOUND: .planning/phases/03-ios-build-and-upload/03-02-SUMMARY.md
- FOUND: commit 2ae4782 (ios-build.ts)
- FOUND: commit 7283018 (ios-upload.ts)

---
*Phase: 03-ios-build-and-upload*
*Completed: 2026-02-24*
