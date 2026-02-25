# Pitfalls Research

**Domain:** Node.js CLI tool — Flutter deployment automation (flutter build, xcrun altool, fastlane, adb, pubspec.yaml)
**Researched:** 2026-02-23 (v1.0 baseline); 2026-02-25 (v1.1 addendum)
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

## v1.1 Addendum: Feature-Specific Pitfalls

The following pitfalls apply specifically to v1.1 features being added to the existing codebase.

---

### Pitfall 11: `fd` Binary Name Conflicts with the Popular fd-find Tool on macOS

**What goes wrong:**
`fd` is one of the most popular Unix command-line tools — a fast alternative to `find` installed by millions of macOS users via `brew install fd`. On macOS, Homebrew installs `fd` to `/opt/homebrew/bin/fd` (Apple Silicon) or `/usr/local/bin/fd` (Intel). If `flutter-deploy` adds `"fd": "dist/index.js"` to its `package.json` bin field, `npm install -g` (or `npm link`) creates a symlink in the npm global bin directory (e.g., `~/.npm-packages/bin/fd` or `/usr/local/bin/fd`).

The resolution depends entirely on PATH order:
- If npm's global bin appears before Homebrew in PATH (common with nvm), the flutter-deploy `fd` wins and the fd-find tool breaks.
- If Homebrew appears first (macOS default on Apple Silicon), the flutter-deploy `fd` is shadowed and the alias never works.
- macOS `path_helper` (/etc/zprofile) can reorder PATH entries unexpectedly, making the outcome non-deterministic across shell configurations.

Neither outcome is acceptable: either the developer's fd-find tool breaks silently, or the alias they just added never works.

**Why it happens:**
The tool is personal (not publicly distributed), but it runs on the developer's machine where `fd` almost certainly already exists. The npm bin symlink mechanism has no conflict detection — it either overwrites the existing binary or silently loses to it depending on PATH order. There is no npm warning for this collision.

**How to avoid:**
- Use `fdd` or `fdeploy` as the short alias instead of `fd`. Both are unambiguous and free from system tool conflicts.
- Before adding any short alias to `package.json` bin, run `which <alias>` to check for conflicts on the development machine.
- `fdd` is the recommended choice: short (3 chars), no known conflicts, clearly references "flutter deploy."
- The existing `flutter-deploy` bin entry should remain as the canonical command; the short alias is additive.

**Warning signs:**
- `which fd` returns Homebrew's fd-find after adding the npm bin alias
- fd-find tool stops working for file searches after `npm install -g`
- Short alias works in one shell profile but not another (PATH ordering inconsistency)

**Phase to address:** Command alias phase (v1.1 Phase 1). Decision must be made before writing any code — changing a bin name after installation requires the developer to manually clean up old symlinks.

---

### Pitfall 12: Version Sync Fetches Google Play API Before Knowing If App Has Ever Been Deployed

**What goes wrong:**
The version sync feature calls `checkVersionCodeAcrossTracks()` to fetch the current published build number from Google Play. This function calls `edits.insert` followed by `edits.tracks.list`. If the app has never been manually uploaded to Google Play Console (the first-upload prerequisite), the API returns a 404 ("applicationNotFound"). The version sync code must distinguish this from a network error (where the API is unreachable) versus a first-deploy situation (where the API is working but the app does not exist yet).

The current `checkVersionCodeAcrossTracks` implementation in `play-key.ts` re-throws on any error including 404 — the caller in `deploy-android.ts` catches it as a blocking failure. For version sync, a 404 should mean "treat as build number 0, both platforms never deployed" rather than "block the operation."

**Why it happens:**
Version sync is a new feature that combines reads from two APIs (App Store Connect and Google Play) into a single display. Each platform can independently be "never deployed," creating a matrix of four states: both deployed, iOS only, Android only, neither. The existing error-handling code was written assuming at least one prior deploy (non-zero lastPublishedBuildNumber). Extending it to cover "never deployed" requires explicitly handling the 404 case at the sync layer.

