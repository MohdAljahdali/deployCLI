---
phase: 01-foundation
verified: 2026-02-24T00:00:00Z
status: passed
score: 30/30 must-haves verified
re_verification: false
gaps: []
human_verification:
  - test: "Run CLI on a fresh machine (no ~/.flutter-deploy) and complete the first-run wizard"
    expected: "Welcome message shown, language selection prompt appears, project add wizard completes, and CLI prints setup-complete message in selected language"
    why_human: "Cannot simulate first-run state programmatically without wiping ~/.flutter-deploy; involves live interactive TTY prompts"
  - test: "Run `flutter-deploy config --lang ar` and then run any subsequent command"
    expected: "All subsequent output (header, checks table, prompts) appears in Arabic"
    why_human: "Locale switching and its effect on runtime prompt strings requires an interactive TTY to observe"
  - test: "Add a project, then move its folder to a different path, then run the CLI again"
    expected: "CLI warns that path no longer exists, prompts for new path, and saves updated config"
    why_human: "Path-moved re-prompt flow requires file system manipulation and interactive TTY input"
  - test: "Run on a non-macOS system (Linux/Windows)"
    expected: "Xcode CLI Tools row shows 'skipped' with 'macOS only' message; iOS options not offered"
    why_human: "Platform-dependent branch; current machine is macOS so the skip path cannot be exercised here"
---

# Phase 1: Foundation Verification Report

