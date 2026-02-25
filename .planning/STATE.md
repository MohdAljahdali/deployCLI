# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-24)

**Core value:** One command deploys a Flutter app to both stores with correct versioning, smart warnings, and a clear record of what changed
**Current focus:** Phase 7 - Screenshots (COMPLETE)

## Current Position

Phase: 7 of 7 (Screenshots) — COMPLETE
Plan: 4 of 4 in current phase (4 complete)
Status: Phase 7 Plan 4 complete — Interactive screenshots command, CLI/TUI integration, terminal-image thumbnail preview
Last activity: 2026-02-25 — Phase 7 Plan 4 complete (screenshots.ts: runScreenshotsFlow, makeScreenshotsCommand; index.ts + menu.ts wired)

Progress: [██████████] 100%

## Performance Metrics

**Velocity:**
- Total plans completed: 7
- Average duration: 3.9 min
- Total execution time: 0.45 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 3/3 | 13 min | 4 min |
| 02-version-management | 2/2 | 13 min | 6.5 min |
| 03-ios-build-and-upload | 3/3 | 8 min | 2.7 min |
| 04-android-build-and-upload | 3/3 | 11 min | 3.7 min |
| 05-tui-and-deployment-flows | 3/4 | 14 min | 4.7 min |
| 06-changelog | 2/2 | 9 min | 4.5 min |
| 07-screenshots | 4/4 | 21 min | 5.3 min |

**Recent Trend:**
- Last 5 plans: 07-01 (5m), 07-02 (2m), 07-03 (2m), 07-04 (12m)
- Trend: stable

