# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-24)

**Core value:** One command deploys a Flutter app to both stores with correct versioning, smart warnings, and a clear record of what changed
**Current focus:** Phase 4 - Android Build and Upload (next)

## Current Position

Phase: 3 of 7 (iOS Build and Upload) — COMPLETE
Plan: 3 of 3 in current phase (3 complete)
Status: Phase 3 complete, ready for Phase 4
Last activity: 2026-02-24 — Phase 3 Plan 3 complete (ios.ts command handler: full build-to-TestFlight CLI flow with auth selection, confirmation gates, retry/cancel, dry-run mode)

Progress: [████░░░░░░] 43%

## Performance Metrics

**Velocity:**
- Total plans completed: 5
- Average duration: 3.8 min
- Total execution time: 0.3 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 3/3 | 13 min | 4 min |
| 02-version-management | 2/2 | 13 min | 6.5 min |
| 03-ios-build-and-upload | 3/3 | 8 min | 2.7 min |

**Recent Trend:**
- Last 5 plans: 02-01 (10m), 02-02 (3m), 03-01 (3m), 03-02 (3m), 03-03 (2m)
- Trend: stable (accelerating slightly)

**Total plans completed: 6**
**Average duration: 3.5 min**
**Total execution time: ~0.35 hours**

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

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 3]: xcrun altool behavior under Xcode 26 is actively changing (fastlane issues #29739, #29743 unresolved as of 2026-02-23). JSON output format needs empirical verification against a live Xcode 26 environment before finalizing iOS upload implementation.
- [Phase 4]: Google Play API pagination for querying max versionCode across all tracks needs validation against a real Play Console account before implementation.
- [Phase 7]: xcrun simctl device enumeration edge cases (multiple simulator versions, physical device + emulator connected simultaneously) need empirical verification.

## Session Continuity

Last session: 2026-02-24
Stopped at: Phase 4 context gathered
Resume file: .planning/phases/04-android-build-and-upload/04-CONTEXT.md
