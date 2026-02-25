---
phase: 09-version-sync-deploy-fixes
plan: 02
subsystem: ios-deploy
tags: [version-sync, ios-deploy, iosUploader, SYNC-01, FIX-02]

# Dependency graph
requires:
  - phase: 09-01
    provides: checkSyncState, SyncCheckResult, sync i18n keys
  - phase: 08-config-foundation
    provides: SyncState type and optional sync field in ProjectConfig
provides:
  - iOS deploy flow with sync check injection at Step 4
  - iosUploader prompt default pre-selection (FIX-02)
  - sync.ios write after successful upload (SYNC-01)
affects: [09-03-android-sync, combined-deploy-orchestrator]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Sync check injected after readPubspecVersion guard, before pre-build confirmation — isSyncedDeploy=false restricted to manual entry only"
    - "writePubspecVersion + re-read versionInfo pattern for sync version adoption"
    - "Always save iosUploader selection after select prompt — even if unchanged"

key-files:
  created: []
  modified:
    - src/utils/deploy-ios.ts

key-decisions:
  - "isSyncedDeploy=false ONLY for manual entry — ready-made platform-version choices (ios/android) keep isSyncedDeploy=true and show differentVersionWarning but still write sync state"
  - "skipConfirmation path in versions-differ auto-applies suggestedVersion via writePubspecVersion without any prompt — required for orchestrator mode correctness"
  - "iosUploader selection always saved to config after every interactive select (even if unchanged from default) — ensures preference persists without extra confirmation"
  - "sync.ios write guarded by isSyncedDeploy && !dryRun — dry-run never mutates config state"

patterns-established:
  - "versionInfo declared as let (not const) when sync check may reassign it after writePubspecVersion"
  - "cleanupTempKey called in every new early-return path to prevent .p8 key leaks"

requirements-completed: [SYNC-01, FIX-02]

# Metrics
duration: 1min
completed: 2026-02-25
---

# Phase 9 Plan 02: iOS Sync Injection Summary

**Sync check (SYNC-01) + iosUploader default (FIX-02) + sync.ios write injected into deploy-ios.ts in three surgical locations**

## Performance

- **Duration:** 1 min
- **Started:** 2026-02-25T18:39:29Z
- **Completed:** 2026-02-25T18:41:00Z
- **Tasks:** 1
- **Files modified:** 1

## Accomplishments

- Injected `checkSyncState` call at Step 4 of `runIosDeployFlow` with full partial-data and versions-differ handling
- partial-data path: shows dim notice with known platform/version, requires confirmation (skippable with `skipConfirmation`)
- versions-differ path: shows notice + 4-choice select (suggested/ios/android/manual); manual sets `isSyncedDeploy=false`, all ready-made choices write pubspec and re-read versionInfo; `skipConfirmation` auto-applies suggestedVersion
- no-sync-data and versions-match: proceed silently with no UI change
- Step 7 select now has `default: projectConfig.iosUploader` so saved preference is pre-highlighted
- Step 7 always saves selection back to config after every interactive use
- Step 9 success path writes `projectConfig.sync.ios = versionInfo.fullVersion` when `isSyncedDeploy && !dryRun`

## Task Commits

Each task was committed atomically:

1. **Task 1: Inject sync check into iOS deploy flow (Steps 4-9)** - `021200b` (feat)

## Files Created/Modified

- `src/utils/deploy-ios.ts` - sync check injection (Steps 4), iosUploader default (Step 7), sync.ios write (Step 9)

## Decisions Made

- `isSyncedDeploy=false` is restricted to the manual entry branch only — when the user selects a ready-made platform version (ios/android), a `differentVersionWarning` is shown but `isSyncedDeploy` stays `true` and `sync.ios` is still written after upload
- `skipConfirmation` in `versions-differ` auto-applies `suggestedVersion` via `writePubspecVersion` without any interactive prompt — this is required for the combined deploy orchestrator to work correctly
- `iosUploader` selection is saved after every interactive `select` call, even if the value hasn't changed from the default — ensures the preference is always persisted without extra user confirmation
- Sync write is guarded by `isSyncedDeploy && !dryRun` — dry-run never mutates config state

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- Pre-existing TypeScript errors in `changelog.ts` and `deploy-orchestrator.ts` remain (3 errors in changelog.ts, 8 in deploy-orchestrator.ts) — these are out-of-scope for this plan and were already deferred in 09-01-SUMMARY.md. No new errors introduced in `deploy-ios.ts`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `deploy-ios.ts` now writes `projectConfig.sync.ios` after successful standalone deploys
- Plan 09-03 (Android sync injection) can follow the same pattern for `deploy-android.ts`
- The combined deploy orchestrator (deploy-orchestrator.ts) will benefit from the sync writes once both plans 09-02 and 09-03 are complete

---
*Phase: 09-version-sync-deploy-fixes*
*Completed: 2026-02-25*

## Self-Check: PASSED

- FOUND: src/utils/deploy-ios.ts
- FOUND: .planning/phases/09-version-sync-deploy-fixes/09-02-SUMMARY.md
- FOUND: commit 021200b (feat(09-02): inject sync check, iosUploader default, and sync write into iOS deploy flow)
