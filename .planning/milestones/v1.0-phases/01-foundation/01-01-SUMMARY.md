---
phase: 01-foundation
plan: 01
subsystem: infra
tags: [typescript, tsup, typesafe-i18n, i18n, chalk, commander, ora, boxen, execa, fs-extra, semver, js-yaml]

# Dependency graph
requires: []
provides:
  - TypeScript project scaffold with ESM + tsup build pipeline
  - Bilingual i18n system (English + Arabic) via typesafe-i18n with getL()/initLocale() singleton
  - ProjectConfig and GlobalConfig TypeScript interfaces
  - CheckResult and CheckStatus types
  - Unified chalk color theme module
affects:
  - 01-02 (project config system uses ProjectConfig interface and GlobalConfig)
  - 01-03 (prerequisite checks use CheckResult/CheckStatus types, theme module)
  - All subsequent phases (import from i18n loader, types, theme)

# Tech tracking
tech-stack:
  added:
    - typesafe-i18n@5.27.1 (bilingual i18n generator)
    - tsup@8.5.1 (ESM bundler with shebang banner)
    - typescript@5.8.x (strict mode, bundler resolution)
    - chalk@5.6.2 (terminal colors, pinned past malicious 5.6.1)
    - commander@14.0.3 (CLI framework)
    - "@inquirer/prompts@8.3.0" (interactive prompts)
    - ora@9.3.0 (spinners)
    - boxen@8.0.1 (header box)
    - execa@9.6.1 (subprocess execution)
    - fs-extra@11.3.3 (config I/O)
    - semver@7.7.4 (version parsing)
    - js-yaml@4.1.1 (pubspec.yaml parsing)
    - tsx@4.21.0 (dev runner)
  patterns:
    - getL() singleton pattern for locale-aware translations (avoids live binding pitfall)
    - typesafe-i18n base locale (en) + secondary locale (ar) with compile-time key enforcement
    - tsup banner: { js: shebang } for shebang injection (not in src/index.ts)
    - ESM output format with package.json type:module

key-files:
  created:
    - package.json
    - tsconfig.json
    - tsup.config.ts
    - .typesafe-i18n.json
    - .gitignore
    - src/index.ts
    - src/i18n/en/index.ts
    - src/i18n/ar/index.ts
    - src/i18n/loader.ts
    - src/i18n/i18n-types.ts
    - src/i18n/i18n-util.ts
    - src/i18n/i18n-util.sync.ts
    - src/i18n/i18n-util.async.ts
    - src/i18n/formatters.ts
    - src/types/config.ts
    - src/types/checks.ts
    - src/ui/theme.ts
  modified: []

key-decisions:
  - "shebang injected via tsup banner.js — NOT in src/index.ts (doubled shebang breaks ESM)"
  - "typesafe-i18n outputPath set to ./src/i18n/ directly (not {namespace} template which created literal folder)"
  - "Arabic locale uses plain {param} syntax, English base uses {param:string} for type annotation"
  - "getL() function export pattern used (not direct L export) to support locale switching"
  - "chalk pinned to ^5.6.2 per security decision (5.6.1 was malicious supply-chain package)"

patterns-established:
  - "Pattern: getL() called at call site, never cached — ensures locale switches are reflected immediately"
  - "Pattern: typesafe-i18n generator run before tsup build (npm run build = typesafe-i18n && tsup)"
  - "Pattern: BaseTranslation type used in en/index.ts, Translation type used in ar/index.ts"

requirements-completed: [FOUND-03, FOUND-04]

# Metrics
duration: 6min
completed: 2026-02-23
---

# Phase 1 Plan 01: Project Scaffold + Bilingual i18n Foundation Summary

**TypeScript CLI scaffold with ESM tsup build pipeline, typesafe-i18n bilingual system (English + Arabic, 48+ typed keys), ProjectConfig/GlobalConfig/CheckResult interfaces, and cyan chalk theme module**

## Performance

- **Duration:** ~6 min
- **Started:** 2026-02-23T20:43:35Z
- **Completed:** 2026-02-23T20:49:30Z
- **Tasks:** 2
- **Files modified:** 17

## Accomplishments

- TypeScript project with all Phase 1 dependencies installed (commander, inquirer, chalk@5.6.2, ora, boxen, execa, fs-extra, semver, typesafe-i18n, js-yaml) and dev deps (typescript ~5.8, tsx, tsup)
- Bilingual i18n system: English base locale (48+ keys) and Arabic locale with full translations, typesafe-i18n generates i18n-types.ts enforcing compile-time key completeness
- getL()/initLocale() singleton in src/i18n/loader.ts enables locale switching without the live-binding pitfall
- Type interfaces: ProjectConfig (name/displayName/path/store URLs/screenshot screens/deploy tracking/iOS uploader), GlobalConfig, CheckResult, CheckStatus
- Unified theme module with cyan primary color and semantic green/red/yellow

## Task Commits

Each task was committed atomically:

1. **Task 1: Initialize TypeScript project with all Phase 1 dependencies and build pipeline** - `46c03b5` (chore)
2. **Task 2: Set up typesafe-i18n with English and Arabic locales, i18n loader singleton, type definitions, and theme module** - `0f42ec3` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified

