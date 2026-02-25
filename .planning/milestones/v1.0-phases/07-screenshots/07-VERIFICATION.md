---
phase: 07-screenshots
verified: 2026-02-25T09:00:00Z
status: passed
score: 17/17 must-haves verified
re_verification: false
---

# Phase 7: Screenshots Verification Report

**Phase Goal:** Users can capture screenshots from iOS Simulator and Android emulator for all configured screens, with language-routed output paths and interactive per-screen control
**Verified:** 2026-02-25T09:00:00Z
**Status:** passed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

All 17 truths derived from plan must_haves across the four plans.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | ScreenConfig interface exists with all 7 fields (name, delay, orientation, description, filename, enabled, platform) | VERIFIED | `src/types/config.ts` lines 1-9: all 7 fields present, `name` required, 6 optional |
| 2 | ProjectConfig.screenshotScreens type is ScreenConfig[] (not string[]) | VERIFIED | `src/types/config.ts` line 21: `screenshotScreens: ScreenConfig[]` |
| 3 | ProjectConfig has iosSimulatorUdid and androidEmulatorSerial fields | VERIFIED | `src/types/config.ts` lines 22-23: both optional fields present |
| 4 | migrateScreenshotScreens() converts old string[] to ScreenConfig[] correctly | VERIFIED | `src/utils/screenshot-config.ts` lines 8-17: handles string items and object items |
| 5 | i18n screenshot namespace exists in both English and Arabic with all session strings | VERIFIED | `src/i18n/en/index.ts` and `src/i18n/ar/index.ts` both have `screenshot:` namespace; `src/i18n/i18n-types.ts` confirms type generation |
| 6 | iOS screenshots captured via xcrun simctl io {UDID} screenshot — never the 'booted' alias | VERIFIED | `src/utils/screenshot-capture.ts` line 122: `execa('xcrun', ['simctl', 'io', udid, 'screenshot', outputPath])` with udid parameter |
| 7 | Android screenshots use adb -s {serial} exec-out screencap -p with stdout:{file} for binary safety | VERIFIED | `src/utils/screenshot-capture.ts` lines 268-270: `exec-out`, `screencap`, `-p`, `stdout: { file: outputPath }` |
| 8 | Booted iOS simulator detected by comparing running UDID against config UDID | VERIFIED | `src/utils/screenshot-capture.ts` lines 62-71: `checkIosSimulatorReady()` discriminated union with `wrong_udid` reason |
| 9 | No simulator running triggers offer to boot; wrong UDID shows clear error and exits | VERIFIED | `src/commands/screenshots.ts` lines 106-125: `none_running` path offers boot, `wrong_udid` logs error and returns |
| 10 | Android emulator boot polling uses getprop sys.boot_completed every 2s, timeout 120s | VERIFIED | `src/utils/screenshot-capture.ts` lines 219-234: polls `sys.boot_completed` every 2000ms, TIMEOUT=120000 |
| 11 | Screen list reordered via Space (grab/release) + arrow keys in custom @inquirer/core prompt | VERIFIED | `src/ui/screenshot-tui.ts` lines 18-70: `createPrompt` with `useKeypress`, `isSpaceKey` toggles dragging, arrows move items |
| 12 | Screens can be added (name only required), deleted, and toggled via TUI | VERIFIED | `src/ui/screenshot-tui.ts` lines 120-167: add/toggle/delete all implemented with proper guards |
| 13 | Manage-screens TUI saves changes back to project config atomically after each operation | VERIFIED | `src/ui/screenshot-tui.ts`: `saveProjectConfig` called at lines 126, 137, 153, 164 — after add, reorder, toggle, delete |
| 14 | Running flutter-deploy screenshots shows platform prompt, language prompt, then per-screen session | VERIFIED | `src/commands/screenshots.ts` lines 83-97: platform select then lang input; `node dist/index.js screenshots --help` returns real command |
| 15 | Per-screen: Enter captures, s skips, r retries, q quits with confirmation showing count | VERIFIED | `src/commands/screenshots.ts` lines 196-263: all four keys handled including `confirmQuit(savedCount)` |
| 16 | Session end summary table shows each screen with status icon (captured/failed/skipped) | VERIFIED | `src/commands/screenshots.ts` lines 266-313: summary table with `statusCaptured`/`statusFailed`/`statusSkipped` icons |
| 17 | Output paths follow screenshots/{platform}/{lang}/{filename} with auto-overwrite | VERIFIED | `src/utils/screenshot-config.ts` lines 35-41: `buildScreenshotDir` returns `{projectPath}/screenshots/{platform}/{lang}`; used in screenshots.ts line 191 |

