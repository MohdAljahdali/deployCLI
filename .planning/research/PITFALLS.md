# Pitfalls Research

**Domain:** Node.js CLI tool — Flutter deployment automation (flutter build, xcrun altool, fastlane, adb, pubspec.yaml)
**Researched:** 2026-02-23
**Confidence:** HIGH for tool-specific pitfalls (verified via official docs, GitHub issues, fastlane repo). MEDIUM for operational/UX pitfalls (multiple credible sources, no official docs).

---

## Critical Pitfalls

### Pitfall 1: xcrun altool Silent Failures and Xcode 26 Breakage

**What goes wrong:**
`xcrun altool --upload-app` silently exits 0 even when the upload failed. As of Xcode 26, fastlane no longer detects altool failures — the CLI prints an error as a debug log but returns exit code 0. Additionally, altool incorrectly selects the wrong app when a developer account has multiple apps with similar bundle IDs (e.g., `com.example.app` and `com.example.app.beta`), causing a "bundle identifier cannot be changed" 409 error without any obvious reason.

**Why it happens:**
Apple changed the internal output format of altool in Xcode 26 (switching from altool to an internal `avtool` shim). fastlane's failure detection parses specific stdout patterns that changed. The bundle ID selection issue is caused by altool doing a fuzzy prefix match on bundle identifiers when `--apple-id` is not explicitly provided.

**How to avoid:**
- Always parse the JSON output of altool: pass `--output-format json` and check the `toolExitStatus` and `os-status` fields, not just the process exit code.
- Always pass `--apple-id <numeric_app_id>` explicitly in the upload command. Do not rely on bundle ID lookup alone.
- In the CLI, treat any non-zero `os-status` in the JSON output as a failure, even if the process exits 0.
- Check for the `--use-old-altool` workaround flag (`DELIVER_ALTOOL_ADDITIONAL_UPLOAD_PARAMETERS="--verbose --use-old-altool"`) when Xcode 26 is detected.
- Consider fastlane pilot as the primary iOS upload path and altool as fallback — fastlane has more maintained failure detection.

**Warning signs:**
- Upload command exits without error but build never appears in TestFlight
- No "Package Approved" or "Successfully uploaded" line in output
- Multiple apps in the same Apple developer account with overlapping bundle ID prefixes

**Phase to address:** iOS upload phase (xcrun altool integration). Build exit-code validation into the upload wrapper from day one; do not assume success from process exit 0.

---

### Pitfall 2: altool Is Deprecated for Notarization But NOT for iOS App Store Uploads — Confusion Causes Wrong Migration

**What goes wrong:**
Developers read "altool is deprecated" and assume they must replace it with `notarytool` for all workflows, including iOS app uploads to App Store Connect. This is wrong. `notarytool` handles macOS app notarization only — it cannot upload iOS `.ipa` files to App Store Connect. Migrating iOS upload to `notarytool` will fail immediately.

**Why it happens:**
Apple's deprecation notice (TN3147) is widely referenced but specifically concerns the notarization flow for macOS software. iOS distribution is a different flow (`--upload-app` to App Store Connect), which altool still supports. The same CLI tool name covering two very different workflows causes confusion.

**How to avoid:**
- Maintain a clear separation in code: iOS upload → `xcrun altool --upload-app`; macOS notarization → `xcrun notarytool`. These are distinct workflows.
- The correct iOS upload replacement if altool is ever fully removed is `xcrun altool --upload-package` (newer syntax) or Apple Transporter, not notarytool.
- Document in code comments that `notarytool` is macOS-notarization-only, not for iOS distribution.

**Warning signs:**
- Any documentation or blog post that says "replace altool with notarytool for App Store uploads" — it is wrong.
- `notarytool` rejecting `.ipa` files.

**Phase to address:** iOS upload phase. Clarify in the implementation which tool handles which workflow before writing any upload code.

---

### Pitfall 3: pubspec.yaml Version Parsed with Regex Instead of Proper YAML Library

