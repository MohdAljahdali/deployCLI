---
phase: 03-ios-build-and-upload
verified: 2026-02-24T00:00:00Z
status: passed
score: 5/5 success criteria verified
re_verification: false
gaps: []
human_verification:
  - test: "Run `flutter-deploy ios --dry-run` from a configured project directory"
    expected: "Prints auth method selection, then [DRY-RUN] prefixed commands for validate, build, and upload without executing any real processes"
    why_human: "Cannot execute interactive CLI prompts programmatically; dry-run output requires a live terminal session"
  - test: "Run `flutter-deploy ios` with APP_STORE_CONNECT_PRIVATE_KEY set to a base64-encoded .p8 key"
    expected: "Key is decoded to {project}/.flutter-deploy/AuthKey_{keyId}.p8 with mode 0600, used for upload, then deleted afterward"
    why_human: "Requires a real Apple API key and App Store Connect account to exercise the full path"
  - test: "Simulate an xcrun altool upload that exits 0 but returns tool-errors in JSON"
    expected: "CLI reports upload failed, shows actionable error suggestion, offers retry/cancel prompt"
    why_human: "Requires mocking xcrun altool to return exit 0 + tool-errors JSON; cannot verify runtime behavior statically"
---

# Phase 3: iOS Build and Upload Verification Report