**Total plans completed: 18**
**Average duration: 4.0 min**
**Total execution time: ~1.2 hours**

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Pre-Phase 1]: Use typesafe-i18n for bilingual Arabic/English — must be threaded in from day one, cannot be retrofitted
- [Pre-Phase 1]: Use tsup as bundler to resolve ESM-only dependencies (chalk, ora, boxen) into CJS output
- [Pre-Phase 1]: Pin chalk to ^5.6.2 — chalk@5.6.1 was a confirmed malicious supply-chain package (Sep 2025)
- [Pre-Phase 1]: Use js-yaml for pubspec.yaml parsing, never regex — YAML parser is required to handle edge cases correctly
- [Pre-Phase 1]: Store last-deployed commit SHA in per-project config as changelog anchor, not git tags (tags may be missing or inconsistently named)
- [01-01]: shebang injected via tsup banner.js only — NOT in src/index.ts (doubled shebang breaks Node.js ESM loader)
- [01-01]: typesafe-i18n outputPath must be direct path (./src/i18n/) not {namespace} template which creates literal folder
- [01-01]: Arabic Translation type uses plain {param} syntax; only BaseTranslation (English) uses {param:string} type annotations
- [01-01]: getL() function export pattern used (never export _L directly) — live binding pitfall avoided
- [01-02]: xcode-select -p used for Xcode CLI detection (not xcrun --version which is unreliable across Xcode versions)
- [01-02]: Atomic write via temp file + rename in both saveGlobalConfig and saveProjectConfig — prevents partial-write corruption
- [01-02]: promptAddProject re-prompts in loop until pubspec.yaml found — no partial project registration allowed
- [01-03]: isDefault:true menu command used for default action (not deprecated '*' glob syntax per Commander research)
- [01-03]: actionCommandName === 'add' bypass in selectOrResolveProject — only way for new users to add first project when zero projects registered
- [01-03]: Header shown before prereq checks (Step 4 before Step 5) — user sees context even when checks fail
- [02-01]: Build number NEVER resets on version bumps — max(currentBuild, lastPublished)+1 applies to ALL bump types
- [02-01]: writePubspecVersion uses regex line replacement not yaml.dump — yaml.dump corrupts Flutter YAML (strips single quotes from publish_to: 'none')
- [02-01]: String() coercion before split('+') in readPubspecVersion — js-yaml parses version:1.0 as JS number
- [02-01]: analyzeCommits falls back to full history when sinceSha is stale (graceful degradation)
- [02-01]: @types/semver installed as devDependency — semver@7 has no built-in TypeScript declarations
- [Phase 02-02]: effectiveLastPublished passes raw maxPublished to computeBumpResult — not protectedBuild — to prevent double +1 counting
- [Phase 02-02]: Custom bump type does not update lastBumpPreference — keeps previous preference
- [Phase 02-02]: formatDeployDate local helper produces 'X days ago (Feb 22)' format — richer than formatTimeAgo from prompts.ts
- [03-01]: appleIdEmail added as separate field from appleId — appleId is numeric App Store Connect app ID, appleIdEmail is email for App-Specific Password auth
- [03-01]: APPLE_ID_EMAIL env var drives appleIdEmail resolution (not APPLE_ID to avoid ambiguity with numeric appleId)
- [03-01]: xcrun altool JSON output parsed defensively — non-JSON stdout treated as success (some Xcode versions omit JSON on clean runs)
- [03-01]: Base64 .p8 key decoded to projectPath/.flutter-deploy/ (not global homedir) to keep temp keys project-scoped with mode 0o600
- [03-02]: formatElapsed duplicated in ios-upload.ts (not imported from ios-build.ts) to avoid circular dependencies between utility modules
- [03-02]: ExecaError.stdout/stderr cast via 'as unknown' — execa generic types resolve to 'never' under strict TypeScript without explicit options; safe with typeof string guard
- [03-02]: saveFailureLog exported from ios-upload.ts; ios-build.ts has own private copy — keeps modules independently usable
- [Phase 03-ios-build-and-upload]: i18n-types.ts auto-generated file committed with ios.ts — was regenerated from Plan 01 ios namespace but not yet committed
- [Phase 03-ios-build-and-upload]: Fastlane upload requires API key auth only — app-password + Fastlane combination exits with error, altool supports both auth methods
- [Phase 03-ios-build-and-upload]: Dry-run mock BuildResult uses placeholder path and dash strings for size/time to allow upload dry-run display without real build
- [04-01]: GOOGLE_PLAY_SERVICE_ACCOUNT_KEY env var: value starting with / or . treated as file path, otherwise treated as base64-encoded JSON decoded to projectPath/.flutter-deploy/play-service-account.json with mode 0o600
- [04-01]: Credential validation performs edits.insert+delete round-trip — applicationNotFound 404 signals isFirstUpload=true (credentials valid, app not yet on Play)
- [04-01]: versionCode check is blocking — if Play API is unreachable, upload must fail (no upload without versionCode verification)
- [04-01]: versionCodes from googleapis edits.tracks.list are string[] in int64 format — always parseInt(vcStr, 10) before comparison
- [04-02]: googleapis installed as new dependency for Google Play Developer API (edits workflow for upload and versionCode validation)
- [04-02]: formatElapsed and formatFileSize duplicated in android-build.ts (not imported from ios-build.ts) to avoid circular dependencies — same pattern as ios modules
- [04-02]: createReadStream from Node.js built-in fs (not fs-extra) for googleapis media.body — requires a Readable stream
- [04-02]: AAB path is fixed (build/app/outputs/bundle/release/app.aab) unlike IPA which requires readdir — direct pathExists check sufficient
- [04-02]: Uncommitted edits deleted in catch block (not finally) to prevent edit accumulation — Google Play limits concurrent uncommitted edits to ~100
- [04-02]: All four --skip_upload_* flags required for fastlane supply — without them supply fails looking for a fastlane/ directory
- [04-03]: First-time upload (isFirstUpload) detected at two points: during validatePlayCredentials (Step 2) and during upload failure — both show step-by-step manual guidance and exit
- [04-03]: versionCode conflict prompts accept/cancel with suggested fix; if declined, returns with temp key cleanup — user must update pubspec manually before re-running
- [04-03]: Temp Service Account JSON key (isTemp:true) cleaned up at every exit path including process.exit calls and upload cancel
- [04-03]: buildResult typed as AndroidBuildResult (success variant) after TypeScript narrowing — eliminates non-null assertions on aabPath and other result fields
- [05-01]: formatElapsed and formatDeployDate duplicated in deploy-shared.ts (not imported from ios-build.ts / commands/version.ts) — consistent with anti-circular-dependency pattern established in ios-upload.ts and android-build.ts
- [05-01]: showDeployConfirmation uses yellow border for release, cyan for beta — yellow signals production-level caution, cyan matches existing header/summary style
- [05-01]: Status symbols ✓/✗/–/○ mapped to success/failed/skipped/not_reached consistently with theme.success/error/warning/dim
- [05-02]: skipConfirmation:true used for orchestrator calls — skips per-platform confirmation/upload method prompts, uses altool/api as defaults for combined deploy
- [05-02]: skipCredentialPrompt kept false in orchestrator calls — credential resolution happens inside each platform flow (orchestrator does not pre-validate)
- [05-02]: Interactive version bump in orchestrator offers patch/minor/major only (not 'build') — custom semver handled via --version X.Y.Z flag
- [Phase 05-tui-and-deployment-flows]: runVersionFlow extracted from makeVersionCommand — single implementation reused by both version command and TUI menu
- [Phase 05-tui-and-deployment-flows]: bump command calls runVersionFlow directly — identical behavior to flutter-deploy version, not a redirect
- [Phase 05-tui-and-deployment-flows]: menu.ts try/catch around handleMenuChoice — errors print and menu re-displays, never crashes out of TUI
- [06-01]: changelog.ts is a pure utility module — no i18n or theme imports; consumer (command/orchestrator) handles user-facing strings
- [06-01]: Breaking commits appear in both sections.breaking AND their normal bucket (plan spec requirement)
- [06-01]: clipboardy failure is non-fatal: caught in try/catch, clipboardCopied returns false without throwing
- [06-01]: Stale SHA triggers recursive call with sinceSha=undefined — identical graceful degradation pattern to analyzeCommits in git.ts
- [06-01]: ci/build/test commit types return null from getBucket() and are dropped entirely from all sections
- [06-02]: previousDeployedSha captured before Step 5 mutation — changelog covers commits from PREVIOUS deploy SHA to current HEAD, not HEAD to HEAD
- [06-02]: Changelog generation in orchestrator is wrapped in try/catch — failure is non-fatal after deploy succeeds
- [06-02]: runChangelogFlow() always runs in non-dry-run mode — TUI users explicitly chose the action
- [06-02]: changelogGenerated/changelogCopied added to deploy namespace for orchestrator use (not changelog namespace)
- [07-01]: screenshotScreens type changed from string[] to ScreenConfig[] — empty [] initializers in startup.ts, commands/projects.ts, ui/menu.ts remain valid (empty array is assignable to both)
- [07-01]: migrateScreenshotScreens returns item as ScreenConfig for non-string objects — trusts existing structure without re-validation
- [07-01]: buildScreenFilename regex includes Unicode range \\u0600-\\u06FF — preserves Arabic characters in safe filenames
- [07-01]: Pre-existing TypeScript errors in changelog.ts and deploy-orchestrator.ts are out-of-scope — logged to deferred-items.md, not fixed
- [07-02]: iOS screenshots use xcrun simctl io {UDID} screenshot — never the 'booted' alias; explicit UDID required
- [07-02]: Android PNG capture uses adb exec-out screencap -p with execa stdout:{file} — exec-out avoids pty line discipline PNG corruption
- [07-02]: bootAndWaitSimulator swallows xcrun simctl boot error if message includes 'Booted' — already-booted is success
- [07-02]: launchAndWaitAndroidEmulator polls getprop sys.boot_completed then re-scans adb after boot — handles serial instability across relaunches
- [07-03]: setDragging(!dragging) used instead of functional updater — @inquirer/core useState only accepts direct values, not updater functions
- [07-03]: Explicit undefined guards (if a !== undefined && b !== undefined) required for array swap in strict TypeScript — plain destructuring causes TS2322
- [07-03]: reorder option only shown when screens.length > 1 — single-item reorder is meaningless; guard prevents presenting it
- [Phase 07-04]: terminal-image kept external (CJS transitive deps prevent noExternal bundling) — dynamic import() in try/catch used instead
- [Phase 07-04]: @inquirer/core added to package.json as explicit dep — was transitive-only, tsup bundled it causing mute-stream CJS runtime error
- [Phase 07-04]: readSingleKey() uses NodeJS.ReadStream intersection type cast for setRawMode — not on base Readable interface in strict TypeScript

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 3]: xcrun altool behavior under Xcode 26 is actively changing (fastlane issues #29739, #29743 unresolved as of 2026-02-23). JSON output format needs empirical verification against a live Xcode 26 environment before finalizing iOS upload implementation.
- [Phase 4]: Google Play API pagination for querying max versionCode across all tracks needs validation against a real Play Console account before implementation.
- [Phase 7]: xcrun simctl device enumeration edge cases (multiple simulator versions, physical device + emulator connected simultaneously) need empirical verification.

## Session Continuity

Last session: 2026-02-25
Stopped at: Phase 7 Plan 4 complete (07-04: screenshots.ts with runScreenshotsFlow, makeScreenshotsCommand; index.ts + menu.ts wired; terminal-image + @inquirer/core deps)
Resume file: All phases complete — Phase 7 was the final phase.