**What goes wrong:**
A naive regex like `/^version:\s*(.+)$/m` applied to `pubspec.yaml` produces incorrect results in two real scenarios:
1. If there's a YAML comment containing a version-like string before the `version:` key, the regex matches the comment.
2. The build number separator is `+`, which regex handles differently than YAML. A version like `2.0.0+10` can be silently misread as `2.0.0` if the `+` is treated as regex quantifier when the regex is misconfigured.
3. YAML allows multi-document files (starting with `---`), flow style, and anchors — none of which regex handles.

**Why it happens:**
pubspec.yaml is small and "looks simple," so developers skip a proper YAML parser in favor of a quick regex. The format is usually consistent enough that it works until it doesn't.

**How to avoid:**
- Parse pubspec.yaml with a proper YAML library (`js-yaml` or `yaml` from npm).
- Extract `version` as a string: `doc.version` — the full string including `+` separator.
- Split on `+` to get `[versionName, buildNumber]`.
- Never use regex on YAML for structured values.
- Write pubspec.yaml back by only replacing the `version:` line value, preserving all other content and formatting exactly. YAML round-trips can reorder keys.

**Warning signs:**
- Version output that's missing the `+buildNumber` part
- Version bump writes that reformat or reorder pubspec.yaml keys (breaking Flutter pub get)
- pubspec.yaml with comments near the version line causing wrong version reads

**Phase to address:** Version management phase. Use `js-yaml` from the start; never prototype with regex.

---

### Pitfall 4: Google Play Requires a Manual First Upload Before fastlane supply Works

**What goes wrong:**
fastlane `supply` (upload_to_play_store) cannot create a new app in Google Play. If the app has never been manually uploaded via Google Play Console, `supply` fails with a "app not found" or permission error — even with correct service account credentials.

**Why it happens:**
The Google Play Developer API requires the app to already exist in the Play Console with at least one uploaded APK/AAB on any track. The API does not support app creation — only updates to existing apps.

**How to avoid:**
- Document this prerequisite prominently in the CLI's `--help` output and on first Android deploy attempt.
- On first run, detect that the app package name is new to the Play API (HTTP 404 from the API), and show a clear message: "First upload must be done manually via Google Play Console. After that, all subsequent uploads can use this tool."
- Do not treat this 404 as a credentials problem — surface it as a one-time prerequisite.

**Warning signs:**
- fastlane supply failing with "applicationNotFound" or HTTP 404 on first use for a package name
- User assuming credentials are wrong when they're actually correct

**Phase to address:** Android upload phase. Add prerequisite detection logic before the first supply invocation.

---

### Pitfall 5: flutter build ipa ExportOptions.plist Silent Failure with Push Notifications / Sign in with Apple Entitlements

**What goes wrong:**
`flutter build ipa` produces an `.xcarchive` successfully, but the export step (producing the `.ipa`) silently fails or produces a broken IPA when the app has Push Notifications or Sign in with Apple entitlements and uses manual code signing. Flutter's default generated `ExportOptions.plist` only includes `method` and `uploadBitcode` — it lacks `teamID` and `provisioningProfiles` mapping, which xcodebuild requires for manual signing with those entitlements.

**Why it happens:**
Flutter's IPA export path was designed primarily for automatic signing. Apps with Push Notifications require explicit provisioning profile mapping that Flutter does not auto-generate. The archive step succeeds, masking the problem, and the export failure may produce a partially-formed IPA that fails at upload time rather than at build time.

**How to avoid:**
- For apps with Push Notifications or Sign in with Apple: always use `flutter build ipa --export-options-plist=ExportOptions.plist` with a manually-created plist.
- Generate the `ExportOptions.plist` once from a successful Xcode GUI export (Xcode writes it to the export folder), then commit it to the project.
- Per-project config should store whether a custom `ExportOptions.plist` path is needed.
- Validate that the `.ipa` file is non-empty and parseable after build, before attempting upload.

**Warning signs:**
- App has Push Notifications capability in Xcode
- `flutter build ipa` exits 0 but upload fails with "Invalid Binary" or entitlement errors
- IPA file is unusually small (archive succeeded, export failed silently)

**Phase to address:** iOS build phase. Add IPA post-build validation (check file size > threshold, verify it contains a Payload directory) before proceeding to upload.

---