**Score:** 17/17 truths verified

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/types/config.ts` | ScreenConfig type, updated ProjectConfig | VERIFIED | ScreenConfig (7 fields), screenshotScreens: ScreenConfig[], iosSimulatorUdid, androidEmulatorSerial — all present |
| `src/utils/screenshot-config.ts` | Migration helper, screen filename generator | VERIFIED | Exports: migrateScreenshotScreens, buildScreenFilename, buildScreenshotDir, shouldCaptureScreen |
| `src/i18n/en/index.ts` | English screenshot namespace | VERIFIED | `screenshot:` key present with full bilingual namespace |
| `src/i18n/ar/index.ts` | Arabic screenshot namespace | VERIFIED | `screenshot:` key present with Arabic translations |
| `src/utils/screenshot-capture.ts` | All iOS and Android device detection and capture functions | VERIFIED | 9 exports: listAvailableSimulators, checkIosSimulatorReady, bootAndWaitSimulator, captureIosScreenshot, listAdbDevices, checkAndroidEmulatorReady, listAvailableAvds, launchAndWaitAndroidEmulator, captureAndroidScreenshot |
| `src/ui/screenshot-tui.ts` | Custom reorder prompt, manage-screens TUI, session header renderer | VERIFIED | Exports: reorderScreensPrompt (createPrompt-based), renderSessionHeader, runManageScreensTui |
| `src/commands/screenshots.ts` | Full screenshots command with session loop, thumbnail preview, summary | VERIFIED | Exports: makeScreenshotsCommand, runScreenshotsFlow — complete with all session steps |
| `src/index.ts` | Updated screenshots command registration (replaces stub) | VERIFIED | Line 8: `import { makeScreenshotsCommand } from './commands/screenshots.js'`; line 114: `program.addCommand(makeScreenshotsCommand())` |
| `src/ui/menu.ts` | screenshots menu choice wired to runScreenshotsFlow | VERIFIED | Line 8: `import { runScreenshotsFlow }` from screenshots; lines 161-163: `case 'screenshots': await runScreenshotsFlow(projectConfig)` |
| `package.json` | terminal-image and @inquirer/core dependencies | VERIFIED | Both present: `"terminal-image": "^4.2.0"`, `"@inquirer/core": "^11.1.5"` |
| `tsup.config.ts` | terminal-image external (not noExternal — deviation accepted) | VERIFIED | terminal-image kept external via dynamic import (CJS transitive dep prevents bundling); documented in tsup.config.ts comment |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/utils/screenshot-config.ts` | `src/types/config.ts` | `import ScreenConfig` | WIRED | Line 1: `import type { ScreenConfig } from '../types/config.js'` |
| `src/i18n/en/index.ts` | `src/i18n/ar/index.ts` | matching key structure enforced by typesafe-i18n | WIRED | Both have `screenshot:` namespace; i18n-types.ts regenerated with screenshot type block |
| `src/utils/screenshot-capture.ts` | xcrun simctl | `execa('xcrun', ['simctl', 'io', udid, 'screenshot', ...])` | WIRED | Line 122: exact simctl io pattern with explicit UDID |
| `src/utils/screenshot-capture.ts` | adb exec-out | `execa('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], { stdout: { file: outputPath } })` | WIRED | Lines 268-270: exact exec-out + stdout:{file} pattern |
| `src/ui/screenshot-tui.ts` | `@inquirer/core` | `createPrompt, useState, useKeypress, isUpKey, isDownKey, isSpaceKey, isEnterKey` | WIRED | Lines 1-9: all six hooks imported and used in reorderScreensPrompt |
| `src/ui/screenshot-tui.ts` | `src/utils/config.ts` | `saveProjectConfig` for atomic config writes | WIRED | Line 15 import; called 4 times after each mutation operation |
| `src/commands/screenshots.ts` | `src/utils/screenshot-capture.ts` | checkIosSimulatorReady, captureIosScreenshot, checkAndroidEmulatorReady, captureAndroidScreenshot | WIRED | Lines 15-24: all 8 capture functions imported; used throughout runScreenshotsFlow |
| `src/commands/screenshots.ts` | `src/ui/screenshot-tui.ts` | runManageScreensTui, renderSessionHeader | WIRED | Line 25: both imported; renderSessionHeader called line 183; runManageScreensTui called line 329 |
| `src/commands/screenshots.ts` | terminal-image | dynamic `await import('terminal-image')` in try/catch | WIRED | Lines 221-226 (per-screen) and 305-311 (summary): dynamic import with silent catch |
| `src/ui/menu.ts` | `src/commands/screenshots.ts` | `runScreenshotsFlow(currentConfig)` | WIRED | Line 8 import; line 162: `await runScreenshotsFlow(projectConfig)` in screenshots case |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| SHOT-01 | 07-04 | User can capture screenshots from iOS Simulator via xcrun simctl | SATISFIED | `captureIosScreenshot()` uses `xcrun simctl io {udid} screenshot`; integrated in runScreenshotsFlow |
| SHOT-02 | 07-02 | User can capture screenshots from Android emulator via adb | SATISFIED | `captureAndroidScreenshot()` uses `adb exec-out screencap -p`; integrated in runScreenshotsFlow |
| SHOT-03 | 07-01 | Screenshot screen list is configurable per project in config | SATISFIED | `ScreenConfig[]` type in ProjectConfig; `runManageScreensTui` provides add/edit/delete/toggle TUI |
| SHOT-04 | 07-01, 07-04 | User selects language and screenshots save to correct Fastlane folder paths | SATISFIED | Language input prompt in runScreenshotsFlow; `buildScreenshotDir` returns `{project}/screenshots/{platform}/{lang}` |
| SHOT-05 | 07-01, 07-04 | For each screen: show name/number, wait for Enter (capture), s (skip), or q (quit) | SATISFIED | Per-screen loop in screenshots.ts with readSingleKey handling Enter/s/r/q; renderSessionHeader shows name/number |
| SHOT-06 | 07-03 | CLI can start iOS Simulator if not running (offer to boot a device) | SATISFIED | `bootAndWaitSimulator()` in screenshot-capture.ts; offer-to-boot flow in screenshots.ts lines 112-125 |
| SHOT-07 | 07-02 | CLI can start Android emulator if not running (offer to launch an AVD) | SATISFIED | `launchAndWaitAndroidEmulator()` with detached launch + getprop polling; offer-to-launch flow in screenshots.ts lines 147-163 |
| SHOT-08 | 07-04 | Summary shown after capture: count of captured vs skipped | SATISFIED | Session summary table at end of runScreenshotsFlow; `totalCaptured({count})` shows final count |

