---
phase: 10-guards-edit-ui-polish
plan: "03"
subsystem: guards
tags: [platform-guard, ios, macos, process.exit, stderr]

# Dependency graph
requires:
  - phase: 05-tui-and-deployment-flows
    provides: menu.ts handleMenuChoice() with iOS case blocks
  - phase: 03-ios-build-and-upload
    provides: ios.ts command action() entry point
provides:
  - "assertMacOS() guard utility in src/utils/platform.ts"
  - "Non-macOS users get clear error box + exit(1) before xcrun failures"
affects: [any future iOS command additions]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "OS guard pattern: assertMacOS() called before any iOS toolchain invocation"
    - "Conditional guard placement: after platforms array built in beta/release, unconditional in ios command"

key-files:
  created:
    - src/utils/platform.ts
  modified:
    - src/commands/ios.ts
    - src/commands/beta.ts
    - src/commands/release.ts
    - src/ui/menu.ts

key-decisions:
  - "Guard uses process.platform !== 'darwin' (positive macOS check, not negated Linux/Windows check)"
  - "Error output uses hand-drawn box with console.error (stderr) — no chalk/boxen dependency in guard path"
  - "beta/release guard placed AFTER platforms array built so --platform android bypasses guard on Linux/Windows"
  - "menu.ts guards in 'beta', 'beta-ios', 'release', 'release-ios' only — 'beta-android' and 'release-android' unguarded"

patterns-established:
  - "Platform guard pattern: import assertMacOS, call at entry point or conditionally after platforms built"

requirements-completed: [FIX-03]

# Metrics
duration: 6min
completed: 2026-02-25
---

# Phase 10 Plan 03: macOS Platform Guard Summary

**assertMacOS() guard injected into all iOS entry points — non-macOS users get an immediate clear error box instead of a confusing xcrun failure**

## Performance

- **Duration:** 6 min
- **Started:** 2026-02-25T10:54:05Z
- **Completed:** 2026-02-25T11:00:00Z
- **Tasks:** 2
- **Files modified:** 5 (1 created, 4 modified)

## Accomplishments

- Created `src/utils/platform.ts` with `assertMacOS()` — hand-drawn double-line error box to stderr, `process.exit(1)`, uses `os.type()` for human-readable OS name
- Injected guard unconditionally in `ios.ts` action() as first statement
- Injected conditional guard in `beta.ts` and `release.ts` after platforms array built (bypassed when `--platform android`)
- Injected guard in 4 iOS-including menu cases in `menu.ts`, leaving `beta-android` and `release-android` unguarded

## Task Commits

Each task was committed atomically:

1. **Task 1: Create assertMacOS() platform guard utility** - `98e9c84` (feat)
2. **Task 2: Inject assertMacOS() into iOS command entry points** - `5ee3cc4` (feat)

**Plan metadata:** `(pending — docs commit)`

## Files Created/Modified

- `src/utils/platform.ts` - assertMacOS() guard — checks process.platform, prints error box, exits with code 1
- `src/commands/ios.ts` - assertMacOS() as first statement in action()
- `src/commands/beta.ts` - conditional assertMacOS() after platforms array built
- `src/commands/release.ts` - conditional assertMacOS() after platforms array built
- `src/ui/menu.ts` - assertMacOS() in 'beta', 'beta-ios', 'release', 'release-ios' cases

## Decisions Made

- Used `process.platform !== 'darwin'` (not a Linux/Windows-specific check) for forward compatibility with any future OS
- Hand-drawn error box (string concatenation) instead of boxen/chalk to keep guard dependency-free
- `os.type()` used for the error message — returns 'Linux', 'Windows_NT', 'Darwin' which is more readable than `process.platform` values
- Guard in beta/release is placed AFTER the platforms if/else block — this is critical for `--platform android` to work without restriction on Linux/Windows

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

Pre-existing TypeScript errors in `changelog.ts` and `deploy-orchestrator.ts` were detected during `tsc --noEmit` checks. These are out of scope for this plan (not caused by this plan's changes). They were logged but not fixed per deviation scope boundary rules. None of the five files touched by this plan introduced any TypeScript errors.

## Next Phase Readiness

- macOS platform guard is complete and injected at all iOS entry points
- Phase 10 guard work (FIX-03) is done
- Ready for remaining Phase 10 plans (edit UI polish and other guards)

## Self-Check: PASSED

All files verified present on disk. All commits verified in git history.

---
*Phase: 10-guards-edit-ui-polish*
*Completed: 2026-02-25*
