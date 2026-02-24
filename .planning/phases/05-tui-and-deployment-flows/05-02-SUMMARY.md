---
phase: 05-tui-and-deployment-flows
plan: 02
subsystem: deploy
tags: [commander, inquirer, semver, orchestrator, beta, release, ios, android]

# Dependency graph
requires:
  - phase: 05-01
    provides: PlatformDeployResult types, showDeployConfirmation/showReleaseConfirmation/renderDeploySummary, deploy i18n namespace
  - phase: 03-ios-build-and-upload
    provides: runIosBuild, uploadWithAltool/uploadWithFastlane, api-key utilities
  - phase: 04-android-build-and-upload
    provides: runAndroidBuild, uploadWithGooglePlayApi/uploadWithFastlaneSupply, play-key utilities
provides:
  - runIosDeployFlow() — callable iOS deploy function returning typed result (no process.exit)
  - runAndroidDeployFlow() — callable Android deploy function returning typed result (no process.exit)
  - runCombinedDeployFlow() — shared orchestrator for beta/release combining both platforms
  - makeBetaCommand() — thin Commander wrapper for 'beta' deploy (TestFlight + GP internal)
  - makeReleaseCommand() — thin Commander wrapper for 'release' deploy (App Store + GP production)
affects:
  - 05-03-PLAN.md (TUI menu calls runCombinedDeployFlow directly)
  - src/commands/ios.ts and android.ts (now delegate to extracted functions)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - extracted deploy logic returns typed result objects instead of calling process.exit (pure refactor)
    - skipConfirmation/skipCredentialPrompt flags enable orchestrator to bypass per-platform prompts
    - thin Commander wrapper pattern — commands parse flags and delegate to shared orchestrator
    - error recovery loop in orchestrator uses while(true) with explicit break/return for each choice

key-files:
  created:
    - src/utils/deploy-ios.ts
    - src/utils/deploy-android.ts
    - src/utils/deploy-orchestrator.ts
    - src/commands/beta.ts
    - src/commands/release.ts
  modified:
    - src/commands/ios.ts
    - src/commands/android.ts

key-decisions:
  - "skipConfirmation: true used for orchestrator calls to runIosDeployFlow/runAndroidDeployFlow — skips per-platform confirmation and upload method prompts, uses altool/api as defaults"
  - "skipCredentialPrompt flag kept false in orchestrator calls — credential resolution happens inside each platform flow (orchestrator does not pre-validate)"
  - "Interactive version bump path includes only patch/minor/major choices (not 'build') since deploy context makes build-only bump rare; custom semver handled via --version flag"

patterns-established:
  - "Pattern: Extracted deploy flows (deploy-ios.ts, deploy-android.ts) return typed result objects — callers check results and decide exit codes or error recovery"
  - "Pattern: Orchestrator calls platform flows with skipConfirmation:true to suppress per-platform prompts and use sensible defaults for upload method selection"

requirements-completed: [DEP-01, DEP-02, DEP-03, DEP-04, CLI-03]

# Metrics
duration: 5min
completed: 2026-02-24
---

# Phase 5 Plan 02: Deploy Logic Extraction and Beta/Release Commands Summary

**iOS/Android deploy logic extracted into callable async functions, combined beta/release deploy orchestrator with version bump, confirmation, platform ordering, error recovery, config auto-save, and store URLs — all coordinated through a single `runCombinedDeployFlow()` shared by CLI and TUI**

## Performance

- **Duration:** 5 min
- **Started:** 2026-02-24T18:13:35Z
- **Completed:** 2026-02-24T18:18:38Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- Created `src/utils/deploy-ios.ts` with `runIosDeployFlow()` — full iOS deploy sequence (credentials, build, upload, retry loop) returning `IosDeployFlowResult` with no `process.exit` calls
- Created `src/utils/deploy-android.ts` with `runAndroidDeployFlow()` — full Android deploy sequence returning `AndroidDeployFlowResult` with no `process.exit` calls
- Updated `src/commands/ios.ts` and `src/commands/android.ts` to thin wrappers that delegate to extracted functions and check results for exit codes — behavior unchanged for standalone commands
- Created `src/utils/deploy-orchestrator.ts` with `runCombinedDeployFlow()` implementing: version bump (patch/minor/major/keep/literal-semver with semver.valid), deploy confirmation (typed-name for release, Y/n for beta), platform order selection, sequential deploy with error recovery (continue-to-next/retry/cancel-all + upload-only retry), config auto-save, deploy summary, and store URLs
- Created `src/commands/beta.ts` (thin wrapper, mode='beta', tracks: TestFlight + GP internal)
- Created `src/commands/release.ts` (thin wrapper, mode='release', tracks: App Store + GP production)
- Both commands support `--dry-run`, `--platform ios|android|all`, and `--version patch|minor|major|keep|X.Y.Z` flags

## Task Commits

Each task was committed atomically:

1. **Task 1: Extract iOS and Android deploy logic into reusable functions** - `80492fa` (feat)
2. **Task 2: Create shared deploy orchestrator and beta/release commands** - `091eb5d` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified
- `src/utils/deploy-ios.ts` — New: `IosDeployOptions`, `IosDeployFlowResult`, `runIosDeployFlow()` — full iOS deploy flow with typed return result
- `src/utils/deploy-android.ts` — New: `AndroidDeployOptions`, `AndroidDeployFlowResult`, `runAndroidDeployFlow()` — full Android deploy flow with typed return result
- `src/utils/deploy-orchestrator.ts` — New: `CombinedDeployOptions`, `runCombinedDeployFlow()` — shared combined deploy orchestrator
- `src/commands/beta.ts` — New: `makeBetaCommand()` — thin Commander wrapper, mode='beta'
- `src/commands/release.ts` — New: `makeReleaseCommand()` — thin Commander wrapper, mode='release'
- `src/commands/ios.ts` — Updated: delegates to `runIosDeployFlow()`, checks result for exit code
- `src/commands/android.ts` — Updated: delegates to `runAndroidDeployFlow()`, checks result for exit code

## Decisions Made
- `skipConfirmation: true` used for orchestrator calls to per-platform flows — skips the pre-build confirmation, upload confirmation, and upload method selection prompts; uses `altool`/`api` as defaults for combined deploy flow
- `skipCredentialPrompt` kept `false` in orchestrator calls — credential resolution happens inside each platform flow directly (orchestrator does not pre-validate credentials before calling platform flows)
- Interactive version bump path includes `patch/minor/major` choices only (not `build`) — deploy context makes build-only bumps rare; custom semver handled via `--version X.Y.Z` flag

## Deviations from Plan

None — plan executed exactly as written.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness
- `runCombinedDeployFlow()` ready for TUI menu consumption (Plan 03)
- `makeBetaCommand()` and `makeReleaseCommand()` ready to register in `src/index.ts` (Plan 03 or final wiring)
- All 14 plan verification criteria confirmed passing

## Self-Check: PASSED

All created files verified present on disk. Both task commits (80492fa, 091eb5d) confirmed in git log.

---
*Phase: 05-tui-and-deployment-flows*
*Completed: 2026-02-24*