**Phase Goal:** The CLI boots, checks its environment, manages projects, and speaks to the user in their chosen language
**Verified:** 2026-02-24
**Status:** PASSED
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Project compiles with `npx tsup` and produces `dist/index.js` with shebang | VERIFIED | `dist/index.js` exists; `head -2 dist/index.js` shows `#!/usr/bin/env node` as line 1; `tsup.config.ts` has `banner: { js: '#!/usr/bin/env node' }` |
| 2 | typesafe-i18n generator produces `i18n-types.ts`, `i18n-util.ts`, `i18n-util.sync.ts` | VERIFIED | All three files exist at `src/i18n/`; also `i18n-util.async.ts` and `formatters.ts` generated |
| 3 | English and Arabic locale files exist with identical key structures | VERIFIED | Both are 60 lines; English uses `BaseTranslation`, Arabic uses `Translation`; all 48+ keys present including nested `checks`, `firstRun`, `projects` groups; `npx tsc --noEmit` exits 0 (missing keys are compile errors) |
| 4 | `getL()` returns a typed translation object for the current locale | VERIFIED | `loader.ts` exports `getL()` returning `_L`; `_L` is `TranslationFunctions`; pattern correctly returns current value of `_L` at call time (not a cached snapshot) |
| 5 | Switching locale via `initLocale('ar')` causes `getL()` to return Arabic strings | VERIFIED | `initLocale()` reassigns `_L = i18nObject(locale)`; subsequent `getL()` calls return the new object; pattern confirmed in `startup.ts` line 58, 116 |
| 6 | `loadGlobalConfig()` returns `{language:'en'}` on first run when no `global.json` exists | VERIFIED | `config.ts` lines 14-18: `fs.pathExists(GLOBAL_CONFIG_PATH)` → returns `{ language: 'en' }` if not found |
| 7 | `saveProjectConfig()` writes to `~/.flutter-deploy/{name}.json` via temp file + rename (atomic) | VERIFIED | `config.ts` lines 39-45: writes to `filePath + '.tmp'` via `fs.outputJson`, then `fs.rename(tmp, filePath)` |
| 8 | `loadProjectConfig()` merges env vars over stored values | VERIFIED | `config.ts` lines 32-35: `process.env['APP_STORE_KEY_ID'] ?? stored.appStoreKeyId` pattern for all three credential fields |
| 9 | `listProjectNames()` returns only `.json` files excluding `global.json` | VERIFIED | `config.ts` lines 50-53: `.filter(f => f.endsWith('.json') && f !== 'global.json')` |
| 10 | `readPubspecVersion()` reads version+buildNumber from `pubspec.yaml` using js-yaml (not regex) | VERIFIED | `pubspec.ts` line 19: `yaml.load(content)` — YAML parser used; splits on `+` for version/buildNumber |
| 11 | `runPrerequisiteChecks()` returns pass/warn/fail/skip for each tool | VERIFIED | `checks.ts` covers all four statuses in structured logic |
| 12 | xcrun check uses `xcode-select -p` (not `xcrun --version`) | VERIFIED | `checks.ts` lines 33-38: `binary: 'xcode-select'`, `args: ['-p']`; comment explicitly notes the xcrun --version pitfall |
| 13 | On non-macOS, xcrun check returns 'skip' with macOS-only message | VERIFIED | `checks.ts` lines 63-69: `tool.macOsOnly && !isMac` guard pushes `{ status: 'skip', message: getL().checks.macOsOnly() }` |
| 14 | flutter and git failures set status to 'fail'; adb and fastlane set 'warn' | VERIFIED | `checks.ts` TOOLS array: Flutter/Git have `mandatory: true`; adb/fastlane have `mandatory: false`; catch block lines 83-94 maps mandatory to 'fail', non-mandatory to 'warn' |
| 15 | `renderHeader()` shows tool name + project name + version in a boxen border | VERIFIED | `header.ts` lines 12-17: `boxen(title + '\n' + projectLine, { borderStyle: 'round', borderColor: 'cyan' })` |
| 16 | `renderStatusTable()` shows check/cross + tool name + version for each tool | VERIFIED | `table.ts`: ✓ for pass, ⚠ for warn, ✗ for fail, ○ for skip; each includes tool name |
| 17 | CLI boots on first run: shows welcome, asks language, guides user to add first project | VERIFIED (logic) | `startup.ts` lines 61-65: `isFirstRun` detected from absence of `GLOBAL_CONFIG_PATH`; `runFirstRunWizard()` called; wizard prints welcome, calls `promptLanguage()`, `promptAddProject()`, runs checks, shows header, prints `setupComplete` |
| 18 | CLI shows header box + prerequisite status table on every invocation | VERIFIED | `startup.ts`: Step 4 calls `showHeader()`, Step 5 calls `showStatusTable(results)`; `preAction` hook in `index.ts` ensures this runs before every command |
| 19 | If flutter or git is missing, CLI exits with actionable error in user's language | VERIFIED | `startup.ts` lines 93-102: `hasMandatoryFailures()` check → prints `getL().checks.mandatoryMissing()` for each failed tool → `process.exit(1)` |
| 20 | User can run `flutter-deploy projects add` to add a project by name+path | VERIFIED | `commands/projects.ts` `add` subcommand: calls `promptAddProject()`, validates uniqueness, saves config; confirmed via `node dist/index.js projects --help` showing `add` subcommand |
| 21 | User can run `flutter-deploy projects list` to see all projects with version+deploy time | VERIFIED | `commands/projects.ts` `list` subcommand: loops `listProjectNames()`, loads each config, reads pubspec version, shows `displayName (version) — last deployed: Xd ago` |
| 22 | User can run `flutter-deploy projects remove` to delete a project config | VERIFIED | `commands/projects.ts` `remove` subcommand: `promptSelectProject()` → `promptConfirm()` → `deleteProjectConfig()` |
| 23 | User can run `flutter-deploy projects edit` to change project settings including store URLs | VERIFIED | `commands/projects.ts` `edit` subcommand: `promptEditProject()` exposes path, appStoreUrl, playConsoleUrl; merges changes and saves |
| 24 | User can run `flutter-deploy config --lang ar` to switch language | VERIFIED | `commands/config.ts`: validates 'en'/'ar', calls `saveGlobalConfig()`, `initLocale()`, prints `languageSwitched` message; confirmed via `node dist/index.js config --help` |
| 25 | `--project <name>` flag skips interactive project selection | VERIFIED | `startup.ts` lines 170-185: `projectFlag` path does case-insensitive match and loads config directly without `promptSelectProject()` |
| 26 | `--no-color` flag disables all chalk colors | VERIFIED | `startup.ts` lines 52-54: `opts.color === false` → `chalk.level = 0`; confirmed via `node dist/index.js --no-color projects --help` producing plain text output |
| 27 | Running a non-projects command with no projects shows friendly message and exit | VERIFIED | `startup.ts` lines 162-166: `names.length === 0` → prints `noProjects()` + `addProjectHint()` → `process.exit(1)` |
| 28 | `flutter-deploy projects add` works even with zero projects (bypass exit guard) | VERIFIED | `startup.ts` lines 155-158: `actionCommandName === 'add'` → early return, bypasses the empty-projects exit |
| 29 | If a stored project path no longer exists, CLI warns and asks for updated path | VERIFIED | `startup.ts` lines 217-229: `fs.pathExists(config.path)` → if false, warns, prompts for new path via `input()`, expands `~`, resolves absolute, saves updated config |
| 30 | TypeScript compiles with no errors (`npx tsc --noEmit` exits 0) | VERIFIED | Confirmed: command exits 0 with no output |

