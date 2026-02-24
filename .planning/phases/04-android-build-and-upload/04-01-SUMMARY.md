---
phase: 04-android-build-and-upload
plan: 01
subsystem: android
tags: [googleapis, google-play, android, i18n, service-account, versioning]

# Dependency graph
requires:
  - phase: 03-ios-build-and-upload
    provides: api-key.ts pattern (mirrored for play-key.ts)
provides:
  - ProjectConfig extended with androidPackageName field
  - play-key.ts with resolvePlayKey, validatePlayCredentials, checkVersionCodeAcrossTracks, cleanupTempPlayKey
  - bilingual android i18n namespace (English + Arabic) covering full build/upload flow
  - googleapis@171.4.0 installed as dependency
affects: [04-02, 04-03, all Android build/upload plans]

# Tech tracking
tech-stack:
  added: [googleapis@171.4.0]
  patterns:
    - Service Account JSON resolution chain (env base64/path auto-detect -> config path -> not-found)
    - Credential validation via edits.insert/delete (test round-trip, not just auth)
    - First-time upload detection via applicationNotFound 404 response
    - versionCode cross-track validation with parseInt on string[] versionCodes from API
    - Temporary edit cleanup in finally blocks

key-files:
  created:
    - src/utils/play-key.ts
  modified:
    - src/types/config.ts
    - src/utils/config.ts
    - src/i18n/en/index.ts
    - src/i18n/ar/index.ts
    - src/i18n/i18n-types.ts
    - package.json
    - package-lock.json

key-decisions:
  - "GOOGLE_PLAY_SERVICE_ACCOUNT_KEY env var: value starting with / or . treated as path, otherwise treated as base64-encoded JSON content decoded to .flutter-deploy/play-service-account.json with mode 0o600"
  - "Credential validation uses edits.insert+delete round-trip (not just auth check) — detects applicationNotFound 404 as isFirstUpload=true signal"
  - "versionCode validation fails hard if Play API is unreachable — no upload without verification per locked decision"
  - "versionCodes from googleapis API are string[] in int64 format — always parseInt(vcStr, 10) before comparison"
  - "Temporary edit created for versionCode check is always deleted in finally block to avoid leaving dangling edits"

patterns-established:
  - "play-key.ts mirrors api-key.ts pattern: resolve -> validate -> cleanup lifecycle"
  - "Arabic i18n uses plain {param} syntax (no :type annotation); English BaseTranslation uses {param:string}"

requirements-completed: [AND-04, AND-05]

# Metrics
duration: 6min
completed: 2026-02-24
---

# Phase 4 Plan 01: Android Foundation Summary

**googleapis-powered Service Account key resolution, credential validation, versionCode cross-track checking, first-time upload detection, and bilingual android i18n namespace**

## Performance

- **Duration:** 6 min
- **Started:** 2026-02-24T14:54:19Z
- **Completed:** 2026-02-24T15:00:00Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- Installed googleapis@171.4.0 and extended ProjectConfig with androidPackageName field + ANDROID_PACKAGE_NAME env var override
- Created play-key.ts implementing full Service Account JSON resolution chain (env base64 decode -> env path -> config path), credential validation via edits.insert/delete, first-time upload detection (applicationNotFound 404), and cross-track versionCode validation with parseInt on string[] API response
- Added complete bilingual android i18n namespace (English + Arabic) covering all build/upload/error states including first-time upload guidance, versionCode conflict messages, credential prompts, and dry-run labels; regenerated i18n-types.ts

## Task Commits

Each task was committed atomically:

1. **Task 1: Install googleapis, extend ProjectConfig, implement play-key.ts** - `d9ecd5b` (feat)
2. **Task 2: Add bilingual i18n android namespace** - `0cf328a` (feat)

## Files Created/Modified

- `src/utils/play-key.ts` - Service Account JSON resolution, credential validation, versionCode cross-track check, temp key cleanup
- `src/types/config.ts` - Added androidPackageName optional field to ProjectConfig
- `src/utils/config.ts` - Added ANDROID_PACKAGE_NAME env var override in loadProjectConfig
- `src/i18n/en/index.ts` - Added android namespace with English strings (105 keys)
- `src/i18n/ar/index.ts` - Added android namespace with Arabic translations (105 keys)
- `src/i18n/i18n-types.ts` - Regenerated with android namespace types
- `package.json` / `package-lock.json` - Added googleapis@171.4.0

## Decisions Made

- GOOGLE_PLAY_SERVICE_ACCOUNT_KEY env var: value starting with `/` or `.` treated as file path; otherwise treated as base64-encoded JSON decoded to `projectPath/.flutter-deploy/play-service-account.json` with mode 0o600
- Credential validation performs a real edits.insert+delete round-trip rather than just auth check — this also catches the applicationNotFound 404 which signals isFirstUpload=true
- versionCode check is a blocking operation: if the Play API is unreachable, execution must fail (per locked project decision — no upload without verified versionCode)
- versionCodes from googleapis edits.tracks.list response are `string[]` in int64 format; always parsed with parseInt before comparison

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required at this plan stage. Credential prompts and setup guidance are handled at runtime when play-key.ts is invoked.

## Next Phase Readiness

- All types, utilities, and i18n strings are in place for Phase 04-02 (Android build command)
- play-key.ts is ready for import by android command handlers
- All i18n android namespace keys are available in both English and Arabic
- No blockers for 04-02 or 04-03

---
*Phase: 04-android-build-and-upload*
*Completed: 2026-02-24*

## Self-Check: PASSED

All files verified present. All task commits verified in git history.
