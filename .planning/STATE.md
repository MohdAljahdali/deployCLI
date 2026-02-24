# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-24)

**Core value:** One command deploys a Flutter app to both stores with correct versioning, smart warnings, and a clear record of what changed
**Current focus:** Phase 2 - Version Management (in progress)

## Current Position

Phase: 2 of 7 (Version Management)
Plan: 2 of 3 in current phase (02-02 complete)
Status: Phase 2 in progress
Last activity: 2026-02-24 — Completed 02-02 (version command UI: interactive flow, bilingual i18n, CLI registration)

Progress: [█████░░░░░] 29%

## Performance Metrics

**Velocity:**
- Total plans completed: 3
- Average duration: 4 min
- Total execution time: 0.2 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 3/3 | 13 min | 4 min |
| 02-version-management | 2/2 | 13 min | 6.5 min |

**Recent Trend:**
- Last 5 plans: 01-01 (6m), 01-02 (4m), 01-03 (3m), 02-01 (10m), 02-02 (3m)
- Trend: stable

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

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 3]: xcrun altool behavior under Xcode 26 is actively changing (fastlane issues #29739, #29743 unresolved as of 2026-02-23). JSON output format needs empirical verification against a live Xcode 26 environment before finalizing iOS upload implementation.
- [Phase 4]: Google Play API pagination for querying max versionCode across all tracks needs validation against a real Play Console account before implementation.
- [Phase 7]: xcrun simctl device enumeration edge cases (multiple simulator versions, physical device + emulator connected simultaneously) need empirical verification.

## Session Continuity

Last session: 2026-02-24
Stopped at: Completed 02-02-PLAN.md (version command UI: interactive flow, bilingual i18n, CLI registration)
Resume file: .planning/phases/02-version-management/02-03-PLAN.md