**Score: 30/30 truths verified**

---

### Required Artifacts

| Artifact | Expected | Exists | Substantive | Wired | Status |
|----------|----------|--------|-------------|-------|--------|
| `package.json` | Project manifest with all Phase 1 deps | Yes | Yes — contains `typesafe-i18n`, `commander`, `chalk@^5.6.2`, `boxen`, `execa`, etc. | Yes — consumed by build | VERIFIED |
| `tsup.config.ts` | Build config with ESM format + shebang banner | Yes | Yes — `format: ['esm']`, `banner: { js: '#!/usr/bin/env node' }`, `shims: true` | Yes — `npm run build` succeeds | VERIFIED |
| `src/i18n/en/index.ts` | English base locale (60+ lines) | Yes | Yes — 60 lines, 48+ keys, all required key groups present | Yes — `BaseTranslation` type enforced by compiler | VERIFIED |
| `src/i18n/ar/index.ts` | Arabic locale matching all English keys (60+ lines) | Yes | Yes — 60 lines, full Arabic translations for all keys | Yes — `Translation` type enforced; `tsc --noEmit` passes | VERIFIED |
| `src/i18n/loader.ts` | i18n singleton with `getL()` and `initLocale()` | Yes | Yes — 15 lines, exports both functions, `loadAllLocales()` called at module load | Yes — imported in `startup.ts`, `checks.ts`, `header.ts`, `table.ts`, `prompts.ts`, `projects.ts`, `config.ts` | VERIFIED |
| `src/types/config.ts` | `ProjectConfig` and `GlobalConfig` interfaces | Yes | Yes — all 13 fields of `ProjectConfig` present; `GlobalConfig` with `language` | Yes — imported in `config.ts`, `utils/config.ts`, `startup.ts`, `commands/projects.ts` | VERIFIED |
| `src/types/checks.ts` | `CheckResult` and `CheckStatus` types | Yes | Yes — `CheckStatus` union type and `CheckResult` interface with all fields | Yes — imported in `checks.ts`, `table.ts`, `startup.ts` | VERIFIED |
| `src/utils/config.ts` | Config load/save with all 7+ exports (60+ lines) | Yes | Yes — 70 lines; exports: `loadGlobalConfig`, `saveGlobalConfig`, `loadProjectConfig`, `saveProjectConfig`, `listProjectNames`, `deleteProjectConfig`, `projectConfigExists`, `sanitizeProjectName`, `CONFIG_DIR`, `GLOBAL_CONFIG_PATH`, `projectConfigPath` | Yes — imported in `startup.ts`, `commands/projects.ts`, `commands/config.ts`, `ui/prompts.ts` | VERIFIED |
| `src/utils/pubspec.ts` | pubspec.yaml version reader using js-yaml | Yes | Yes — uses `yaml.load()`, splits version on `+`, returns `{ version, buildNumber, fullVersion }` or null | Yes — imported in `startup.ts`, `commands/projects.ts` | VERIFIED |
| `src/utils/checks.ts` | Prerequisite tool checker with 5 tools (50+ lines) | Yes | Yes — 108 lines; all 5 tools defined with correct `xcode-select -p`; exports `runPrerequisiteChecks`, `hasMandatoryFailures`, `isIosAvailable` | Yes — imported in `startup.ts` | VERIFIED |
| `src/ui/header.ts` | Boxen header with `renderHeader` and `showHeader` | Yes | Yes — uses `boxen` with `borderStyle: 'round'`, `borderColor: 'cyan'`; shows project name/version or "no project selected" | Yes — imported in `startup.ts`; `showHeader()` called at Steps 4 and end of `selectOrResolveProject` | VERIFIED |
| `src/ui/table.ts` | Status table with `renderStatusTable` and `showStatusTable` | Yes | Yes — renders all four statuses (pass/warn/fail/skip) with correct symbols; uses `getL()` for i18n strings | Yes — imported in `startup.ts`; `showStatusTable()` called in Steps 5 and first-run wizard | VERIFIED |
| `src/ui/prompts.ts` | Interactive prompts with 5 exports (60+ lines) | Yes | Yes — 126 lines; exports `promptLanguage`, `promptSelectProject`, `promptAddProject`, `promptConfirm`, `promptEditProject`, `formatTimeAgo`; pubspec.yaml validation loop in `promptAddProject` | Yes — imported in `startup.ts`, `commands/projects.ts` | VERIFIED |
| `src/ui/theme.ts` | Chalk color theme with 9 semantic properties | Yes | Yes — all 9 theme properties (primary, success, error, warning, dim, bold, title, value, hint) | Yes — imported in `header.ts`, `table.ts`, `startup.ts`, `commands/projects.ts`, `commands/config.ts` | VERIFIED |
| `src/startup.ts` | Startup pipeline with `startup()` export (60+ lines) | Yes | Yes — 241 lines; full 6-step pipeline; exports `startup`, `getStartupContext`, `StartupContext` | Yes — imported and called via `preAction` hook in `index.ts` | VERIFIED |
| `src/index.ts` | Commander program with `preAction` hook and commands (30+ lines) | Yes | Yes — 31 lines; `preAction` hook wires `startup()`, both commands registered, `--project` and `--no-color` options present | Yes — builds to `dist/index.js`; CLI responds to `--help`, `--version` | VERIFIED |
| `src/commands/projects.ts` | Projects command with 4 subcommands (80+ lines) | Yes | Yes — 192 lines; `add`, `list`, `remove`, `edit` all implemented with real logic | Yes — registered in `index.ts` via `program.addCommand(makeProjectsCommand())` | VERIFIED |
| `src/commands/config.ts` | Config command with `--lang` flag | Yes | Yes — `--lang` validates 'en'/'ar', saves, re-inits locale, prints translated success message | Yes — registered in `index.ts` via `program.addCommand(makeConfigCommand())` | VERIFIED |

