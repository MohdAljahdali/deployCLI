---
phase: 04-android-build-and-upload
plan: 03
subsystem: android
tags: [android, commander, inquirer, google-play, orchestration, dry-run, interactive-flow]

# Dependency graph
requires:
  - phase: 04-android-build-and-upload
    plan: 01
    provides: play-key.ts (resolvePlayKey, validatePlayCredentials, checkVersionCodeAcrossTracks, cleanupTempPlayKey)
  - phase: 04-android-build-and-upload
    plan: 02
    provides: android-build.ts (runAndroidBuild), android-upload.ts (uploadWithGooglePlayApi, uploadWithFastlaneSupply, checkFastlaneInstalled)
provides:
  - android.ts command handler — full build-to-Google Play upload orchestration
  - android command registered in CLI entry point (index.ts)
  - flutter-deploy android accessible with --dry-run and --track flags
affects: [05-tui-menu, all future phases using android command]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Commander Command factory pattern (makeAndroidCommand mirrors makeIosCommand)
    - Pre-build credential validation + versionCode check gating (credentials validated before build starts)
    - First-time upload detection at two points: credential validation AND upload failure
    - Upload method selection per-invocation (no cached preference — user chooses each time)
    - Retry/cancel loop for upload failures with actionable error suggestions per type
    - Temp key cleanup at every exit path (process.exit, return, and normal completion)
    - Dry-run mode skips all API calls, build, and upload; prints prefixed commands only

key-files:
  created:
    - src/commands/android.ts
  modified:
    - src/index.ts

key-decisions:
  - "Credential validation and versionCode cross-track check both happen BEFORE the build starts — locked decision enforced"
  - "First-time upload (isFirstUpload) shown at two points: during credential validation (Step 2) and during upload failure (Step 9)"
  - "versionCode conflict shows conflict details + suggested fix (max+1) and prompts accept/cancel; user must manually update pubspec"
  - "If versionCode API unreachable during check: process.exit(1) — no upload without verification (locked decision)"
  - "Upload method selection (API direct vs fastlane supply) occurs each time — no remembered preference (locked decision)"
  - "Fastlane supply: checkFastlaneInstalled() exits with instructions if not found — no fallback to API (locked decision)"
  - "Temp Service Account JSON key (isTemp:true) cleaned up at every exit path including process.exit calls"
  - "buildResult typed as AndroidBuildResult (success variant) — TypeScript narrowing after success check removes need for non-null assertions on aabPath"

requirements-completed: [AND-01, AND-02, AND-03, AND-04, AND-05, AND-06]

# Metrics
duration: 2min
completed: 2026-02-24
---

# Phase 4 Plan 03: Android Command Handler Summary

**android.ts command handler orchestrating full 12-step build-to-Google Play upload flow: credential resolution, versionCode cross-track validation, first-time upload guidance, confirmation gates, upload method selection, retry/cancel loop, dry-run mode, and --track flag**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-24T15:05:04Z
- **Completed:** 2026-02-24T15:07:19Z
- **Tasks:** 2
- **Files modified:** 2 (android.ts created, index.ts modified)

## Accomplishments

- Created `src/commands/android.ts` (436 lines): full interactive build-to-upload command handler that orchestrates all Phase 4 utilities (play-key.ts, android-build.ts, android-upload.ts) with Service Account JSON key resolution before build, versionCode cross-track validation before build, pre-build confirmation screen with track display, AAB build with spinner, upload confirmation gate, upload method selection (Google Play API or fastlane supply), fastlane installation check with no-fallback policy, upload retry/cancel loop with per-type actionable error messages, full success summary including versionCode and track, terminal bell, temp key cleanup at all exit paths, and dry-run mode
- Registered `android` command in `src/index.ts` with import after `makeIosCommand` and `addCommand` after ios registration to maintain logical ios-then-android ordering

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement android.ts command handler with full interactive flow** - `1089565` (feat)
2. **Task 2: Register android command in CLI entry point** - `966e27f` (feat)

## Files Created/Modified

- `src/commands/android.ts` — Android build and upload command handler; exports `makeAndroidCommand()`; 436 lines; implements full 12-step flow
- `src/index.ts` — Added `makeAndroidCommand` import and `program.addCommand(makeAndroidCommand())` registration

## Decisions Made

- Credential validation and versionCode check both enforced BEFORE build starts per locked project decisions — exit paths with temp key cleanup added at each failure point
- First-time upload guidance shown at two detection points: during `validatePlayCredentials` (Step 2, before build) and during upload failure when `uploadResult.isFirstUpload` is true (Step 9) — matches the plan's dual-point handling
- versionCode conflict shows current vs max (with track name), suggested fix (max+1), and prompts accept/cancel — if declined, returns with temp key cleanup; user must manually update pubspec before re-running
- If `checkVersionCodeAcrossTracks` throws (API unreachable), `process.exit(1)` is called — no upload proceeds without versionCode verification
- Upload method selection via `select()` each invocation — no remembered preference — per locked decision
- `checkFastlaneInstalled()` called for supply method; if false, shows error + instructions and exits — no fallback to API per locked decision
- `buildResult` typed as `AndroidBuildResult` (the success variant) after TypeScript narrowing — eliminates non-null assertions on `aabPath` and other result fields
- Temp key cleanup (`cleanupTempPlayKey`) called at every possible exit: credential validation failure, versionCode check failure, build failure, pre-build confirm cancel, upload confirmation cancel, upload failure + cancel, and post-upload success

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None. TypeScript type check passed immediately after first implementation. The `AndroidBuildResult` type narrowing (using the success variant type directly) required typing `buildResult` as `AndroidBuildResult` rather than `AndroidBuildOutcome` — this is correct because `runAndroidBuild` result is checked for `.success === false` before assignment.

## User Setup Required

None — the android command prompts for all required configuration at runtime: androidPackageName (if missing from config), and Service Account JSON key path (if not found via env var or config). No static configuration required before running.

## Phase 4 Completion

Phase 4 is now complete. All three plans delivered:
- Plan 01: Service Account JSON key resolution, credential validation, versionCode cross-track validation utilities + bilingual i18n namespace
- Plan 02: Flutter AAB build runner (android-build.ts) and Google Play upload utilities (android-upload.ts) with googleapis edit workflow and fastlane supply
- Plan 03: android.ts command handler wiring all utilities into the complete user-facing `flutter-deploy android` command

The Phase 4 goal is achieved: "build a Flutter Android app and upload it to Google Play with one command."

---
*Phase: 04-android-build-and-upload*
*Completed: 2026-02-24*

## Self-Check: PASSED

All files verified present. All task commits verified in git history.