**How to avoid:**
- In the version sync fetch logic, catch 404 from the Google Play API separately from network errors. A 404 on `edits.insert` means `lastPublishedAndroidBuildNumber = 0` (never deployed), not a blocking error.
- Similarly for iOS: if App Store Connect API returns "not found" for the bundle ID, treat `lastPublishedIosBuildNumber = 0`.
- The sync display should clearly differentiate: "Never deployed" vs "API unavailable" vs a real build number.
- Network errors (no internet, API down, auth failure) should still block the operation with a clear message.
- The existing `validatePlayCredentials` already distinguishes 404 (`isFirstUpload: true`) from auth failures — version sync should reuse this pattern.

**Warning signs:**
- Version sync crashes or shows an error on the developer's first use of a new project
- "API unavailable" message shown when the app is simply not yet published
- Build number shown as `undefined` or `NaN` when it should show "Not yet deployed"

**Phase to address:** Version sync phase (v1.1 Phase 2). Design the "never deployed" state representation before implementing the sync display.

---

### Pitfall 13: Google Play API Down Blocks Version Sync Entirely — No Graceful Degradation

**What goes wrong:**
Version sync calls the Google Play API on every invocation to get the current published build number. If the API is temporarily unavailable (network timeout, Google outage, rate limit hit), the entire version sync command fails with an unhandled error rather than degrading gracefully. The Google Play Developer API has per-minute rate limits (3,000 queries/minute per bucket) and a 200,000 daily query limit — unlikely to be hit by a personal tool, but network timeouts and transient 5xx errors from Google's servers are real.

Additionally, `edits.insert` creates a draft edit on Google's servers. If the subsequent `edits.delete` cleanup call fails (network drops after insert succeeds), a phantom draft edit accumulates in the Play Console. These do not cause visible harm but are messy.

**Why it happens:**
The existing `checkVersionCodeAcrossTracks` function does not have a timeout. The googleapis client uses the default Node.js HTTP timeout (which effectively has no timeout for idle connections). A stalled connection can cause the CLI to hang for minutes with no feedback.

**How to avoid:**
- Add an explicit timeout (e.g., 15 seconds) to the `edits.insert` and `edits.tracks.list` calls using the googleapis `timeout` option.
- In version sync, treat API timeout/5xx as "API unavailable — showing cached values" rather than a blocking failure. Cache the last known build numbers in the project config and display them with a staleness indicator.
- Display a spinner during the API fetch. If it takes more than 5 seconds, show a "fetching..." message. If it times out, show the cached value with a warning.
- The `edits.delete` cleanup is already in a `finally` block with a silent catch — this is correct and should be kept.

**Warning signs:**
- CLI hangs for more than 10 seconds during version sync with no feedback
- "Cannot read properties of undefined" after a network timeout drops a partially-received API response
- Play Console accumulates many draft edits (indicates cleanup failures)

**Phase to address:** Version sync phase (v1.1 Phase 2). Add timeout and graceful degradation before the feature is considered production-ready.

---

### Pitfall 14: iOS Version Sync Requires App Store Connect API, Not Just the Stored Config Value

**What goes wrong:**
For iOS version sync, it is tempting to read `lastPublishedIosBuildNumber` from the project config (already stored there by the deploy flow) rather than making a live API call to App Store Connect. This produces stale data if the build was deployed from a different machine, Xcode, or directly via Transporter — the config value only reflects deployments made via this CLI. A proper version sync must fetch the live value from App Store Connect.

App Store Connect does not have a publicly documented REST endpoint for "get current build number" in the same straightforward way the Play API does. The App Store Connect API v3 does have a `builds` endpoint, but querying it requires the JWT auth flow and returns pagination across all builds — it is non-trivial to find the "highest accepted build number."

**Why it happens:**
The Google Play API makes it easy: `edits.tracks.list` returns the current published versionCode directly. App Store Connect's equivalent requires either: (a) calling the `builds` endpoint and finding the max processedDate build, or (b) using `appStoreVersions` to find the current live version. Neither is as clean. Developers default to the stored value to avoid this complexity.

**How to avoid:**
- Accept the limitation explicitly: iOS version sync shows the stored `lastPublishedIosBuildNumber` from the project config, labeled as "Last deployed via this CLI" rather than "Current live build."
- Document this limitation clearly in the UI: "iOS: 47 (last CLI deploy) — Android: 52 (live)."
- Alternatively, use the App Store Connect API `GET /v1/builds?filter[app]={id}&sort=-uploadedDate&limit=1` to fetch the most recent accepted build number. This requires the existing `appStoreKeyId` and `appStoreIssuerId` credentials, which are already stored in project config.
- Do not silently show a stale iOS build number as if it were live — this misleads the user into thinking they are in sync when they may not be.