---

### Key Link Verification

#### Plan 01 Key Links

| From | To | Via | Status | Evidence |
|------|----|-----|--------|----------|
| `src/i18n/loader.ts` | `src/i18n/en/index.ts` | `loadAllLocales` / `i18nObject` from generated utils | WIRED | `loader.ts` imports `loadAllLocales` from `./i18n-util.sync.js` and `i18nObject` from `./i18n-util.js`; both call the generated functions that load locale data |
| `src/i18n/ar/index.ts` | `src/i18n/en/index.ts` | `Translation` type (derived from `BaseTranslation`) | WIRED | `ar/index.ts` line 1: `import type { Translation } from '../i18n-types.js'`; `Translation` is the type derived from English `BaseTranslation` by the generator; `tsc --noEmit` enforces key completeness |

#### Plan 02 Key Links

| From | To | Via | Status | Evidence |
|------|----|-----|--------|----------|
| `src/utils/config.ts` | `src/types/config.ts` | TypeScript interface import | WIRED | `config.ts` line 4: `import type { ProjectConfig, GlobalConfig } from '../types/config.js'` |
| `src/utils/config.ts` | `~/.flutter-deploy/` | `fs.readJson` / `fs.outputJson` | WIRED | `config.ts` lines 19, 25, 30, 43: both read and write operations confirmed; `CONFIG_DIR` defined as `path.join(os.homedir(), '.flutter-deploy')` |
| `src/utils/checks.ts` | `execa` | tool version check execution | WIRED | `checks.ts` line 1: `import { execa } from 'execa'`; line 73: `await execa(tool.binary, tool.args)` |
| `src/ui/header.ts` | `boxen` | bordered header rendering | WIRED | `header.ts` line 1: `import boxen from 'boxen'`; line 12: `return boxen(title + '\n' + projectLine, {...})` |
| `src/ui/prompts.ts` | `@inquirer/prompts` | interactive user input | WIRED | `prompts.ts` line 1: `import { select, input, confirm } from '@inquirer/prompts'`; all three used in multiple prompt functions |
| `src/utils/pubspec.ts` | `js-yaml` | YAML parsing | WIRED | `pubspec.ts` line 1: `import * as yaml from 'js-yaml'`; line 19: `yaml.load(content)` |