### Pitfall 6: flutter build ipa --export-method "app-store" Is Deprecated (Must Use "app-store-connect")

**What goes wrong:**
The `--export-method app-store` flag passed to `flutter build ipa` triggers a deprecation warning from the underlying xcodebuild: "Command line name 'app-store' is deprecated. Use 'app-store-connect' instead." This produces noisy output and, in stricter xcodebuild versions, may cause build failures.

**Why it happens:**
Apple renamed the export method in newer Xcode versions. Flutter tooling may not have fully migrated the default. CLIs that pass `--export-method` explicitly using the old string will see this warning regardless of Flutter version.

**How to avoid:**
- When constructing `flutter build ipa` command programmatically, use `--export-method app-store-connect` (not `app-store`).
- Do not pass `--export-method` at all if relying on Flutter's default — only add it when overriding.
- Parse `flutter build ipa` output for this deprecation warning and surface it as a warning to the user.

**Warning signs:**
- "Command line name 'app-store' is deprecated" in build output
- xcodebuild version is Xcode 15+

**Phase to address:** iOS build phase, when constructing the flutter build ipa command arguments.

---

### Pitfall 7: Android Build Number (versionCode) Must Be Strictly Increasing — Not Just Unique

**What goes wrong:**
Google Play rejects an upload if the `versionCode` (Flutter's build number) is less than or equal to any previously published build on the target track — including builds on other tracks. A developer who uploads build 50 to internal testing and then tries to upload build 48 to production will be rejected. A developer who bumps only the patch version but forgets to increment the build number will also be rejected.

**Why it happens:**
The build number in pubspec.yaml (`version: 1.2.3+50` → versionCode 50) must monotonically increase across all tracks. Developers forget that internal/alpha/beta track builds also consume versionCode space.

**How to avoid:**
- The "auto-fix build number" feature in the CLI must query the Google Play API for the highest versionCode across ALL tracks, not just the target track, before determining what build number to use.
- Surface a clear warning when the current pubspec.yaml build number is <= the highest published build number.
- Never let the user deploy with a versionCode that will be rejected — calculate and write the correct build number before building.

**Warning signs:**
- Google Play API 403 or "Version code already used" error on upload
- Developer has uploaded to internal track recently and is now deploying to production

**Phase to address:** Version management phase (build number validation) and Android upload phase (pre-upload versionCode check).

---

### Pitfall 8: .p8 API Key File Content Cannot Be Stored as a Plain Newline-Containing Environment Variable in CI/Shell

**What goes wrong:**
The App Store Connect API private key (`.p8` file) is a multi-line PEM string. Storing it directly in a shell environment variable causes problems: the newlines are stripped, escaped, or interpreted differently depending on the shell and CI system. The `xcrun altool --apiKey` flag expects a Key ID string (not the key content), and requires the `.p8` file to exist on disk at a specific path (`~/.appstoreconnect/private_keys/AuthKey_<keyID>.p8`). Passing the key content as an environment variable and writing it to that path at runtime is error-prone.

**Why it happens:**
Developers conflate `--apiKey` (the key ID string, e.g., `ABC123`) with the actual key file content. The `.p8` file must be on disk at the expected path. Multi-line env vars are not portable across shells.

**How to avoid:**
- The CLI must write the `.p8` file to `~/.appstoreconnect/private_keys/AuthKey_<KEY_ID>.p8` at startup if the `APP_STORE_KEY_CONTENT` env var is set (store as base64 in env, decode to file on disk).
- Alternatively, read the key file path from project config and validate it exists at startup before attempting any iOS upload.
- Never pass multi-line key content directly to a shell variable — always base64-encode it for env var storage, decode at runtime.
- `xcrun altool --apiKey KEY_ID --apiIssuer ISSUER_ID` requires the `.p8` file to be at the system path — this is not negotiable.

**Warning signs:**
- altool "Authentication credentials are missing or invalid" error despite correct Key ID and Issuer ID
- `.p8` file content stored as a raw environment variable with newlines
- Auth failures only in non-interactive (scripted) contexts

**Phase to address:** API key management phase and iOS upload phase. Design the auth file bootstrap sequence before implementing upload commands.

---

### Pitfall 9: Multiple Booted Simulators / Connected Devices Break Screenshot Capture

**What goes wrong:**
`xcrun simctl io booted screenshot` and `adb shell screencap` both fail or produce wrong results when multiple devices are available:
- `simctl`: if more than one simulator is "booted," `booted` selects one arbitrarily. The screenshot may come from the wrong device/resolution.
- `adb`: fails with "adb: more than one device/emulator" and exits with an error unless `-s <serial>` is specified.

**Why it happens:**
Both tools use a device-selector shorthand (`booted`, `-s emulator-5554`) that breaks when there are multiple candidates. Developers test with one device and don't discover this until a user runs screenshots with multiple simulators or a physical device connected.

**How to avoid:**
- For `simctl`: enumerate booted simulators with `xcrun simctl list devices booted --json`, filter to the target device (by name from project config), and use the UDID explicitly: `xcrun simctl io <UDID> screenshot`.
- For `adb`: run `adb devices` first, filter to emulators only (lines containing `emulator-`), pick the first one, and use `adb -s <serial> shell screencap`.
- Surface a clear error if zero matching devices are found ("No booted iOS Simulator matching '<name>' found").
- Add a `--device` flag to the screenshot command to allow manual selection.

**Warning signs:**
- Screenshot captures the home screen of a different simulator
- `adb: more than one device/emulator` error
- Screenshot file is correct size but shows wrong app

**Phase to address:** Screenshot capture phase.

---

### Pitfall 10: Changelog Deduplication Based on Tag Anchor Is Fragile When Tags Are Missing or Inconsistent

**What goes wrong:**
The "incremental changelog — no duplicates from previous releases" requirement depends on finding the correct git tag or commit anchor for the last release. If the tag is missing, was never created, uses an inconsistent naming scheme (e.g., `v1.0.0` vs `1.0.0` vs `release/1.0.0`), or was created on a different branch, the range `git log <last_tag>..HEAD` returns wrong results — either too many commits (duplicates) or too few (missing commits).

**Why it happens:**
Tag naming is not enforced by git. Projects evolve naming conventions. The CLI cannot know which tag scheme was used historically.

**How to avoid:**
- Store the last released commit SHA in the per-project config file after each successful deployment, not just the version string.
- Use the stored commit SHA as the changelog anchor: `git log <sha>..HEAD --format="%s"`.
- If no prior SHA exists, fall back to the tag with a configurable prefix pattern.
- Validate the anchor SHA exists in the repo's history before using it (`git cat-file -t <sha>` must return `commit`).
- After a successful deployment, always write the HEAD commit SHA back to project config.

**Warning signs:**
- Changelog shows commits from previous releases on second deployment
- `git log` range produces zero results despite new commits
- Tags exist but with inconsistent `v` prefix

**Phase to address:** Changelog generation phase. Use commit SHA anchoring from the start; tag-based anchoring is a secondary fallback.

---

## Technical Debt Patterns

Shortcuts that seem reasonable but create long-term problems.

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Regex parsing of pubspec.yaml | Avoids a YAML dependency | Breaks on comments, multi-doc YAML, anchors | Never — use `js-yaml` |
| Shell string interpolation for commands (not execa array args) | Simpler code for simple cases | Shell injection on paths with spaces/special chars; impossible to debug | Never — always use execa array args |
| Hardcoding `xcrun simctl io booted screenshot` | Works in dev with one simulator | Fails for users with multiple simulators | Never — always enumerate and select by UDID |
| Exit-code-only failure detection for altool | Simple to implement | Misses silent failures (Xcode 26 issue) | Never — also parse JSON output |
| Trusting the pubspec.yaml build number without querying Play/App Store | Simpler version management | User deploys stale build numbers, gets 403 from stores | Only acceptable if tool is single-project and developer is disciplined |
| Writing config with JSON.stringify directly | Zero boilerplate | Corrupts config if write is interrupted mid-file | Never for a write that replaces existing config — write to temp then rename |
| Storing .p8 key content raw in env var | Convenient | Newline corruption in CI/shell; breaks auth silently | Never — base64-encode or store as file path only |

---

## Integration Gotchas

Common mistakes when connecting to external services.

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| xcrun altool (iOS upload) | Assuming exit code 0 = success | Parse `--output-format json` and check `os-status` field; treat non-zero `os-status` as failure regardless of process exit code |
| xcrun altool (iOS upload) | Omitting `--apple-id` | Always pass the numeric App ID explicitly to avoid wrong-app selection when multiple apps share similar bundle ID prefixes |
| fastlane supply (Android) | Running supply before first manual Play Console upload | Detect HTTP 404 from Google Play API and surface as a one-time prerequisite error, not a credentials error |
| fastlane supply (Android) | Uploading to `internal` track only, then querying `internal` track for max versionCode | Query all tracks (internal/alpha/beta/production) for max versionCode before deploying |
| App Store Connect API | Storing .p8 content as raw multiline env var | Base64-encode the .p8 file content; decode and write to `~/.appstoreconnect/private_keys/AuthKey_<ID>.p8` at runtime |
| Google Play service account JSON | Committing `service-account.json` to git | Store path in config, add to `.gitignore`, document that the file must be provisioned externally |
| flutter build ipa | Using `--export-method app-store` | Use `--export-method app-store-connect` (Xcode 15+); omit flag entirely to use Flutter default |

---

## Performance Traps

Patterns that work at small scale but fail as usage grows.

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Buffering all flutter build / fastlane output before displaying | UI appears frozen during long builds; users Ctrl-C thinking it hung | Stream stdout/stderr from execa in real time using `stdout: 'inherit'` or piping to ora | Immediately — flutter build ipa takes 2-5 minutes; no feedback is unacceptable |
| Not setting a timeout on xcrun altool uploads | CLI hangs indefinitely if upload stalls (network timeout, Apple server issue) | Set a 10-minute timeout on upload commands; display elapsed time in spinner; kill and surface error on timeout | First time Apple's upload server is slow |
| Running `flutter build` synchronously blocking the TUI event loop | TUI becomes unresponsive during build | Use execa's async API; keep the spinner/TUI rendering separate from the build subprocess | Immediately — flutter build blocks for minutes |
| Re-running git log on every changelog preview | Slow on repos with deep history | Cache the commit list per session; git log is fast but not instant on 10k+ commit repos | Repos with years of history |

---

## Security Mistakes

Domain-specific security issues beyond general web security.

| Mistake | Risk | Prevention |
|---------|------|------------|
| Logging the full xcrun altool command with `--apiKey` and `--apiIssuer` in debug output | App Store Connect Key ID and Issuer ID exposed in terminal history / log files | Redact key-related arguments in any command logging; log `[REDACTED]` in place of sensitive values |
| Storing Google Play `service-account.json` path in config and including config in git | Service account credentials in version history | Add per-project config files to `.gitignore`; document that credential paths point to files outside the project directory |
| Writing API keys to the project config JSON file without encryption | Keys readable by any process on the machine with filesystem access | Prefer env vars for all API keys (APP_STORE_KEY_ID, PLAY_JSON_KEY); config file stores file path, never key content |
| Passing project path from user input directly into shell commands without validation | Path traversal if a maliciously crafted path is used | Validate all project paths with `path.resolve()` and confirm they are accessible directories before use; use execa array args, never shell string interpolation |
| chalk@5.6.1 in lockfile from September 8, 2025 window | Cryptostealer malware in build environment | Pin `chalk` to `^5.6.2`; audit lockfiles created between 2025-09-08T13:00Z and 2025-09-08T15:30Z |

---

## UX Pitfalls

Common user experience mistakes in this domain.

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Interactive prompts (`@inquirer/prompts`) launched when stdin is not a TTY (piped, redirected) | Prompt hangs or crashes silently; no error message | Check `process.stdin.isTTY` before showing any interactive prompt; if false, require all options via flags and exit with clear error if required flags missing |
| Showing spinner during flutter build but hiding all build output | User cannot see compiler errors if build fails; must re-run to diagnose | Stream build output to a log file; on build failure, print the last N lines of log output so the error is visible immediately |
| Writing a new build number to pubspec.yaml without showing the user what changed | User doesn't know what was changed; no audit trail | Always print "pubspec.yaml: version bumped from 1.2.3+45 to 1.2.3+46" before writing |
| Dry-run mode that executes some commands (git reads, YAML reads) | Dry-run is not truly dry; unexpected side effects | Dry-run must read everything (config, pubspec, git) but write nothing and execute no shell commands that have side effects; print every command that would have run |
| No confirmation prompt before deploying to production track | Accidental production deployment | Require explicit `--yes` flag or interactive confirm prompt for any `release` or production-track command |
| Bilingual CLI that falls back to English silently when Arabic translation key is missing | User sees mixed Arabic/English UI inconsistently | Use `typesafe-i18n` code generation so missing translation keys are compile-time errors, not runtime silent fallbacks |

---

## "Looks Done But Isn't" Checklist

Things that appear complete but are missing critical pieces.

- [ ] **iOS upload via xcrun altool:** Verify `--output-format json` is parsed for `os-status`, not just process exit code. Verify `--apple-id` is passed. Verify `.p8` file exists at the expected path before invoking.
- [ ] **Android upload via fastlane supply:** Verify the app exists in Play Console first (first-upload prerequisite). Verify service account JSON has correct permissions (Release Manager or higher). Verify versionCode is higher than all tracks, not just target.
- [ ] **pubspec.yaml version read/write:** Verify using `js-yaml` (or `yaml` npm package), not regex. Verify the write preserves all other YAML content unchanged. Verify round-trip does not reorder keys.
- [ ] **Screenshot capture:** Verify device is selected by UDID/serial, not by `booted`/default. Verify screenshot directory exists before writing. Verify the language folder routing matches the App Store submission language codes.
- [ ] **Changelog generation:** Verify the commit anchor SHA is stored after each deploy. Verify it exists in the current repo's history before using. Verify conventional commit parsing handles merge commits and non-conforming commit messages gracefully.
- [ ] **Prerequisite checks:** Verify `flutter`, `git`, `xcrun` (macOS only), `adb`, `fastlane` are all checked at startup. Verify non-macOS platforms show the correct warning for iOS commands instead of crashing.
- [ ] **Dry-run mode:** Verify no files are written and no shell commands with side effects are executed. Verify all would-be commands are printed with `[DRY-RUN]` prefix.
- [ ] **API key bootstrap:** Verify the `.p8` file path resolution works from both env var (file path) and config (stored path). Verify the file is not logged in any debug output.

---

## Recovery Strategies

When pitfalls occur despite prevention, how to recover.

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| altool silent upload failure | LOW | Check App Store Connect Builds tab; if build is missing, re-run upload command with `--verbose` flag to see actual error; confirm `.p8` file is at correct path and not expired |
| pubspec.yaml corrupted by bad write | MEDIUM | Restore from git (`git checkout pubspec.yaml`); identify the write bug; implement atomic write (temp file + rename) |
| Wrong build number deployed to Play Store | HIGH | Cannot un-publish a versionCode; must publish a new build with a higher versionCode; update the stored anchor in project config to skip the bad build |
| Changelog includes duplicate commits from previous release | LOW | Update the stored commit SHA anchor in project config to the correct post-deploy HEAD; regenerate changelog with corrected range |
| `.p8` key file missing on machine | MEDIUM | Re-download from App Store Connect (Keys tab); place at `~/.appstoreconnect/private_keys/AuthKey_<ID>.p8`; update config path |
| fastlane supply 404 on first deploy | LOW | Perform one manual upload via Google Play Console (any track); then supply will work for all subsequent deploys |
| Wrong simulator screenshot (multiple booted) | LOW | Identify correct simulator UDID (`xcrun simctl list devices booted --json`); update project config with UDID; re-run screenshots |

---

## Pitfall-to-Phase Mapping

How roadmap phases should address these pitfalls.

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| xcrun altool silent failures (Xcode 26) | iOS upload phase | Test upload with an intentionally invalid IPA; confirm CLI reports failure, not success |
| altool vs notarytool confusion | iOS upload phase | Code review: confirm `notarytool` is never called for iOS distribution |
| pubspec.yaml regex parsing | Version management phase | Unit test: parse pubspec with a comment before the version line; verify correct version is extracted |
| Google Play first-upload prerequisite | Android upload phase | Test against a new package name; confirm CLI shows prerequisite error, not credentials error |
| flutter build ipa ExportOptions.plist | iOS build phase | Test build for an app with Push Notifications; verify IPA > 1MB and contains `Payload/` directory |
| `--export-method app-store` deprecation | iOS build phase | Run `flutter build ipa` and verify no "deprecated" warning in output |
| Android versionCode must increase across all tracks | Version management + Android upload phase | Test: upload build N to internal; attempt build N-1 to production; confirm CLI rejects it |
| .p8 file newline corruption | API key management phase | Test env var → disk bootstrap with a base64-encoded key; verify altool authenticates correctly |
| Multiple simulators/devices for screenshots | Screenshot phase | Run with two simulators booted; verify CLI selects the configured one by UDID |
| Changelog deduplication with missing tag | Changelog phase | Delete the git tag for last release; verify CLI uses stored commit SHA fallback correctly |

---

## Sources

- [fastlane/fastlane Issue #29743: Upload to TestFlight silently fails due to Xcode 26 avtool changes](https://github.com/fastlane/fastlane/issues/29743) — HIGH confidence (official fastlane repo, active 2025 issue)
- [fastlane/fastlane Issue #29739: fastlane no longer detects altool failures since Xcode 26](https://github.com/fastlane/fastlane/issues/29739) — HIGH confidence
- [fastlane/fastlane Issue #29698: altool incorrectly selects apple_id with multiple apps on Xcode 26](https://github.com/fastlane/fastlane/issues/29698) — HIGH confidence
- [Apple TN3147: Migrating to the latest notarization tool](https://developer.apple.com/documentation/technotes/tn3147-migrating-to-the-latest-notarization-tool) — HIGH confidence (Apple official)
- [Flutter Issue #149369: flutter build ipa fails — "app-store" deprecated, use "app-store-connect"](https://github.com/flutter/flutter/issues/149369) — HIGH confidence (Flutter official repo)
- [Flutter Issue #177853: flutter build ipa fails for manual signing with Push Notifications / Sign in with Apple entitlements](https://github.com/flutter/flutter/issues/177853) — HIGH confidence (Flutter official repo)
- [Flutter docs: Build and release an iOS app](https://docs.flutter.dev/deployment/ios) — HIGH confidence (Flutter official documentation, verified 2026-02-23)
- [fastlane docs: upload_to_play_store / supply](https://docs.fastlane.tools/actions/upload_to_play_store/) — HIGH confidence (official fastlane documentation)
- [fastlane docs: Getting started with Android — first upload prerequisite](https://docs.fastlane.tools/getting-started/android/setup/) — HIGH confidence
- [Flutter Issue #23811: --build-name and --build-number not overriding pubspec.yaml for Android](https://github.com/flutter/flutter/issues/23811) — MEDIUM confidence
- [Dart docs: The pubspec file — version format](https://dart.dev/tools/pub/pubspec) — HIGH confidence (official Dart documentation)
- [xcrun simctl documentation — "booted" selects arbitrarily with multiple simulators](https://nshipster.com/simctl/) — MEDIUM confidence (community-verified behavior)
- [iOS Simulator screenshot invalid device error (screenshots package)](https://github.com/mmcc007/screenshots/issues/9) — MEDIUM confidence (community issue, corroborates simctl behavior)
- [Android ADB documentation — device selection with -s flag](https://developer.android.com/tools/adb) — HIGH confidence (official Android documentation)
- [fastlane App Store Connect API — multiline key env var pitfall (is_key_content_base64)](https://docs.fastlane.tools/app-store-connect-api/) — HIGH confidence (official fastlane documentation)
- WebSearch: chalk@5.6.1 supply chain incident September 2025 — MEDIUM confidence (multiple security vendor reports: Semgrep, Wiz, Sonatype)

---
*Pitfalls research for: flutter-deploy CLI (flutter build, xcrun altool, fastlane, adb, pubspec.yaml)*
*Researched: 2026-02-23*
