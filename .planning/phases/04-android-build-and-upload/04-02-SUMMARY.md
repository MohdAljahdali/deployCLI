---
phase: 04-android-build-and-upload
plan: 02
subsystem: android
tags: [flutter, android, aab, google-play, googleapis, fastlane, ora, execa, subprocess, streaming]

# Dependency graph
requires:
  - phase: 03-ios-build-and-upload
    provides: ios-build.ts and ios-upload.ts patterns that android-build.ts and android-upload.ts mirror exactly
provides:
  - Android AAB build runner with multi-stage spinner and streaming output (android-build.ts)
  - Google Play upload via googleapis direct API edit workflow (android-upload.ts)
  - fastlane supply upload as alternative method (android-upload.ts)
  - Error classification for actionable Android-specific error messages
  - First-time upload (applicationNotFound) detection in both upload methods
affects:
  - 04-03 (android.ts command handler consumes runAndroidBuild, uploadWithGooglePlayApi, uploadWithFastlaneSupply)

# Tech tracking
tech-stack:
  added: [googleapis@171.x]
  patterns:
    - execa async iteration for streaming subprocess output
    - ora stopAndPersist with checkmark symbol for completed build stages
    - googleapis edit workflow (insert -> upload bundle -> update track -> commit)
    - Transactional upload with edit rollback on failure (edits.delete in catch)
    - Error type classification for actionable user messages
    - Duplicate helpers (formatElapsed, formatFileSize) to avoid circular deps between utility modules
    - Fixed AAB path (build/app/outputs/bundle/release/app.aab) unlike iOS variable IPA name

key-files:
  created:
    - src/utils/android-build.ts
    - src/utils/android-upload.ts
  modified:
    - package.json (googleapis dependency added)
    - package-lock.json

key-decisions:
  - "googleapis installed as new dependency for Google Play Developer API (edits workflow, tracks list, bundles upload)"
  - "formatElapsed and formatFileSize duplicated in android-build.ts (not imported from ios-build.ts) to avoid circular dependencies"
  - "createReadStream from Node.js built-in fs (not fs-extra) for AAB upload stream — googleapis media.body expects a Readable"
  - "AAB path is fixed (build/app/outputs/bundle/release/app.aab) unlike IPA which requires readdir"
  - "Stage detection conservative: stays in current stage if neither bundleRelease nor Built app.aab patterns match"
  - "Uncommitted edits deleted in catch block to prevent edit accumulation (up to 100 concurrent edits Google Play limit)"

patterns-established:
  - "Android upload pattern: googleapis edits.insert -> edits.bundles.upload -> edits.tracks.update -> edits.commit"
  - "Error rollback pattern: try/catch after edits.insert calls edits.delete to clean up uncommitted edits"
  - "First-time upload detection: check apiError.code === 404 || apiError.errors?.[0]?.reason === 'applicationNotFound'"
  - "All four --skip_upload_* flags required for fastlane supply to prevent metadata directory lookup failure"

requirements-completed: [AND-01, AND-02, AND-03]

# Metrics
duration: 3min
completed: 2026-02-24
---

# Phase 4 Plan 02: Android Build and Upload Utilities Summary

**Flutter AAB build runner with execa async streaming and three-stage ora spinner, plus Google Play upload via googleapis edit workflow and fastlane supply with error classification and first-time upload detection**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-24T12:54:16Z
- **Completed:** 2026-02-24T12:57:49Z
- **Tasks:** 2
- **Files modified:** 4 (android-build.ts created, android-upload.ts created, package.json updated, package-lock.json updated)

## Accomplishments
- android-build.ts: streams `flutter build appbundle --release` via execa async iteration with multi-stage spinner (compiling -> bundling -> packaging), captures warnings separately, discovers AAB at fixed path, saves failure logs
- android-upload.ts: implements full googleapis edit workflow (insert -> upload bundle -> update track -> commit) with edit rollback on failure, fastlane supply with all skip flags, error classification, first-time upload detection
- Installed googleapis dependency enabling both versionCode validation (Plan 03) and direct API upload

## Task Commits

Each task was committed atomically:

1. **Task 1: android-build.ts** - `474877e` (feat)
2. **Task 2: android-upload.ts** - `96bcdce` (feat)

**Plan metadata:** (docs commit after summary)

## Files Created/Modified
- `src/utils/android-build.ts` - Flutter AAB build runner: runAndroidBuild, findBuiltAab exports; formatElapsed, formatFileSize, completeStage helpers
- `src/utils/android-upload.ts` - Google Play upload: uploadWithGooglePlayApi, uploadWithFastlaneSupply, checkFastlaneInstalled, saveFailureLog exports
- `package.json` - googleapis dependency added
- `package-lock.json` - dependency lock updated

## Decisions Made
- googleapis installed as new dependency (npm install googleapis) — required for Google Play Developer API
- formatElapsed and formatFileSize duplicated in android-build.ts per established decision (avoid circular deps between ios-build.ts and android-build.ts)
- createReadStream from Node.js built-in `fs` (not `fs-extra`) for AAB upload stream — googleapis media.body requires a Readable stream
- AAB discovery uses a direct fixed path check (not readdir) because Flutter appbundle output is always `build/app/outputs/bundle/release/app.aab`
- Uncommitted edit rollback with `edits.delete` in catch block (not finally) — called only on failure to avoid deleting a successfully-in-progress edit
- Both isFirstUpload detection paths: googleapis API error code 404 / applicationNotFound reason, and fastlane supply text output containing 'applicationNotFound' or '404'

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed missing googleapis dependency**
- **Found during:** Pre-task setup (dependency check)
- **Issue:** `googleapis` package not in package.json; required for android-upload.ts Task 2
- **Fix:** Ran `npm install googleapis` — added to dependencies
- **Files modified:** package.json, package-lock.json
- **Verification:** `ls node_modules | grep googleapis` confirmed installation; `npx tsc --noEmit` passes
- **Committed in:** `474877e` (Task 1 commit, included alongside android-build.ts)

---

**Total deviations:** 1 auto-fixed (1 blocking dependency)
**Impact on plan:** googleapis install was a planned dependency from the research doc. No scope creep — install was required for Task 2 to compile.

## Issues Encountered
- Initial `npx tsc --noEmit` after implementing both files showed a type error in `src/i18n/ar/index.ts` — the Arabic translation file was missing the `android` namespace required by the English baseline type. On re-read, the file already contained the android namespace (previously added). The error was transient from a stale compilation state. Subsequent typecheck passed cleanly.

## User Setup Required
None - no external service configuration required at this stage. googleapis credentials (Service Account JSON key) are provided at runtime by the command handler (Plan 03).

## Next Phase Readiness
- android-build.ts ready for android.ts command handler (Plan 03) to call `runAndroidBuild`
- android-upload.ts ready for android.ts to call `uploadWithGooglePlayApi` or `uploadWithFastlaneSupply`
- All exports typed and documented; command handler has full type information for result discrimination
- googleapis installed and ready for Plan 01 (play-key.ts) versionCode validation utility if needed

---
*Phase: 04-android-build-and-upload*
*Completed: 2026-02-24*