**Phase Goal:** Users can build a Flutter iOS app and upload it to TestFlight with one command, with robust error detection regardless of xcrun altool's exit code behavior
**Verified:** 2026-02-24
**Status:** PASSED
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths (from ROADMAP.md Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Running `ios` builds an IPA with `flutter build ipa --release` and shows a progress spinner; build failures surface the relevant flutter error output | VERIFIED | `ios-build.ts:138` — `execa('flutter', ['build', 'ipa', '--release'])` with async iteration; ora spinner started at line 132; `BuildFailure.allOutput` joined and printed in `ios.ts:195` |
| 2 | The CLI uploads the IPA to TestFlight via xcrun altool, parsing JSON output to detect silent failures that do not set a non-zero exit code | VERIFIED | `ios-upload.ts:198` — `execa('xcrun', args)` with `--output-format json`; `parseAltoolJson` + `detectAltoolFailure` at lines 94–153 check `tool-errors` field regardless of exit code; failure check at line 219: `exitCode !== 0 \|\| jsonError != null` |
| 3 | User can configure Fastlane pilot as the iOS uploader per project and the CLI uses it instead of xcrun altool | VERIFIED | `ios-upload.ts:317` — `uploadWithFastlane` with `fastlane pilot upload --api_key --skip_waiting_for_build_processing true`; upload method select prompt in `ios.ts:233–239`; `checkFastlaneInstalled` gate at `ios.ts:244` |
| 4 | If the App Store Connect .p8 API key is in an environment variable as base64, the CLI decodes it to disk at the correct path before upload | VERIFIED | `api-key.ts:70–78` — checks `APP_STORE_CONNECT_PRIVATE_KEY`, decodes with `Buffer.from(b64, 'base64').toString('utf8')`, writes to `{projectPath}/.flutter-deploy/AuthKey_{keyId}.p8` with `mode: 0o600`; `isTemp: true` flag drives `cleanupTempKey` in `ios.ts:367–373` |
| 5 | Running `ios --dry-run` prints all commands with [DRY-RUN] prefix without building or uploading anything | VERIFIED | `ios.ts:114–115` (validate dry-run), `ios.ts:179` (build dry-run), `ios.ts:257–265` (upload dry-run); mock `BuildResult` prevents real build; `uploadDone = true; break` skips real upload |

**Score:** 5/5 success criteria verified

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/types/config.ts` | Extended ProjectConfig with iOS fields | VERIFIED | Contains `appleId`, `bundleId`, `appStoreKeyPath`, `appleAppSpecificPassword`, `appleIdEmail` (lines 23–31) |
| `src/utils/api-key.ts` | .p8 resolution, credential validation, App-Specific Password, cleanup | VERIFIED | Exports `resolveApiKey`, `validateCredentials`, `validateAppPassword`, `resolveAppSpecificPassword`, `cleanupTempKey`; 229 lines; substantive implementation |
| `src/utils/ios-build.ts` | Flutter IPA build with multi-stage spinner, IPA discovery, log capture | VERIFIED | Exports `runIosBuild`, `findBuiltIpa`, `formatElapsed`, `formatFileSize`; 244 lines; execa async iteration at line 142; ora spinner with stopAndPersist at line 78 |
| `src/utils/ios-upload.ts` | xcrun altool upload with JSON parsing, Fastlane pilot, error classification | VERIFIED | Exports `uploadWithAltool`, `uploadWithAltoolAppPassword`, `uploadWithFastlane`, `checkFastlaneInstalled`, `saveFailureLog`; 382 lines; `detectAltoolFailure` implements silent failure detection |
| `src/commands/ios.ts` | Full interactive iOS command handler | VERIFIED | Exports `makeIosCommand`; 378 lines (well above 150 min); all 11 flow steps implemented |
| `src/index.ts` | CLI entry point with ios command registered | VERIFIED | Line 6: `import { makeIosCommand } from './commands/ios.js'`; line 24: `program.addCommand(makeIosCommand())` |
| `src/i18n/en/index.ts` | English ios namespace | VERIFIED | `ios:` key at line 89 with all 45+ strings covering build/upload/error/credential/dry-run states |
| `src/i18n/ar/index.ts` | Arabic ios namespace | VERIFIED | `ios:` key at line 89 with matching Arabic translations |
| `src/utils/config.ts` | Env var overrides for iOS fields | VERIFIED | Lines 36–38: `APPLE_ID_NUMBER`, `BUNDLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` env var overrides in `loadProjectConfig` |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/utils/api-key.ts` | `src/types/config.ts` | `ProjectConfig` type import | VERIFIED | Line 5: `import type { ProjectConfig } from '../types/config.js'` |
| `src/utils/api-key.ts` | `xcrun altool --list-providers` | execa subprocess call | VERIFIED | Lines 117–126 (`validateCredentials`) and 163–172 (`validateAppPassword`) call `execa('xcrun', ['altool', '--list-providers', ...])` |
| `src/utils/ios-build.ts` | `flutter build ipa --release` | execa async iteration | VERIFIED | Line 138: `execa('flutter', ['build', 'ipa', '--release'], { cwd: projectPath })`; line 142: `for await (const line of subprocess)` |
| `src/utils/ios-upload.ts` | `xcrun altool --upload-package` | execa with JSON output parsing | VERIFIED | Line 198: `execa('xcrun', args)` with args including `'--upload-package'` and `'--output-format', 'json'` |
| `src/utils/ios-upload.ts` | `fastlane pilot upload` | execa subprocess | VERIFIED | Line 339: `execa('fastlane', args)` with args `['pilot', 'upload', '--ipa', ...]` |
| `src/utils/ios-upload.ts` | `tool-errors` JSON field | JSON.parse of altool output | VERIFIED | `detectAltoolFailure` (line 122) reads `parsed['tool-errors']`, checks `Array.isArray && length > 0` |
| `src/commands/ios.ts` | `src/utils/ios-build.ts` | `runIosBuild` import | VERIFIED | Line 18: `import { runIosBuild, type BuildResult } from '../utils/ios-build.js'`; called at line 191 |
| `src/commands/ios.ts` | `src/utils/ios-upload.ts` | upload function imports | VERIFIED | Lines 20–24: imports `uploadWithAltool`, `uploadWithAltoolAppPassword`, `uploadWithFastlane`, `checkFastlaneInstalled` |
| `src/commands/ios.ts` | `src/utils/api-key.ts` | `resolveApiKey`/`validateCredentials` imports | VERIFIED | Lines 9–17: imports all five api-key.ts exports |
| `src/commands/ios.ts` | `src/i18n/loader.ts` | `getL().ios` namespace | VERIFIED | Line 32: `const L = getL()`; used throughout as `L.ios.*()` |
| `src/index.ts` | `src/commands/ios.ts` | `makeIosCommand` import + addCommand | VERIFIED | Line 6: import; line 24: `program.addCommand(makeIosCommand())` |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| IOS-01 | 03-02-PLAN, 03-03-PLAN | CLI builds iOS app with `flutter build ipa --release` | SATISFIED | `ios-build.ts:138` — `execa('flutter', ['build', 'ipa', '--release'])` with streaming output and multi-stage spinner |
| IOS-02 | 03-02-PLAN, 03-03-PLAN | CLI uploads IPA via xcrun altool with JSON output parsing for error detection | SATISFIED | `ios-upload.ts` — `uploadWithAltool` parses `--output-format json`, `detectAltoolFailure` checks `tool-errors` field, failure triggered on `exitCode !== 0 \|\| jsonError != null` |
| IOS-03 | 03-02-PLAN, 03-03-PLAN | CLI supports Fastlane pilot as alternative iOS uploader | SATISFIED | `ios-upload.ts:317` — `uploadWithFastlane`; `ios.ts:233` — upload method select; `checkFastlaneInstalled` with no-fallback exit on not-installed |
| IOS-04 | 03-01-PLAN, 03-03-PLAN | CLI handles .p8 API key file bootstrap (base64 decode from env var) | SATISFIED | `api-key.ts:70–78` — `APP_STORE_CONNECT_PRIVATE_KEY` decoded with `Buffer.from(b64, 'base64')`, written with `mode: 0o600`, `isTemp: true` drives cleanup |
| IOS-05 | 03-03-PLAN | User can deploy to TestFlight only (ios command) | SATISFIED | `ios.ts:27–377` — `makeIosCommand()` implements full build-to-TestFlight flow; registered at `index.ts:24` |

No orphaned requirements — all five IOS-01 through IOS-05 are claimed in plan frontmatter and verified in code.

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/utils/ios-upload.ts` | 336 | Dead variable: `const durationMs = Date.now() - uploadStart` computed at ~0ms, never used in return values (success path uses `Date.now() - uploadStart` inline) | Info | No functional impact; return values compute duration correctly at point of return |
| `src/commands/ios.ts` | 366–373 | `cleanupTempKey` called in a plain `try/catch` after the upload loop, not in a `finally` block — an unhandled exception during upload would skip cleanup | Warning | Temp .p8 key written to disk may not be deleted if an unexpected exception is thrown mid-upload; does not affect normal success or error paths |

No blocker anti-patterns detected. No stub returns. No placeholder implementations.

---

### Human Verification Required

#### 1. Dry-Run End-to-End Flow

**Test:** From a project directory with a configured `projectConfig`, run `flutter-deploy ios --dry-run`
**Expected:** Terminal shows auth method select prompt, then `[DRY-RUN] xcrun altool --list-providers ...`, then `[DRY-RUN] flutter build ipa --release`, then upload method select, then `[DRY-RUN] xcrun altool --upload-package build/ios/ipa/App.ipa` (or fastlane variant) — no real processes executed
**Why human:** Interactive CLI prompts cannot be driven programmatically; requires a live terminal

#### 2. Base64 Key Bootstrap

**Test:** Set `APP_STORE_CONNECT_PRIVATE_KEY` to a base64-encoded .p8 key content and run `flutter-deploy ios`
**Expected:** Key is written to `{project}/.flutter-deploy/AuthKey_{keyId}.p8` with permissions 0600; upload proceeds; file is deleted after upload completes
**Why human:** Requires a real Apple API key; file permission check requires inspecting the filesystem after execution

#### 3. Silent Failure Detection (Exit 0 + tool-errors)

**Test:** Intercept xcrun altool to return exit 0 with JSON body `{"tool-errors": [{"message": "Invalid credentials"}]}`
**Expected:** CLI displays "Upload failed", shows the error message, offers retry/cancel prompt
**Why human:** Cannot mock xcrun at the system level without a test harness; verifying the runtime JSON parsing path requires execution

---

### Gaps Summary

No gaps. All five success criteria are fully implemented and wired:

- **IOS-01 (Build):** `runIosBuild` streams `flutter build ipa --release` via execa async iteration with a three-stage ora spinner. Build failures capture full output and save a timestamped log.
- **IOS-02 (Silent failure detection):** `uploadWithAltool` and `uploadWithAltoolAppPassword` parse `--output-format json` output, with `detectAltoolFailure` checking `tool-errors` regardless of exit code. The failure gate at `exitCode !== 0 || jsonError != null` covers both explicit and silent failures.
- **IOS-03 (Fastlane):** `uploadWithFastlane` uses `fastlane pilot upload --api_key --skip_waiting_for_build_processing true`. The ios command handler presents an upload method select prompt each run and gates on `checkFastlaneInstalled` with no fallback.
- **IOS-04 (.p8 bootstrap):** `resolveApiKey` checks `APP_STORE_CONNECT_PRIVATE_KEY` env var, base64-decodes it, writes to `{project}/.flutter-deploy/AuthKey_{keyId}.p8` with `mode: 0o600`, sets `isTemp: true` to drive post-upload cleanup.
- **IOS-05 (ios command accessible):** `makeIosCommand()` registered in `src/index.ts` with `program.addCommand`. TypeScript compiles without errors (`npx tsc --noEmit` passes).

The one warning-level finding (cleanup not in finally block) does not block the phase goal — it only affects an unlikely unhandled-exception path outside the normal success and user-facing error flows.

---

_Verified: 2026-02-24_
_Verifier: Claude (gsd-verifier)_