#### Plan 03 Key Links

| From | To | Via | Status | Evidence |
|------|----|-----|--------|----------|
| `src/index.ts` | `src/startup.ts` | `preAction` hook calling `startup()` | WIRED | `index.ts` lines 14-16: `.hook('preAction', async (thisCommand, actionCommand) => { await startup(thisCommand.opts(), actionCommand.name()); })` |
| `src/startup.ts` | `src/commands/projects.ts` | `actionCommandName === 'add'` bypass | WIRED | `startup.ts` line 155: `if (actionCommandName === 'add') { _startupContext = ...; return; }` |
| `src/startup.ts` | `src/utils/config.ts` | `loadGlobalConfig` at startup | WIRED | `startup.ts` line 5: import; line 57: `const global = await loadGlobalConfig()` |
| `src/startup.ts` | `src/utils/checks.ts` | `runPrerequisiteChecks` in pipeline | WIRED | `startup.ts` line 14: import; lines 90, 134: `await runPrerequisiteChecks()` (called in both normal and first-run paths) |
| `src/startup.ts` | `src/ui/prompts.ts` | `promptSelectProject` / `promptAddProject` | WIRED | `startup.ts` lines 21-22: imports; line 120: `promptAddProject()` in first-run wizard; line 210: `promptSelectProject(projectInfos)` in selection |
| `src/startup.ts` | `src/i18n/loader.ts` | `initLocale` at startup | WIRED | `startup.ts` line 12: import; line 58: `initLocale(global.language ?? 'en')`; line 116: `initLocale(lang)` in first-run wizard |
| `src/commands/projects.ts` | `src/utils/config.ts` | CRUD operations | WIRED | `projects.ts` lines 3-8: imports `listProjectNames`, `loadProjectConfig`, `saveProjectConfig`, `deleteProjectConfig`, `projectConfigExists`; all used in subcommands |
| `src/commands/config.ts` | `src/utils/config.ts` | `saveGlobalConfig` for language switch | WIRED | `config.ts` line 2: import; line 26: `await saveGlobalConfig(globalCfg)` |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| FOUND-01 | 01-02, 01-03 | CLI initializes with prerequisite checks (flutter, git, xcrun on macOS, adb, fastlane) and shows actionable error if missing | SATISFIED | `utils/checks.ts` checks all 5 tools; `startup.ts` exits with `checks.mandatoryMissing` message on flutter/git failure |
| FOUND-02 | 01-02, 01-03 | CLI detects macOS vs non-macOS and disables iOS options with clear warning on non-macOS | SATISFIED | `checks.ts`: `isMac = process.platform === 'darwin'`; xcrun has `macOsOnly: true`; non-macOS path pushes 'skip' with `macOsOnly` i18n message; `isIosAvailable()` exported for downstream use |
| FOUND-03 | 01-01, 01-03 | User can switch CLI language between Arabic and English at any time | SATISFIED | `commands/config.ts` `--lang` flag; `initLocale()` re-initialized after save; subsequent `getL()` calls return new locale |
| FOUND-04 | 01-01 | All user-facing text available in both Arabic and English | SATISFIED | Both `en/index.ts` and `ar/index.ts` have 48+ keys covering all user-facing strings; Arabic translations are complete and natural (not placeholders) |
| PROJ-01 | 01-03 | User can add a new Flutter project by providing path and name | SATISFIED | `projects add` subcommand: `promptAddProject()` collects displayName + path (with pubspec.yaml validation), `saveProjectConfig()` persists to JSON |
| PROJ-02 | 01-03 | User can list all saved projects and switch between them | SATISFIED | `projects list` shows all with version + deploy time; `promptSelectProject` in startup pipeline enables switching |
| PROJ-03 | 01-02 | Each project has its own JSON config at `~/.flutter-deploy/{projectName}.json` | SATISFIED | `config.ts`: `CONFIG_DIR = path.join(os.homedir(), '.flutter-deploy')`; `projectConfigPath(name)` = `CONFIG_DIR + '/' + name + '.json'` |
| PROJ-04 | 01-01, 01-02 | Per-project config stores: project path, store URLs, screenshot screens, last bump preference, last deployed commit SHA, iOS uploader preference, language preference | SATISFIED | `types/config.ts` `ProjectConfig`: `path`, `appStoreUrl`, `playConsoleUrl`, `screenshotScreens`, `lastBumpPreference`, `lastDeployedCommitSha`, `lastDeployedAt`, `iosUploader`, `language` all present |
| PROJ-05 | 01-03 | User can configure App Store Connect and Google Play Console URLs per project | SATISFIED | `projects edit` subcommand: `promptEditProject()` offers `appStoreUrl` and `playConsoleUrl` fields; saves merged config |
| PROJ-06 | 01-02 | API keys resolve from environment variables first, fall back to per-project config | SATISFIED | `loadProjectConfig()` lines 32-35: `process.env['APP_STORE_KEY_ID'] ?? stored.appStoreKeyId` for all three credential fields |

