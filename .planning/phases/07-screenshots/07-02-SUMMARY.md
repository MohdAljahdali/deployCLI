---
phase: 07-screenshots
plan: 02
subsystem: device-capture
tags: [xcrun, simctl, adb, execa, ora, typescript, ios, android, screenshots]

# Dependency graph
requires:
  - phase: 07-screenshots/07-01
    provides: "ScreenConfig type and screenshot-config.ts utilities — baseline for capture module"
provides:
  - "src/utils/screenshot-capture.ts with all iOS and Android device detection and capture functions"
  - "listAvailableSimulators() — parses xcrun simctl list --json, filters isAvailable=true"
  - "checkIosSimulatorReady(udid) — discriminated union ready/reason/bootedUdid"
  - "bootAndWaitSimulator(udid) — ora spinner, polls every 2s, 120s timeout, handles already-booted"
  - "captureIosScreenshot(udid, outputPath) — uses explicit UDID via xcrun simctl io (never 'booted' alias)"
  - "listAdbDevices() — parses adb devices output, returns serial+state pairs for state==='device'"
  - "checkAndroidEmulatorReady(serial) — discriminated union ready/reason/foundSerial"
  - "listAvailableAvds() — resolves emulator binary from ANDROID_SDK_ROOT, runs emulator -list-avds"
  - "launchAndWaitAndroidEmulator(avdName, expectedSerial) — detached launch, getprop poll, returns actual serial"
  - "captureAndroidScreenshot(serial, outputPath) — exec-out + stdout:{file} for binary PNG integrity"
affects: [07-03, 07-04]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "xcrun simctl io {udid} screenshot pattern — never 'booted' alias to avoid ambiguity"
    - "adb exec-out screencap -p + stdout:{file} pattern — avoids pty line discipline PNG corruption"
    - "Detached emulator launch with child.unref() — emulator outlives CLI process"
    - "Post-boot adb rescan pattern — handles Android serial instability across relaunches"
    - "Already-booted error swallow pattern — xcrun simctl boot error with 'Booted' in message treated as success"

key-files:
  created:
    - src/utils/screenshot-capture.ts
  modified: []

key-decisions:
  - "iOS screenshots use xcrun simctl io {UDID} screenshot — never the 'booted' alias; explicit UDID required for correctness"
  - "Android PNG capture uses adb exec-out screencap -p with execa stdout:{file} — exec-out avoids pty line discipline corruption"
  - "bootAndWaitSimulator swallows xcrun simctl boot error if message includes 'Booted' — already-booted is success, not failure"
  - "launchAndWaitAndroidEmulator polls getprop sys.boot_completed on expectedSerial, then re-scans adb devices post-boot — handles serial instability"
  - "emulator binary resolved via ANDROID_SDK_ROOT env var with ~/Library/Android/sdk fallback — consistent with macOS default install path"

patterns-established:
  - "Anti-circular-dependency: no formatElapsed/formatFileSize imports from other modules — keeps screenshot-capture.ts independently usable"
  - "Discriminated union return types for device readiness checks — callers get structured error context without throwing"

requirements-completed: [SHOT-02, SHOT-03, SHOT-07]

# Metrics
duration: 2min
completed: 2026-02-25
---

# Phase 7 Plan 02: Screenshot Capture Module Summary

**Complete iOS and Android device detection and capture module using xcrun simctl and adb exec-out, with boot-wait utilities and binary-safe PNG capture**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-25T05:08:11Z
- **Completed:** 2026-02-25T05:09:54Z
- **Tasks:** 2
- **Files modified:** 1 (created)

## Accomplishments
- Created `src/utils/screenshot-capture.ts` with all 9 exported functions for iOS and Android device operations
- iOS section: simulator discovery, readiness check with discriminated union, boot-and-wait with 120s timeout, screenshot capture with explicit UDID
- Android section: adb device listing, emulator readiness check, AVD enumeration, detached emulator launch with post-boot serial rescan, binary-safe PNG capture via exec-out
- Build verified: `npx tsup` succeeds, zero TypeScript errors in screenshot-capture.ts

## Task Commits

Each task was committed atomically:

1. **Task 1 + Task 2: iOS and Android device detection and capture functions** - `ab7076f` (feat)

Note: Both tasks were written into the file in a single pass since they produce one cohesive module. Task 2 Android verification (exec-out, detached launch, build success) was confirmed against the committed code.

**Plan metadata:** (docs commit — see below)

## Files Created/Modified
- `src/utils/screenshot-capture.ts` - New: all iOS and Android device detection, boot-wait, and screenshot capture functions (9 exports)

## Decisions Made
- iOS capture uses explicit UDID via `xcrun simctl io {udid} screenshot` — never the `'booted'` alias (matches must_haves truth)
- Android capture uses `adb exec-out screencap -p` with `stdout: { file: outputPath }` — binary-safe approach prevents PNG corruption from pty line discipline
- `bootAndWaitSimulator` catches `xcrun simctl boot` error and checks message for `'Booted'` — treats already-booted as success, not failure
- `launchAndWaitAndroidEmulator` polls `getprop sys.boot_completed` then re-scans adb after boot — handles serial instability documented in research (Pitfall 3)
- emulator binary resolved via `ANDROID_SDK_ROOT` env var with `~/Library/Android/sdk` macOS fallback
- No imports from other project modules (no formatElapsed, etc.) — keeps module independently usable, consistent with anti-circular-dependency pattern

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

None. Pre-existing TypeScript errors in `changelog.ts` and `deploy-orchestrator.ts` remain out-of-scope (logged in deferred-items.md from Plan 01).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- All device capture functions ready for Plan 03 (screenshot session setup) and Plan 04 (interactive screenshot session)
- The session layer can call these functions without any subprocess knowledge — clean separation maintained
- No blockers for Plan 03

---
*Phase: 07-screenshots*
*Completed: 2026-02-25*