**Warning signs:**
- Version sync shows iOS build number 0 for a project that has been deployed multiple times (never written to config)
- iOS build number in sync display differs from what's visible in App Store Connect
- User deploys iOS from Xcode once, then the sync display shows a stale CLI-deploy value

**Phase to address:** Version sync phase (v1.1 Phase 2). Decide the iOS data source strategy before implementation — the "stored value with label" approach is acceptable for v1.1 if documented.

---

### Pitfall 15: Terminal Width Detection Fails in Non-TTY Contexts, Returns `undefined`

**What goes wrong:**
The professional terminal UI feature will use terminal width to lay out tables, columns, and boxen panels. `process.stdout.columns` is `undefined` when stdout is not a TTY — this happens when output is piped (`flutter-deploy | less`), redirected (`flutter-deploy > output.txt`), or run inside some terminal emulators (e.g., VS Code integrated terminal in certain configurations). Using `undefined` as a column width causes `NaN` arithmetic downstream, producing broken table layouts or runtime crashes.

**Why it happens:**
`process.stdout.columns` is only populated for interactive TTY sessions. The Node.js docs explicitly note it is undefined for non-TTY streams. Developers test in their terminal where it always works, then discover the crash only when the output is piped.

**How to avoid:**
- Always provide a fallback: `const width = process.stdout.columns ?? 80`. The 80-column default is the Unix standard and a safe minimum.
- Register for `process.stdout.on('resize', ...)` if you need to respond to terminal resize events during long-running operations.
- For this personal tool (macOS-only, interactive), `process.stdout.columns ?? 80` is sufficient. No need for the `terminal-size` or `term-size` npm packages.
- Never hard-code column widths as absolute pixel values. Always compute as a fraction of the detected width: `Math.floor(width * 0.4)` for a 40% column.
- Cap minimum column widths: if the terminal is very narrow (< 60 columns), collapse multi-column layouts to single-column.

**Warning signs:**
- `NaN` appearing in table borders or column separators
- Table rows overflowing their boundaries in narrow terminals
- Layout crashes when stdout is piped to `less` or `grep`

**Phase to address:** Terminal UI phase (v1.1 Phase 3). Establish the width detection utility function first, used everywhere in layout code.

---

### Pitfall 16: Arabic RTL Text in Fixed-Width Terminal Tables Causes Column Misalignment

**What goes wrong:**
When the UI language is Arabic and Arabic text appears in a fixed-width terminal table (e.g., a version sync status table with columns for Platform / Version / Status), the column borders misalign. This happens for two distinct reasons:

1. **String length vs. visual width mismatch:** Arabic characters are Unicode with `string.length` reflecting codepoint count, not visual width. Arabic characters are typically rendered as narrow (1 column each) by `string-width`, but terminal emulators on macOS (iTerm2, Terminal.app) may render Arabic with different spacing for harakat (diacritics) or ligatures. `string-width` returns the computed column count, but the actual rendered width may differ by 1-2 cells due to terminal-specific glyph shaping.

2. **Bidirectional text reordering:** Arabic text in an LTR terminal context is subject to Unicode Bidirectional Algorithm (UBA) processing. Most macOS terminals (Terminal.app) display Arabic in logical order (left-to-right in the byte stream, rendered right-to-left visually), but the cursor position reported to Node.js follows byte order, not visual order. This means padding calculated for right-alignment is applied to the logical string, not the visual string — resulting in misaligned columns.

iTerm2 added experimental RTL support in version 3.6.0, but it remains experimental as of 2026 and has known issues with mixed LTR/RTL content on the same line (exactly the case in a bilingual table).

**Why it happens:**
The existing `typesafe-i18n` bilingual setup produces Arabic strings that are logically correct but visually rendered differently depending on the terminal emulator. Fixed-width table rendering assumes each character occupies exactly the width reported by `string-width`, which is only true for pure LTR content.

