# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-25)

**Core value:** One command deploys a Flutter app to both stores with correct versioning, smart warnings, and a clear record of what changed
**Current focus:** v1.1 Polish & Fixes — Phase 10: Guards, Edit & UI Polish

## Current Position

Phase: 10 of 10 (Guards, Edit & UI Polish)
Plan: 10-03 (complete) — Phase 10 complete (3/3 plans done)
Status: Phase 10 Plan 03 complete — assertMacOS() platform guard injected into all iOS entry points
Last activity: 2026-02-25 — Phase 10 Plan 03 executed (macOS guard: platform.ts created, ios/beta/release/menu injected)

Progress: [██████████] 100% (v1.1 — Phase 8 done, Phase 9 done, Phase 10 done — all plans complete)

## Performance Metrics

**Velocity (v1.0 baseline):**
- Total plans completed: 18
- Average duration: 4.0 min
- Total execution time: ~1.2 hours

**By Phase (v1.0):**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 3/3 | 13 min | 4 min |
| 02-version-management | 2/2 | 13 min | 6.5 min |
| 03-ios-build-and-upload | 3/3 | 8 min | 2.7 min |
| 04-android-build-and-upload | 3/3 | 11 min | 3.7 min |
| 05-tui-and-deployment-flows | 3/3 | 14 min | 4.7 min |
| 06-changelog | 2/2 | 9 min | 4.5 min |
| 07-screenshots | 4/4 | 21 min | 5.3 min |

**Recent Trend:**
- Last 5 plans (v1.0): 07-01 (5m), 07-02 (2m), 07-03 (2m), 07-04 (12m)
- Trend: stable

*Updated after each plan completion*
| Phase 09 P01 | 2 | 2 tasks | 4 files |
| Phase 09 P02 | 1 | 1 task | 1 file |
| Phase 09 P03 | 1 | 1 task | 1 file |
| Phase 10 P01 | 4 | 2 tasks | 3 files |
| Phase 10 P03 | 6 | 2 tasks | 5 files |
| Phase 10 P02 | 6 | 2 tasks | 3 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting v1.1:

- [v1.1 research]: No new npm dependencies for entire milestone — chalk + boxen + String.padEnd() covers all UI needs; all three table libraries (cli-table3, tty-table, table) are CJS-only and conflict with tsup ESM output
- [v1.1 research]: Version sync uses config-based tracking (two new optional fields) not ASC API — instant, offline, infrastructure already in place
- [v1.1 research]: `skipConfirmation` flag must be respected by version sync check — warn but do not re-prompt when true; violating this breaks combined iOS+Android deploy
- [v1.1 research]: `fd` bin entry conflicts with fd-find Rust tool — known, acceptable tradeoff, document in README
- [v1.1 research]: Version sync only fires when BOTH lastDeployedIosVersion AND lastDeployedAndroidVersion are set and differ — undefined = first deploy, no comparison
- [08-01]: sync field is optional in ProjectConfig — no migration needed for existing configs, they get legacy notice on startup
- [08-01]: versionAfter.fullVersion used for sync values (e.g. "1.2.5+10") giving Phase 9 the full version string including build number
- [08-01]: Legacy notice shown as theme.dim — informational only, disappears after first successful deploy writes sync field
- [09-01]: compareFlutterVersions uses semver.compare() first, then integer build number tiebreak — correctly differentiates "1.2.5+10" from "1.2.5+8"
- [09-01]: checkSyncState returns partial-data only when currentPlatform is the platform WITHOUT recorded data; re-deploying same platform returns no-sync-data
- [09-01]: suggestedVersion in versions-differ is always the higher version (cmp > 0 means iOS higher, cmp < 0 means Android higher)
- [09-02]: isSyncedDeploy=false ONLY for manual entry — ready-made platform-version choices keep isSyncedDeploy=true and write sync state after upload
- [09-02]: skipConfirmation in versions-differ auto-applies suggestedVersion via writePubspecVersion (no prompt) — required for orchestrator mode
- [09-02]: iosUploader selection always saved after every interactive select (even if unchanged from default)
- [09-03]: currentVersionCode derived AFTER sync block — writePubspecVersion may change build number, so version code must be re-derived for consistency with build and upload
- [09-03]: Android sync mirrors iOS pattern exactly: let versionInfo, sync check after readPubspecVersion guard, currentVersionCode after block, sync write in Step 9 success path
- [Phase 10]: chalk.dim wraps entire boxen output — no borderColor needed for dim border styling
- [Phase 10]: Empty-string preservation in emulator edit fields: return value ? {field:value} : {} (not value||undefined)
- [Phase 10]: GOOGLE_PLAY_KEY_PATH fallback via ?? operator — existing GOOGLE_PLAY_SERVICE_ACCOUNT_KEY behavior preserved (FIX-04)
- [Phase 10]: assertMacOS() guard uses process.platform \!== 'darwin' with hand-drawn error box to stderr; beta/release guard conditional after platforms built so --platform android works on non-macOS
- [Phase 10]: renderDeployResultCard: compact boxen double-line card replaces 8-9 verbose console.log lines in deploy Step 10

### Pending Todos

None.

### Blockers/Concerns

- [Phase 9]: `skipConfirmation` flag propagation is the highest-risk regression point — must be verified during execute
- [Phase 10]: Arabic text width in padded terminal columns — apply padEnd() to English strings only; test with Arabic locale if table columns added

## Session Continuity

Last session: 2026-02-25
Stopped at: Completed 10-03-PLAN.md (Phase 10 Plan 03: macOS platform guard — assertMacOS() in platform.ts, ios.ts, beta.ts, release.ts, menu.ts)
Resume: v1.1 milestone complete — all 3 phases done (Phase 8, 9, 10)
