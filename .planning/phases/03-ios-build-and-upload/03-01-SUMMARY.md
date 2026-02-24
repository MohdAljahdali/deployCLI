---
phase: 03-ios-build-and-upload
plan: 01
subsystem: ios
tags: [xcrun-altool, fs-extra, execa, typesafe-i18n, credentials, p8-key]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: ProjectConfig type, config load/save utilities, i18n infrastructure
  - phase: 02-version-management
    provides: pubspec version reading (indirectly referenced)
provides:
  - Extended ProjectConfig with iOS-specific fields (appleId, bundleId, appStoreKeyPath, appleAppSpecificPassword, appleIdEmail)
  - api-key.ts utility with full .p8 key resolution chain (env base64, standard dirs, config path)
  - Credential validation via xcrun altool --list-providers (both API key and App-Specific Password)
  - App-Specific Password resolution (env var + config precedence)
  - Bilingual ios i18n namespace (English + Arabic) covering full build/upload flow
affects: [03-02, 03-03, any ios build/upload plan]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Discriminated union result types (ApiKeyResult | ApiKeyNotFound) for type-safe resolution outcomes"
    - "Env var override chain: env var ?? config field (consistent with existing pattern in loadProjectConfig)"
    - "isTemp flag on resolved key signals cleanup responsibility to caller"

key-files:
  created:
    - src/utils/api-key.ts
  modified:
    - src/types/config.ts
    - src/utils/config.ts
    - src/i18n/en/index.ts
    - src/i18n/ar/index.ts

key-decisions:
  - "appleIdEmail added as separate field from appleId — appleId is numeric App Store Connect app ID, appleIdEmail is email address for App-Specific Password auth"
  - "APPLE_ID_EMAIL env var drives appleIdEmail resolution (not APPLE_ID to avoid confusion with numeric appleId)"
  - "validateAppPassword and validateCredentials both use xcrun altool --list-providers — JSON tool-errors array signals failure"
  - "Base64 key decoded to projectPath/.flutter-deploy/AuthKey_{keyId}.p8 with mode 0o600 for security"

patterns-established:
  - "Credential resolution: env var ?? config field (same pattern as appStoreKeyId, appStoreIssuerId)"
  - "xcrun altool JSON output parsing: check tool-errors array for failures, treat empty/missing as success"
  - "isTemp flag drives cleanupTempKey call in finally block after upload"

requirements-completed: [IOS-04]

# Metrics
duration: 3min
completed: 2026-02-24
---

# Phase 3 Plan 01: iOS Foundation (Config, Credentials, i18n) Summary

**Extended ProjectConfig with iOS fields, implemented .p8 key resolution chain with credential validation via xcrun altool, and added bilingual ios i18n namespace covering the full build/upload flow**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-24T13:42:04Z
- **Completed:** 2026-02-24T13:45:00Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- Extended `ProjectConfig` with 5 new iOS-specific fields (appleId, bundleId, appStoreKeyPath, appleAppSpecificPassword, appleIdEmail) and added env var overrides in `loadProjectConfig`
- Created `src/utils/api-key.ts` with full .p8 key resolution chain: env base64 decode -> standard altool dirs -> explicit config path -> not-found
- Implemented credential validation (`validateCredentials`, `validateAppPassword`) via `xcrun altool --list-providers` with JSON tool-errors parsing
- Added `resolveAppSpecificPassword` (APPLE_ID_EMAIL env var + config precedence) and `cleanupTempKey` for post-upload temp file removal
- Added complete `ios` namespace to both English (`BaseTranslation` typed) and Arabic (`Translation` plain params) locale files — 45 strings covering all build/upload states

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend ProjectConfig and implement api-key.ts** - `9d1f738` (feat)
2. **Task 2: Add bilingual i18n ios namespace** - `0f23f36` (feat)

**Plan metadata:** (docs commit below)

## Files Created/Modified

- `src/utils/api-key.ts` - Full .p8 key resolution, credential validation, App-Specific Password resolution, temp key cleanup
- `src/types/config.ts` - Added appleId, bundleId, appStoreKeyPath, appleAppSpecificPassword, appleIdEmail to ProjectConfig
- `src/utils/config.ts` - Added APPLE_ID_NUMBER, BUNDLE_ID, APPLE_APP_SPECIFIC_PASSWORD env var overrides in loadProjectConfig
- `src/i18n/en/index.ts` - Added complete ios namespace with BaseTranslation typed syntax ({param:string})
- `src/i18n/ar/index.ts` - Added complete ios namespace with plain {param} syntax

## Decisions Made

- Added `appleIdEmail` as a separate field distinct from `appleId` (numeric app ID) to avoid confusion when using App-Specific Password auth — `appleId` stays numeric, `appleIdEmail` holds the email address
- Used `APPLE_ID_EMAIL` env var for email resolution rather than `APPLE_ID` to match the dedicated field name
- JSON output from `xcrun altool` parsed defensively: non-JSON stdout treated as success (some Xcode versions omit JSON on clean runs)
- `.p8` files decoded from base64 written to `projectPath/.flutter-deploy/` (not global homedir) to keep temp keys project-scoped
- File mode `0o600` on decoded temp .p8 file for security

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required for this foundation plan. Credential resolution utilities are ready but require users to provide API keys/passwords at runtime via env vars or config.

## Next Phase Readiness

- Plan 03-02 (iOS build) can now import `ProjectConfig` iOS fields and `api-key.ts` utilities
- Plan 03-03 (iOS upload) can use full credential resolution chain + validation
- All i18n strings for the complete build/upload flow are available in both English and Arabic
- No blockers for Plans 03-02 or 03-03

---
*Phase: 03-ios-build-and-upload*
*Completed: 2026-02-24*
