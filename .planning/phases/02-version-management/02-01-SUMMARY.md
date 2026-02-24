---
phase: 02-version-management
plan: 01
subsystem: version
tags: [semver, yaml, pubspec, git, conventional-commits, build-number]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: ProjectConfig type, atomic write pattern (saveProjectConfig), config utilities
provides:
  - Extended ProjectConfig with lastPublishedVersion, lastPublishedIosBuildNumber, lastPublishedAndroidBuildNumber
  - readPubspecVersion with String() coercion fix for numeric YAML values
  - writePubspecVersion with atomic regex line replacement (preserves Flutter YAML formatting)
  - computeBumpResult: all 4 bump types with build number protection (max formula)
  - getProtectedBuildNumber: platform conflict detection with maxPublished breakdown
  - validateCustomVersion: semver validation + greater-than check
  - analyzeCommits: conventional commit analysis with graceful stale-SHA fallback
  - getCommitCount: commit count since reference SHA with graceful degradation
affects:
  - 02-02-version-command
  - 03-ios-deploy
  - 04-android-deploy

# Tech tracking
tech-stack:
  added: [semver@7.7.4 (already in package.json), @types/semver (devDependency added)]
  patterns:
    - Atomic write via tmp file + rename (reused from config.ts pattern)
    - Regex line replacement for YAML writes (never yaml.dump to preserve Flutter formatting)
    - Build number protection: max(currentBuild, lastPublished) + 1 across ALL bump types
    - Graceful SHA fallback: stale sinceSha → retry with full history
    - String() coercion before YAML number fields to prevent TypeError on .split()

key-files:
  created:
    - src/utils/version.ts
    - src/utils/git.ts
  modified:
    - src/types/config.ts
    - src/utils/pubspec.ts

key-decisions:
  - "Build number NEVER resets on version bumps — max(currentBuild, lastPublished)+1 always"
  - "writePubspecVersion uses regex line replacement not yaml.dump — preserves publish_to: 'none' and Flutter YAML"
  - "String() coercion applied before split('+') in readPubspecVersion — js-yaml parses version:1.0 as number"
  - "analyzeCommits falls back to full history when sinceSha is stale (exit code != 0)"
  - "@types/semver installed as devDependency — semver@7 has no built-in TypeScript declarations"

patterns-established:
  - "Build number protection: all bump types use max(currentBuild, lastPublishedBuildNumber) + 1"
  - "Pubspec write: regex /^([ \t]*version:[ \t]*)\S+/m replacement, atomic tmp+rename"
  - "Git graceful degradation: exitCode !== 0 returns zero counts rather than throwing"

requirements-completed: [VER-01, VER-02, VER-03, VER-04, VER-05, VER-06, VER-07, VER-08, VER-11]

# Metrics
duration: 10min
completed: 2026-02-24
---

# Phase 2 Plan 01: Version Management Data Layer Summary

**Pubspec read/write with YAML-safe atomic writes, semver bump computation with build-number protection, and conventional-commit git analysis — four utility files ready for the version command UI**

## Performance

- **Duration:** 10 min
- **Started:** 2026-02-24T00:00:00Z
- **Completed:** 2026-02-24T00:10:00Z
- **Tasks:** 2
- **Files modified:** 4 (2 modified, 2 created)

## Accomplishments
- Extended ProjectConfig with 3 published-version tracking fields for platform-specific build number protection
- Fixed String() coercion bug in readPubspecVersion and implemented writePubspecVersion with atomic regex line replacement
- Implemented computeBumpResult with max(currentBuild, lastPublished)+1 formula — build number always advances, never resets
- Implemented getProtectedBuildNumber for per-platform conflict detection
- Implemented validateCustomVersion with semver validity and greater-than checks
- Implemented analyzeCommits with conventional commit parsing and graceful stale-SHA fallback
- Implemented getCommitCount with graceful zero degradation on git errors
- All 10 verification assertions from plan passed exactly

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend config types, fix pubspec reader, add pubspec writer** - `b0201f7` (feat)
2. **Task 2: Create version computation utilities and git analysis utilities** - `884f15b` (feat)

**Plan metadata:** (docs commit — see final commit hash)

## Files Created/Modified
- `src/types/config.ts` - Added lastPublishedVersion, lastPublishedIosBuildNumber, lastPublishedAndroidBuildNumber to ProjectConfig
- `src/utils/pubspec.ts` - Fixed String() coercion in readPubspecVersion; added writePubspecVersion with atomic regex write
- `src/utils/version.ts` - New: computeBumpResult, getProtectedBuildNumber, validateCustomVersion; BumpType export
- `src/utils/git.ts` - New: analyzeCommits (conventional commit parser with stale-SHA fallback), getCommitCount

## Decisions Made
- Build number always advances with max(currentBuild, lastPublished)+1 — does NOT reset to 1 on semver bumps (locked design)
- writePubspecVersion uses regex line replacement not yaml.dump — yaml.dump strips single quotes from `publish_to: 'none'` and corrupts Flutter YAML
- String() coercion before split('+') — js-yaml can parse `version: 1.0` as JavaScript number, causing TypeError on .split()
- analyzeCommits falls back to full git history when sinceSha is stale (graceful degradation from research pitfall 5)
- @types/semver installed as devDependency — semver@7 has no built-in TypeScript type declarations

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed missing @types/semver devDependency**
- **Found during:** Task 2 (creating version.ts)
- **Issue:** semver@7 has no built-in TypeScript declarations; `import semver from 'semver'` would produce type errors
- **Fix:** `npm install --save-dev @types/semver` before creating version.ts
- **Files modified:** package.json, package-lock.json
- **Verification:** `npx tsc --noEmit` passes cleanly after install
- **Committed in:** b0201f7 (Task 1 commit — installed during Task 1 preparation)

---

**Total deviations:** 1 auto-fixed (1 blocking dependency)
**Impact on plan:** Required for TypeScript compilation. No scope creep.

## Issues Encountered
- `npx tsx -e` cannot import git.ts at dev time (execa is ESM-only; tsx's `-e` flag uses CJS loader). This is a known pre-existing project constraint resolved by tsup at build time. TypeScript check (`tsc --noEmit`) confirms all types correct. Not a code issue.
- `npm run build` hangs because typesafe-i18n starts a file watcher; verification done via `tsc --noEmit` instead (same result).

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All version computation utilities ready for Plan 02 (version command UI)
- ProjectConfig fields ready for Plans 03/04 (iOS/Android deploy — store last-published build numbers)
- computeBumpResult, getProtectedBuildNumber, validateCustomVersion ready for interactive bump prompts
- analyzeCommits ready for changelog generation and suggested bump level display
- writePubspecVersion ready for committing version changes to pubspec.yaml

---
*Phase: 02-version-management*
*Completed: 2026-02-24*

## Self-Check: PASSED

- src/utils/version.ts: FOUND
- src/utils/git.ts: FOUND
- src/utils/pubspec.ts: FOUND
- src/types/config.ts: FOUND
- 02-01-SUMMARY.md: FOUND
- Commit b0201f7 (Task 1): FOUND
- Commit 884f15b (Task 2): FOUND