All 8 SHOT requirements: SATISFIED. No orphaned requirements found — all 8 IDs appear in plan frontmatter and all map to verified code.

---

### Anti-Patterns Found

No blockers or warnings found.

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (none) | — | No TODO/FIXME/placeholder/stub patterns found | — | — |

Specific checks performed:
- No `TODO`, `FIXME`, `XXX`, `HACK`, `PLACEHOLDER`, "coming soon", "will be here" in any of the 4 new files
- No `return null` / `return {}` / empty implementations
- `screenshotsComingSoon` string remains only in the i18n en/ar locale files as a legacy string key (not referenced in active code paths — index.ts no longer calls it)
- `exec-out` confirmed present; no use of `shell screencap`
- iOS capture uses explicit UDID argument, not the string `"booted"` as argument

---

### Human Verification Required

The following behaviors cannot be verified programmatically and need runtime confirmation:

**1. iOS Simulator Boot Offer**
- **Test:** With no simulator running, run `flutter-deploy screenshots`, select iOS. Verify the prompt "Boot the configured simulator?" appears with the UDID and a list of available simulators.
- **Expected:** Correct UDID shown, list of simulators printed, Y/n confirm triggers `bootAndWaitSimulator`, spinner shown.
- **Why human:** Requires a macOS machine with Xcode simulator installed; depends on live xcrun output.

**2. Android Emulator Launch Offer**
- **Test:** With no emulator running, run `flutter-deploy screenshots`, select Android. Verify "Launch Android emulator?" appears and emulator boots.
- **Expected:** AVD list resolved, user prompted, emulator launches detached, adb polling occurs, session resumes with actual serial.
- **Why human:** Requires Android SDK installed; emulator binary path resolution varies by machine.

**3. Per-Screen Keyboard Controls**
- **Test:** Run a screenshot session, at the capture prompt press Enter, then s, then r, then q (confirm and decline).
- **Expected:** Enter triggers capture (ora spinner, simctl/adb call, thumbnail attempt); s skips; r loops back to prompt; q shows quit confirmation with saved count.
- **Why human:** stdin raw mode behavior requires interactive terminal; automated testing would need a PTY emulator.

**4. Terminal Thumbnail Preview**
- **Test:** Successfully capture a screenshot, observe whether a thumbnail appears inline.
- **Expected:** On supporting terminals (iTerm2, Kitty): inline PNG thumbnail rendered. On unsupported terminals: no output, no error.
- **Why human:** Terminal capability is environment-specific; dynamic import('terminal-image') fallback can only be confirmed live.

**5. Session Summary Table**
- **Test:** Complete a session with a mix of captured, skipped, and failed screens. Observe the summary.
- **Expected:** Table with screen name, status icon (checkmark/cross/dash), and filename column. Final line shows total captured count.
- **Why human:** Visual formatting; column alignment and i18n string rendering need visual inspection.

**6. Manage-Screens TUI**
- **Test:** Run `flutter-deploy screenshots --manage`. Add a screen, reorder (if 2+ screens), toggle, delete.
- **Expected:** Config file updated after each operation; changes persist across CLI invocations.
- **Why human:** Interactive TUI keyboard navigation requires real terminal; file persistence confirmed against `~/.flutter-deploy/` or equivalent config path.

---

### Gaps Summary

No gaps. All 17 observable truths verified, all 10 key links confirmed wired, all 8 SHOT requirements satisfied by actual code, no anti-patterns found, committed code confirmed at hashes b5224b6, ab7076f, 915711f, a57be5d.

The only deviation from plan specs — `terminal-image` kept external rather than in `noExternal` — is a correct engineering decision documented in both the SUMMARY and tsup.config.ts. The dynamic import pattern is functionally equivalent and is the appropriate solution for a package with CJS transitive dependencies.

---

_Verified: 2026-02-25T09:00:00Z_
_Verifier: Claude (gsd-verifier)_