**How to avoid:**
- Use `string-width` (npm, by sindresorhus — already consistent with chalk/boxen ecosystem) for all width calculations. Do not use `string.length`.
- For Arabic UI mode, avoid fixed-width table layouts with right-aligned Arabic text in the same row as left-aligned English text. Instead, use separate lines or a simpler two-column key/value display where Arabic values are on their own line.
- Test Arabic column alignment in both Terminal.app and iTerm2 explicitly — don't assume the output of one predicts the other.
- Accept that pixel-perfect RTL alignment in a terminal table is not achievable across all macOS terminals without a dedicated RTL rendering library. The simpler layout (avoid mixed LTR/RTL on the same table row) is the practical solution.
- For the version sync status display, prefer a vertical layout (each platform on its own line with its data) over a horizontal multi-column table when Arabic mode is active.

**Warning signs:**
- Column borders do not line up in Arabic mode
- Table appears correct in Terminal.app but misaligned in iTerm2 (or vice versa)
- Arabic text appears to extend past the column boundary due to ligature width

**Phase to address:** Terminal UI phase (v1.1 Phase 3). Design the Arabic layout variant as a separate render path from day one — retrofitting RTL awareness into a LTR table is harder than designing for both.

---

### Pitfall 17: Adding New Config Fields Breaks `loadProjectConfig` for Existing Config Files That Lack Them

**What goes wrong:**
`loadProjectConfig` in `config.ts` calls `fs.readJson()` and returns the result typed as `ProjectConfig`. If v1.1 adds new required (non-optional) fields to `ProjectConfig` — for example, `lastSyncedAt: string` or `versionSyncEnabled: boolean` — existing config files on disk will not have these fields. TypeScript types the return value as `ProjectConfig`, but at runtime the field is `undefined`. Any code that accesses the field without a null check will produce unexpected behavior (string operations on `undefined`, boolean logic inverting when the field is absent).

The current `ProjectConfig` type already models many fields as optional (`?:`), which is the correct pattern. The risk is that a developer adds a new required field to the interface during v1.1 work, forgetting that existing configs on disk do not have it.

**Why it happens:**
`fs.readJson()` returns an `any`-typed value that TypeScript widens to the declared type without runtime validation. There is no Zod or JSON schema validation in `loadProjectConfig` — TypeScript's type safety ends at the boundary of the JSON parse. Adding a non-optional field to the interface compiles cleanly but breaks at runtime for existing configs.

**How to avoid:**
- All new fields added to `ProjectConfig` in v1.1 must be declared as optional (`fieldName?: Type`) with explicit defaults applied after load: `config.newField ?? defaultValue`.
- When adding a field that is logically required for new features, require it via the specific feature's validation (before the feature runs), not at the config load level.
- Consider adding a lightweight migration shim: on load, if new optional fields are absent, write their defaults back to the config file. This avoids the "stale config" problem for all subsequent loads.
- Code review checklist for v1.1: every new `ProjectConfig` field must be `?:` optional.

**Warning signs:**
- `undefined` appearing where a version number or boolean is expected after adding a new config field
- Feature works on first run (new config created with the field) but fails on existing configs (field absent)
- TypeScript compiles cleanly but runtime crashes with "Cannot read properties of undefined"

**Phase to address:** Config backward compatibility applies to all v1.1 phases. Establish the pattern (optional fields + defaults at point of use) at the start of v1.1 work and enforce it in code review.

---

### Pitfall 18: Env Var Unification Silently Breaks Existing Exports in Developer's Shell Profile

**What goes wrong:**
If v1.1 tech debt cleanup renames or consolidates environment variable names (e.g., renaming `GOOGLE_PLAY_KEY_PATH` to `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY`, or unifying multiple iOS env vars), the developer's existing `~/.zshrc` or `~/.zprofile` may still export the old variable names. The CLI will silently fall back to config-file values (ignoring the env var) or fail to find credentials, with no indication that the env var name changed.

The current `loadProjectConfig` in `config.ts` reads env vars and overlays them onto the stored config. If the env var name changes, the overlay no longer applies and the stored config value is used instead. If the stored config value is also absent (credentials stored only in env vars), the CLI will prompt for credentials that the developer thought they already configured.

**Why it happens:**
Env var names are "public API" — changing them breaks existing users' shell configurations. For a personal tool, the "user" is just the developer, but the impact is still real: they may have the variable set in a dotfile that isn't immediately obvious, leading to a confusing debugging session.