**All 10 required requirements: SATISFIED**

**Orphaned requirements check:** REQUIREMENTS.md traceability table maps FOUND-01 through FOUND-04 and PROJ-01 through PROJ-06 to Phase 1. All 10 are claimed by plans and verified above. No orphaned requirements.

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/index.ts` | 22, 28 | `// placeholder for Phase 5 TUI menu` + `console.log('... interactive menu coming soon')` | INFO | Expected and intentional — the default `menu` command is a documented placeholder for Phase 5. Does not affect Phase 1 functionality. The `preAction` hook still fires for all commands. |

No blocker or warning anti-patterns found.

---

### Human Verification Required

#### 1. First-Run Wizard End-to-End

**Test:** Delete `~/.flutter-deploy/global.json`, run `flutter-deploy`, and complete the interactive wizard.
**Expected:** Welcome message appears, language selection prompt shown (English/Arabic), project name/path prompted with pubspec.yaml validation, checks table rendered, header shows new project, setup-complete message printed.
**Why human:** Cannot simulate first-run state (requires removing `~/.flutter-deploy`) and the wizard requires an interactive TTY that cannot be scripted non-interactively.

#### 2. Language Switch at Runtime

**Test:** Run `flutter-deploy config --lang ar`, then run `flutter-deploy projects list`.
**Expected:** The `projects list` output (project names, metadata, error messages) appears in Arabic.
**Why human:** Locale runtime switching is observable only through live interactive TTY output; grep cannot capture Arabic terminal output from a running CLI.

#### 3. Path-Moved Recovery

**Test:** Register a project, rename/move its directory, then run `flutter-deploy`.
**Expected:** CLI shows path-moved warning in user's language, prompts for new path, accepts `~`-prefixed or relative path, resolves to absolute, saves updated config, and continues normally.
**Why human:** Requires file system manipulation between runs and interactive TTY for the path re-prompt.

#### 4. Non-macOS Platform Behavior

**Test:** Run `flutter-deploy` on Linux or Windows.
**Expected:** The prerequisite check table shows "Xcode CLI Tools — skipped — macOS only" (or Arabic equivalent), and the iOS platform detection path (`isIosAvailable()`) returns false.
**Why human:** Current machine is macOS (`darwin`); the `macOsOnly && !isMac` branch cannot be exercised here. The code is verified by inspection but should be confirmed on an actual non-macOS host.

---

### Gaps Summary

None. All must-haves verified.

---

## Summary

Phase 1 achieves its goal: **"The CLI boots, checks its environment, manages projects, and speaks to the user in their chosen language."**

Every must-have truth from all three PLANs is satisfied by real, substantive code. All key links are wired — no orphaned modules. All 10 requirement IDs (FOUND-01 through FOUND-04, PROJ-01 through PROJ-06) are fully satisfied with implementation evidence. The TypeScript compiler validates the entire codebase with zero errors. The built binary responds correctly to `--help`, `--version`, `--no-color`, and subcommand help outputs.

The only outstanding items are four human verification tests that require interactive TTY sessions or non-macOS hardware — none of these block goal achievement, as the code paths are verified by inspection to be correct and complete.

---

_Verified: 2026-02-24_
_Verifier: Claude (gsd-verifier)_