- `package.json` - flutter-deploy package with ESM type, bin entry, all Phase 1 deps
- `tsconfig.json` - ES2022 target, bundler moduleResolution, strict mode, noUncheckedIndexedAccess
- `tsup.config.ts` - ESM format, shebang banner, shims enabled
- `.typesafe-i18n.json` - Generator config: en base locale, ./src/i18n/ output, ESM imports
- `.gitignore` - node_modules, dist, .DS_Store, *.tgz
- `src/index.ts` - Minimal placeholder (console.log)
- `src/i18n/en/index.ts` - English BaseTranslation with all Phase 1 keys (60 lines)
- `src/i18n/ar/index.ts` - Arabic Translation matching all English keys (60 lines)
- `src/i18n/loader.ts` - i18n singleton: loadAllLocales(), getL(), initLocale()
- `src/i18n/i18n-types.ts` - Generated: BaseTranslation, Translation, Locales, TranslationFunctions types
- `src/i18n/i18n-util.ts` - Generated: i18nObject, i18nString, loadedLocales, locales
- `src/i18n/i18n-util.sync.ts` - Generated: loadAllLocales, loadLocale (synchronous)
- `src/i18n/i18n-util.async.ts` - Generated: async locale loading
- `src/i18n/formatters.ts` - Generated: empty formatters placeholder
- `src/types/config.ts` - ProjectConfig and GlobalConfig interfaces
- `src/types/checks.ts` - CheckResult interface and CheckStatus type
- `src/ui/theme.ts` - Unified chalk color theme (cyan primary)

## Decisions Made

- shebang injected via tsup `banner: { js: '#!/usr/bin/env node' }` — NOT in src/index.ts. Having shebang in both src file and tsup banner produces a doubled shebang in ESM output which Node.js rejects.
- typesafe-i18n `outputPath` must be `./src/i18n/` (direct path), not `./src/i18n/{namespace}` which creates a literal `{namespace}` folder instead of using namespace templating.
- Arabic locale parameters use plain `{param}` syntax (no `:string` type annotation). The `:string` annotation is only valid in the BaseTranslation (English) file to define parameter types; Translation (Arabic) inherits those types.
- getL() function pattern used over direct `L` export to correctly reflect locale switches — exporting `_L` by value would snapshot the reference at export time.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed doubled shebang in ESM output**
- **Found during:** Task 1 (build pipeline verification)
- **Issue:** `src/index.ts` had `#!/usr/bin/env node` comment AND `tsup.config.ts` had `banner: { js: '#!/usr/bin/env node' }`, producing two shebang lines at the top of `dist/index.js`. Node.js ESM loader rejects a file with two shebangs.
- **Fix:** Removed the shebang from `src/index.ts`, kept only the tsup banner injection.
- **Files modified:** `src/index.ts`
- **Verification:** `node dist/index.js` runs without error; `head -1 dist/index.js` shows single shebang.
- **Committed in:** `46c03b5` (Task 1 commit)

**2. [Rule 1 - Bug] Fixed .typesafe-i18n.json outputPath literal {namespace} directory**
- **Found during:** Task 2 (typesafe-i18n generator execution)
- **Issue:** `.typesafe-i18n.json` had `"outputPath": "./src/i18n/{namespace}"`. The generator created a literal `{namespace}` folder in `src/i18n/` instead of resolving it as a template variable. The generated files ended up in `src/i18n/{namespace}/` not `src/i18n/`.
- **Fix:** Changed outputPath to `"./src/i18n/"` (direct path without namespace template). Removed the erroneous `{namespace}` directory.
- **Files modified:** `.typesafe-i18n.json`
- **Verification:** Generator output shows `./src/i18n/i18n-types.ts` etc. in the correct location.
- **Committed in:** `0f42ec3` (Task 2 commit)

**3. [Rule 1 - Bug] Fixed Arabic locale using {param:string} annotation in Translation type**
- **Found during:** Task 2 (TypeScript type check)
- **Issue:** Arabic locale used `{name:string}` syntax for parametric keys. This `:string` type annotation syntax is only valid in the English BaseTranslation (used to define parameter types). The Translation type expects plain `{name}` parameter placeholders. TypeScript reported 14 type errors.
- **Fix:** Replaced all `{param:string}` with `{param}` in `src/i18n/ar/index.ts`.
- **Files modified:** `src/i18n/ar/index.ts`
- **Verification:** `npx tsc --noEmit` exits 0.
- **Committed in:** `0f42ec3` (Task 2 commit)

---

**Total deviations:** 3 auto-fixed (all Rule 1 bugs)
**Impact on plan:** All fixes necessary for correct operation. No scope creep. Deviations documented per typesafe-i18n and Node.js ESM behavior.

## Issues Encountered

None beyond the auto-fixed deviations above.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Build pipeline working: `npm run build` (typesafe-i18n && tsup) exits 0
- i18n system ready: getL() returns typed TranslationFunctions, initLocale() switches locale
- Type interfaces ready: ProjectConfig, GlobalConfig, CheckResult, CheckStatus all exported
- Theme module ready: src/ui/theme.ts exports chalk-based color functions
- Plan 02 (project config management) and Plan 03 (prerequisite checks + first-run UX) can proceed

---
*Phase: 01-foundation*
*Completed: 2026-02-23*

## Self-Check: PASSED

All required files exist and commits verified:
- `46c03b5` chore(01-01): initialize TypeScript project with build pipeline - FOUND
- `0f42ec3` feat(01-01): add bilingual i18n, type definitions, and theme module - FOUND
- All 15 source files and 1 planning file found on disk