**How to avoid:**
- When renaming an env var, support both the old and new name for at least one release, with a deprecation warning when the old name is detected: "GOOGLE_PLAY_KEY_PATH is deprecated, rename to GOOGLE_PLAY_SERVICE_ACCOUNT_KEY."
- Read old name → log warning → use its value. Only remove the old name support in a subsequent milestone.
- Document all env var changes in a CHANGELOG entry, not just in code comments.
- Add a diagnostic command (`flutter-deploy doctor` or `flutter-deploy config show`) that dumps which env vars are currently set and which are being used — makes debugging much easier.

**Warning signs:**
- CLI prompts for credentials that the developer is certain they configured
- Different behavior depending on whether the developer sources their shell profile
- Credentials work in one terminal tab but not another (one has old env vars sourced, one doesn't)

**Phase to address:** Tech debt / env var unification phase (v1.1 Phase 4). Map all env var renames before implementing — the "support both names" pattern must be in place from the first commit of the unification work.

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
| Reading `lastPublishedIosBuildNumber` from config for iOS sync instead of live API | Avoids App Store Connect API complexity | Shows stale data if iOS deployed from other sources | Acceptable for v1.1 if labeled clearly as "last CLI deploy" not "current live" |
| Using `fd` as the npm bin alias without checking for conflict | Short and memorable | Shadows the fd-find tool, breaks developer's file search | Never — pick `fdd` or `fdeploy` |
| Adding required (non-optional) fields to `ProjectConfig` | Enforces completeness via TypeScript | Breaks existing config files at runtime despite compile-time success | Never — all new config fields must be `?:` optional |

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
| Google Play API (version sync) | No timeout on `edits.insert` / `edits.tracks.list` | Set 15-second timeout; show spinner; degrade to cached config value with staleness label on timeout |
| Google Play API (version sync) | Treating 404 as a network error | 404 on `edits.insert` = app never deployed (treat as build 0); network error = API unavailable (block with message) |

---

## Performance Traps

Patterns that work at small scale but fail as usage grows.

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Buffering all flutter build / fastlane output before displaying | UI appears frozen during long builds; users Ctrl-C thinking it hung | Stream stdout/stderr from execa in real time using `stdout: 'inherit'` or piping to ora | Immediately — flutter build ipa takes 2-5 minutes; no feedback is unacceptable |
| Not setting a timeout on xcrun altool uploads | CLI hangs indefinitely if upload stalls (network timeout, Apple server issue) | Set a 10-minute timeout on upload commands; display elapsed time in spinner; kill and surface error on timeout | First time Apple's upload server is slow |
| Running `flutter build` synchronously blocking the TUI event loop | TUI becomes unresponsive during build | Use execa's async API; keep the spinner/TUI rendering separate from the build subprocess | Immediately — flutter build blocks for minutes |
| Re-running git log on every changelog preview | Slow on repos with deep history | Cache the commit list per session; git log is fast but not instant on 10k+ commit repos | Repos with years of history |
| Making live Google Play API calls for every version sync invocation | Adds 2-3 second latency to every invocation | Cache API response in config with timestamp; only re-fetch if cache is stale (> 5 minutes) | Not a scale issue — a UX issue from day one |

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
| Version sync showing "0" for a platform that has never been deployed | User thinks the sync is broken | Show "Not yet deployed" (or Arabic equivalent) explicitly; never display 0 as a build number |
| Terminal UI tables that hard-code 80 columns | Overflows on narrow terminals; wastes space on wide terminals | Always compute layout from `process.stdout.columns ?? 80`; test at 60, 80, 120, and 200 column widths |
| Arabic RTL text in the same table row as LTR numbers | Column borders misalign; data looks corrupted | Use vertical (key/value per line) layout for Arabic mode instead of horizontal multi-column tables |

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
- [ ] **`fd`/`fdd` alias:** Verify `which fdd` (or whichever alias is chosen) does not conflict with any existing system binary before finalizing the bin name in package.json.
- [ ] **Version sync — never deployed state:** Verify that a project with no prior deploys shows "Not yet deployed" on both platforms, not a crash or a 0.
- [ ] **Version sync — API timeout:** Verify the CLI shows a degraded-mode warning (not a crash) when the Google Play API takes longer than 15 seconds.
- [ ] **Config backward compatibility:** Verify that an existing config file without any v1.1 fields loads correctly with defaults applied, not TypeScript runtime errors.
- [ ] **Terminal UI — narrow terminal:** Verify layout at 60 columns does not overflow or crash. Verify Arabic mode uses vertical layout fallback.
- [ ] **Env var rename:** Verify old env var names still work with a deprecation warning after any unification work.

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
| `fd` alias shadows fd-find tool | LOW | Remove the conflicting npm bin symlink (`rm $(npm bin -g)/fd`); rename the bin entry in package.json to `fdd`; re-link |
| Existing config file missing new v1.1 fields | LOW | Feature-level validation shows a clear message; developer adds the field via config command or by editing the JSON directly |
| Version sync crashes on first use (never deployed) | LOW | Fix: catch 404 from Play API; treat as build number 0; re-deploy the sync fix |
| Arabic table misalignment visible in production | LOW | Switch Arabic mode to vertical layout fallback; no data loss; cosmetic fix only |
| Old env var name no longer recognized after unification | LOW | Developer updates their shell profile with the new env var name; or re-run credential prompts to re-save to config |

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
| `fd` alias conflict with fd-find | v1.1 Phase 1 (alias) | `which fdd` returns the CLI binary; `which fd` still returns fd-find (Homebrew) |
| Version sync — never deployed state | v1.1 Phase 2 (version sync) | New project (no prior deploys) shows "Not yet deployed" on both platforms |
| Google Play API timeout in version sync | v1.1 Phase 2 (version sync) | Simulate timeout; verify graceful degradation to cached values with staleness label |
| iOS version sync data staleness | v1.1 Phase 2 (version sync) | Document "last CLI deploy" label in UI; verify label is visible |
| Terminal width `undefined` in non-TTY | v1.1 Phase 3 (terminal UI) | Run `flutter-deploy | cat`; verify no crash and layout falls back to 80 columns |
| Arabic RTL misalignment in tables | v1.1 Phase 3 (terminal UI) | Run in Arabic mode; verify version sync display uses vertical layout, not horizontal table |
| Config backward compatibility (new fields) | All v1.1 phases | Load a v1.0 config file after v1.1 install; verify no crash and new features use default values |
| Env var rename breaks existing shell profiles | v1.1 Phase 4 (tech debt) | Set old env var name; verify CLI detects it, shows deprecation warning, and uses the value |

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
- [sharkdp/fd GitHub — fd is a popular Unix find alternative; naming conflicts documented](https://github.com/sharkdp/fd) — HIGH confidence (official repo)
- [fd-find npm package — fd distributed as npm package, confirming npm namespace conflict risk](https://www.npmjs.com/package/fd-find) — HIGH confidence (npm registry)
- [npm/feedback Discussion #724: package.json bin conflicts](https://github.com/npm/feedback/discussions/724) — MEDIUM confidence (npm community)
- [Node.js TTY docs — process.stdout.columns is undefined in non-TTY contexts](https://nodejs.org/api/tty.html) — HIGH confidence (Node.js official docs)
- [sindresorhus/string-width — Unicode string display width for terminals](https://github.com/sindresorhus/string-width) — HIGH confidence (npm package, widely used by chalk/boxen)
- [microsoft/terminal Issue #538: RTL support is non-trivial; iTerm2 experimental RTL in 3.6.0](https://github.com/microsoft/terminal/issues/538) — MEDIUM confidence (community discussion, cross-verified with iTerm2 docs)
- [Google Play Developer API quotas — 3,000 QPM per bucket, 200,000 daily](https://developers.google.com/android-publisher/quotas) — HIGH confidence (Google official docs)
- [JSON Schema evolution — adding optional fields is backward compatible; required fields break old readers](https://www.creekservice.org/articles/2024/01/08/json-schema-evolution-part-1.html) — HIGH confidence (well-reasoned technical article, consistent with standard practice)

---
*Pitfalls research for: flutter-deploy CLI (flutter build, xcrun altool, fastlane, adb, pubspec.yaml)*
*v1.0 researched: 2026-02-23 | v1.1 addendum researched: 2026-02-25*
