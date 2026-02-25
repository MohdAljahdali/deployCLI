# Phase 1: Foundation - Research

**Researched:** 2026-02-23
**Domain:** Node.js TypeScript CLI scaffold — i18n, project config management, prerequisite checks, first-run UX
**Confidence:** HIGH — core stack verified via Context7 (typesafe-i18n, commander, tsup), prior project STACK/ARCHITECTURE research, and official docs. Specific behavioral patterns verified via WebSearch with source corroboration.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Project Management
- User selects project from a list every time the CLI runs (even with one project)
- Adding a project requires: name + path (validated that pubspec.yaml exists at path)
- Projects stored centrally at `~/.flutter-deploy/{projectName}.json` (not inside the Flutter project)
- User can delete a project with confirmation (deletes config only, not the Flutter project)
- User can edit project settings (name, path, store URLs) from a menu
- Project list shows: name + version + last deploy time (e.g., "MyApp (1.2.3+45) — last deployed: 2d ago")
- If stored path no longer exists (project moved), warn and ask for updated path
- Per-project config stores: project path, store URLs (App Store Connect, Play Console), screenshot screens, last bump preference, last deployed commit SHA, iOS uploader preference
- Store URLs are per-project (each app has its own App Store/Play Console links)
- `flutter-deploy projects` command for direct access (add, list, remove, edit)
- Project management also available in TUI main menu
- `--project <name>` flag on any command to skip project selection prompt

#### Language Switching
- First run asks for language (English default until user chooses)
- Language is a global setting (same for all projects), stored in `~/.flutter-deploy/global.json`
- User can switch language from TUI settings menu OR `flutter-deploy config --lang ar`
- English is the default; first language prompt appears in English
- External tool errors (flutter, xcrun, fastlane) stay in English; our wrapper messages appear in the user's chosen language
- Future: support additional languages beyond AR/EN (architecture should accommodate via typesafe-i18n)

#### Prerequisite Checks
- Checks run at every CLI startup
- Checks: flutter, git, xcrun (macOS only), adb, fastlane — existence + version displayed
- Results shown as a status table (each tool: ✓/✗ + version number)
- If a tool is missing: show clear error explaining what's missing and how to install it
- flutter and git are mandatory — CLI won't proceed without them
- xcrun missing on non-macOS: iOS options disabled with macOS-required warning
- Other missing tools (adb, fastlane): warn but allow CLI to continue, disable related features
- Does NOT run flutter doctor or check Android SDK — leaves that to Flutter itself

#### First-Run Experience
- First run (no projects): friendly welcome message with emoji (e.g., "🚀 Welcome! Let's get your Flutter app ready to ship.")
- Asks language preference first, then asks to add first project
- After adding first project: shows summary (project name, version, tool status table), then main menu
- If user runs a direct command (e.g., `flutter-deploy beta`) without any projects: tells them to add a project first

#### Color Theme
- Unified color theme: one primary color (e.g., blue/cyan) + standard semantic colors (green=success, red=error, yellow=warning)
- `--no-color` flag to disable all colors (auto-detected in CI environments)
- Colors applied consistently across all output: headers, prompts, status messages, table borders

#### Header Box
- Shown every time the CLI runs (both TUI and direct commands)
- Displays: tool name + active project name + current version (e.g., "Flutter Deploy — MyApp (1.2.3+45)")
- Uses boxen for bordered display

### Claude's Discretion
- Exact primary color choice for the theme
- Status table formatting details
- Welcome message exact wording (friendly + emoji style established)
- Config file internal structure details
- Error message remediation text specifics

### Deferred Ideas (OUT OF SCOPE)
- Support additional languages beyond Arabic/English — future version (architecture via typesafe-i18n supports this)
- Project templates or presets — not in scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| FOUND-01 | CLI initializes with prerequisite checks (flutter, git, xcrun on macOS, adb, fastlane) and shows actionable error if missing | `execa('which', [tool])` or `execa(tool, ['--version'])` pattern; check exit code; display version via `--version` flag; status table via chalk + custom formatting |
| FOUND-02 | CLI detects macOS vs non-macOS and disables iOS options with clear warning on non-macOS | `process.platform === 'darwin'` check; if xcrun check fails on non-macOS, surface `macOS required` warning; iOS commands skip or display disabled status |
| FOUND-03 | User can switch CLI language between Arabic and English at any time | typesafe-i18n `i18nObject(locale)` pattern; locale stored in `~/.flutter-deploy/global.json`; reinitialize `L` at startup by reading stored locale |
| FOUND-04 | All user-facing text (menus, prompts, errors, success messages) available in both Arabic and English | typesafe-i18n base locale `en`, second locale `ar`; generator produces `i18n-types.ts`; all strings typed and checked at compile time; missing keys are compile errors |
| PROJ-01 | User can add a new Flutter project by providing its path and a name | `@inquirer/prompts` `input` prompt for name and path; validate `pubspec.yaml` exists at path using `fs-extra.pathExists`; write new config file via `fs-extra.outputJson` |
| PROJ-02 | User can list all saved projects and switch between them | `fs-extra.readdir` on `~/.flutter-deploy/`; filter `*.json` excluding `global.json`; read each config to get name+version+lastDeployedAt; render with `@inquirer/prompts select` |
| PROJ-03 | Each project has its own JSON config file stored at `~/.flutter-deploy/{projectName}.json` | `fs-extra.outputJson` to `~/.flutter-deploy/{name}.json`; `fs-extra.ensureDir` for first-time dir creation |
| PROJ-04 | Per-project config stores: project path, store URLs, screenshot screens, last bump preference, last deployed commit SHA, iOS uploader preference, language preference | TypeScript interface `ProjectConfig`; all fields typed; written and read via `fs-extra.readJson` / `outputJson` |
| PROJ-05 | User can configure App Store Connect and Google Play Console URLs per project | `@inquirer/prompts input` prompts in project edit flow; stored as `appStoreUrl` and `playConsoleUrl` string fields in project config |
| PROJ-06 | API keys resolve from environment variables first, fall back to per-project config | `loadConfig()` merges: `process.env.APP_STORE_KEY_ID ?? stored.appStoreKeyId`; pattern applies to all credential fields |
</phase_requirements>

---

## Summary

Phase 1 builds the skeleton that all future phases run inside. It is not glamorous but it is load-bearing: every subsequent command assumes a valid project context, a known locale, and a confirmed tool environment. Getting these three pillars right in Phase 1 means later phases only need to import and use — they never need to re-solve project selection, language loading, or prerequisite validation.

The technical work divides into four tracks that can be implemented in parallel after the TypeScript project scaffolding is done: (1) the project config system using `fs-extra` with a typed `ProjectConfig` interface, (2) the i18n system using `typesafe-i18n` generator with `en` as base locale and `ar` as the second locale, (3) the prerequisite checker running at startup via `execa`, and (4) the first-run experience and header box using `@inquirer/prompts`, `chalk`, and `boxen`. The TUI shell (Commander program with `--project` flag and `preAction` hook) ties everything together.

The main complexity is in the initialization sequence: the CLI must determine language before it can display anything, must check prerequisites before it can proceed, and must select a project before it can run any command. This ordering must be encoded as a startup pipeline, not scattered across individual commands. The `preAction` hook in Commander is the natural home for prerequisite checks and project selection.

**Primary recommendation:** Build the startup pipeline first (`src/startup.ts`) that runs language load → prerequisite check → project selection in that order, called from `preAction` on every command. Everything else in Phase 1 is a building block for that pipeline.

---

## Standard Stack

### Core (from prior project research — all confirmed)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| TypeScript | ~5.8 | Type safety | Production standard; catches config schema errors at compile time |
| tsup | ^8.5.1 | Build/bundle | Handles shebang auto-injection; bundles ESM-only deps (chalk, ora, boxen) into CJS; zero-config |
| tsx | ^4.21.0 | Dev runner | `tsx src/index.ts` for development without build step |
| commander | ^14.0.3 | CLI argument parsing | Industry standard; `preAction` hook for startup pipeline; `addCommand()` for modular structure |
| @inquirer/prompts | ^8.3.0 | Interactive prompts | `select`, `input`, `confirm` for project selection, first-run, language picker |
| chalk | ^5.6.2 | Terminal colors | Auto-detects color support; respects `NO_COLOR` and `FORCE_COLOR` env vars; `--no-color` flag handled via `chalk.level = 0` |
| ora | ^9.3.0 | Spinners | Used for prerequisite check progress in Phase 1 |
| boxen | ^8.0.1 | Header box | Bordered display for the always-visible header |
| fs-extra | ^11.3.3 | Config I/O | `readJson`, `outputJson`, `ensureDir`, `pathExists` for project config management |
| typesafe-i18n | ^5.27.1 | Bilingual i18n | Type-safe key lookup; missing translation keys are compile errors; ~1kb runtime; no adapter needed for CLI (use `i18nObject` pattern) |
| js-yaml | ^4.1.0 | pubspec.yaml parsing | Required to read version from pubspec.yaml during project add (to display initial version); never use regex on YAML |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| execa | ^9.6.1 | Prerequisite tool execution | Run `flutter --version`, `git --version`, etc. during startup checks |
| semver | ^7.7.4 | Version parsing | Parse version string extracted from pubspec.yaml for display in project list and header |

### Installation

```bash
# Runtime dependencies
npm install commander @inquirer/prompts chalk ora boxen execa fs-extra typesafe-i18n js-yaml semver

# Dev dependencies
npm install -D typescript tsx tsup vitest prettier eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser @types/node
```

---

## Architecture Patterns

### Recommended Project Structure for Phase 1

```
flutter-deploy/
├── bin/
│   └── flutter-deploy          # Shebang line: #!/usr/bin/env node → points to dist/index.js
├── src/
│   ├── index.ts                # Commander setup, global options, command registration, parseAsync
│   ├── startup.ts              # Startup pipeline: loadLocale → runChecks → selectProject
│   ├── commands/
│   │   └── projects.ts         # `flutter-deploy projects` command (add, list, remove, edit)
│   ├── ui/
│   │   ├── header.ts           # boxen + chalk header box
│   │   ├── prompts.ts          # Reusable prompt helpers (language select, project select, add project wizard)
│   │   └── table.ts            # Prerequisite status table formatter
│   ├── utils/
│   │   ├── config.ts           # ProjectConfig load/save/validate; global.json read/write
│   │   ├── checks.ts           # Prerequisite check runner (flutter, git, xcrun, adb, fastlane)
│   │   └── pubspec.ts          # Read version from pubspec.yaml using js-yaml (for project add)
│   ├── i18n/
│   │   ├── en/
│   │   │   └── index.ts        # English base locale (ALL keys defined here)
│   │   └── ar/
│   │       └── index.ts        # Arabic translations (must match ALL en keys)
│   └── types/
│       ├── config.ts           # ProjectConfig, GlobalConfig interfaces
│       └── checks.ts           # CheckResult, CheckStatus interfaces
├── dist/                       # tsup output (gitignored)
├── package.json
├── tsconfig.json
├── tsup.config.ts
└── .typesafe-i18n.json         # typesafe-i18n generator config
```

### Pattern 1: Startup Pipeline via Commander `preAction`

**What:** A single `startup()` function runs before every command action. It: (1) loads the locale from `global.json`, (2) runs prerequisite checks, (3) selects or resolves the active project. Each step can short-circuit with a clear error.

**When to use:** Every command invocation, via `program.hook('preAction', ...)`.

**Example:**
```typescript
// src/index.ts
import { Command } from 'commander';
import { startup } from './startup.js';

const program = new Command();

program
  .name('flutter-deploy')
  .option('--project <name>', 'Skip project selection prompt')
  .option('--no-color', 'Disable colors')
  .hook('preAction', async (thisCommand) => {
    await startup(thisCommand.opts());
  });

// register subcommands
program.addCommand(makeProjectsCommand());

await program.parseAsync(process.argv);
```

```typescript
// src/startup.ts
import chalk from 'chalk';
import { loadGlobalConfig } from './utils/config.js';
import { initLocale } from './i18n/loader.js';
import { runPrerequisiteChecks } from './utils/checks.js';
import { selectProject } from './ui/prompts.js';
import { showHeader } from './ui/header.js';

export interface StartupOptions {
  project?: string;
  color: boolean;
}

export async function startup(opts: StartupOptions): Promise<void> {
  // Step 1: disable color if --no-color or CI
  if (!opts.color) chalk.level = 0;

  // Step 2: load language (falls back to 'en' on first run)
  const global = await loadGlobalConfig();
  initLocale(global.language ?? 'en');

  // Step 3: show header (requires locale to be loaded)
  await showHeader();

  // Step 4: run prerequisite checks — exits if flutter or git missing
  await runPrerequisiteChecks();

  // Step 5: select project (uses --project flag or prompts)
  await selectProject(opts.project);
}
```

**Source:** Context7 `/tj/commander.js` — `hook('preAction', ...)` pattern (HIGH confidence)

### Pattern 2: typesafe-i18n Without an Adapter (CLI Pattern)

**What:** CLI tools do not use a framework adapter (Svelte/React/Vue). Use the base `i18nObject(locale)` function to get a typed translation accessor. Store the active `L` in a module-level singleton and re-export it. This gives any file in the codebase access to typed translations by importing `{ L }` from a single location.

**Why no adapter:** The framework adapters (svelte-store, React context) provide reactive updates. A CLI has no UI reactivity — the locale is set once at startup and never changes mid-run. The no-adapter approach is simpler and smaller.

**Example:**
```typescript
// src/i18n/loader.ts — module-level singleton
import { loadAllLocales } from './i18n-util.sync.js';
import { i18nObject } from './i18n-util.js';
import type { Locales } from './i18n-types.js';

// Load all locale data at startup (synchronous, small bundle)
loadAllLocales();

// Singleton — re-initialized if language switches
let _L = i18nObject('en' as Locales);

export function initLocale(locale: Locales): void {
  _L = i18nObject(locale);
}

export function getL() {
  return _L;
}

// Convenience: re-export as L for short usage
export { _L as L };
```

```typescript
// src/i18n/en/index.ts — base locale (ALL keys must exist here)
import type { BaseTranslation } from '../i18n-types';

const en: BaseTranslation = {
  welcome: '🚀 Welcome! Let\'s get your Flutter app ready to ship.',
  addFirstProject: 'Add your first project to get started.',
  selectProject: 'Select a project:',
  projectAdded: 'Project {name:string} added successfully.',
  checks: {
    flutter: 'Flutter SDK',
    git: 'Git',
    xcrun: 'Xcode CLI Tools',
    adb: 'Android Debug Bridge (adb)',
    fastlane: 'fastlane',
    missing: '{tool:string} is not installed. Install it with: {installCmd:string}',
    mandatoryMissing: '{tool:string} is required. The CLI cannot continue without it.',
    iosDisabled: 'iOS features are disabled (macOS required).',
  },
  // ... all other keys
};

export default en;
```

```typescript
// src/i18n/ar/index.ts — Arabic locale (must implement ALL keys from BaseTranslation)
import type { Translation } from '../i18n-types';

const ar: Translation = {
  welcome: '🚀 مرحباً! لنجهّز تطبيقك للنشر.',
  addFirstProject: 'أضف مشروعك الأول للبدء.',
  selectProject: 'اختر مشروعاً:',
  projectAdded: 'تمت إضافة المشروع {name:string} بنجاح.',
  checks: {
    flutter: 'Flutter SDK',
    git: 'Git',
    xcrun: 'أدوات سطر أوامر Xcode',
    adb: 'Android Debug Bridge (adb)',
    fastlane: 'fastlane',
    missing: '{tool:string} غير مثبت. ثبّته باستخدام: {installCmd:string}',
    mandatoryMissing: '{tool:string} مطلوب. لا يمكن للـ CLI المتابعة بدونه.',
    iosDisabled: 'ميزات iOS معطّلة (يتطلب macOS).',
  },
};

export default ar;
```

**Source:** Context7 `/ivanhofer/typesafe-i18n` — `loadAllLocales`, `i18nObject`, `BaseTranslation`, `Translation` types (HIGH confidence)

**Important:** The `L` export is a snapshot of the i18nObject at init time. If the language is changed mid-run (e.g., user switches in settings menu), call `initLocale(newLocale)` to update `_L`. Because `L` was exported by value, callers must import `getL()` or re-import `L` after switching — **do not hold a cached reference to `L` across language switches**. The safest pattern is to call `getL()` at the call site rather than destructuring `L` at import time.

### Pattern 3: Project Config Load/Save with Typed Interface

**What:** One module owns all JSON file operations for project configs. The `ProjectConfig` TypeScript interface defines the exact shape. `fs-extra.outputJson` handles directory creation. Config is loaded once per command invocation, passed as a parameter — never re-loaded inside utility functions.

**Example:**
```typescript
// src/types/config.ts
export interface ProjectConfig {
  name: string;
  path: string;                        // absolute path to Flutter project root
  appStoreUrl?: string;
  playConsoleUrl?: string;
  screenshotScreens: string[];
  lastBumpPreference?: 'build' | 'patch' | 'minor' | 'major';
  lastDeployedCommitSha?: string;
  iosUploader: 'altool' | 'fastlane';
  // API credentials (stored only as fallback — env vars take priority)
  appStoreKeyId?: string;
  appStoreIssuerId?: string;
  googlePlayKeyPath?: string;
}

export interface GlobalConfig {
  language: 'en' | 'ar';
}
```

```typescript
// src/utils/config.ts
import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import type { ProjectConfig, GlobalConfig } from '../types/config.js';

const CONFIG_DIR = path.join(os.homedir(), '.flutter-deploy');
const GLOBAL_CONFIG_PATH = path.join(CONFIG_DIR, 'global.json');

function projectConfigPath(name: string): string {
  return path.join(CONFIG_DIR, `${name}.json`);
}

export async function loadGlobalConfig(): Promise<GlobalConfig> {
  await fs.ensureDir(CONFIG_DIR);
  if (!(await fs.pathExists(GLOBAL_CONFIG_PATH))) {
    return { language: 'en' }; // first-run default
  }
  return fs.readJson(GLOBAL_CONFIG_PATH) as Promise<GlobalConfig>;
}

export async function saveGlobalConfig(config: GlobalConfig): Promise<void> {
  await fs.outputJson(GLOBAL_CONFIG_PATH, config, { spaces: 2 });
}

export async function loadProjectConfig(name: string): Promise<ProjectConfig> {
  const filePath = projectConfigPath(name);
  const stored: ProjectConfig = await fs.readJson(filePath);
  // Env vars always win over stored config
  return {
    ...stored,
    appStoreKeyId: process.env.APP_STORE_KEY_ID ?? stored.appStoreKeyId,
    appStoreIssuerId: process.env.APP_STORE_ISSUER_ID ?? stored.appStoreIssuerId,
    googlePlayKeyPath: process.env.GOOGLE_PLAY_KEY_PATH ?? stored.googlePlayKeyPath,
  };
}

export async function saveProjectConfig(config: ProjectConfig): Promise<void> {
  // Write to temp file first, then rename — prevents corruption on interrupted write
  const filePath = projectConfigPath(config.name);
  const tmpPath = filePath + '.tmp';
  await fs.outputJson(tmpPath, config, { spaces: 2 });
  await fs.rename(tmpPath, filePath);
}

export async function listProjectNames(): Promise<string[]> {
  await fs.ensureDir(CONFIG_DIR);
  const files = await fs.readdir(CONFIG_DIR);
  return files
    .filter(f => f.endsWith('.json') && f !== 'global.json')
    .map(f => f.replace('.json', ''));
}
```

**Source:** Context7 `/jprichardson/node-fs-extra` — `readJson`, `outputJson`, `ensureDir`, `pathExists` (HIGH confidence)

### Pattern 4: Prerequisite Checks with Version Display

**What:** For each tool, attempt `execa(tool, ['--version'])`. Parse stdout for the version string. Categorize result as PASS/WARN/FAIL based on tool criticality and platform. Collect all results, then display as a status table. Only exit the process for FAIL (flutter or git missing).

**Example:**
```typescript
// src/utils/checks.ts
import { execa } from 'execa';

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skip';

export interface CheckResult {
  tool: string;
  status: CheckStatus;
  version?: string;
  message?: string;
}

interface ToolSpec {
  name: string;
  binary: string;
  versionFlag: string;
  mandatory: boolean;
  macOsOnly: boolean;
  installHint: string;
}

const TOOLS: ToolSpec[] = [
  { name: 'Flutter', binary: 'flutter', versionFlag: '--version', mandatory: true, macOsOnly: false, installHint: 'https://flutter.dev/docs/get-started/install' },
  { name: 'Git', binary: 'git', versionFlag: '--version', mandatory: true, macOsOnly: false, installHint: 'https://git-scm.com/downloads' },
  { name: 'xcrun (Xcode CLI Tools)', binary: 'xcrun', versionFlag: '--version', mandatory: false, macOsOnly: true, installHint: 'xcode-select --install' },
  { name: 'adb', binary: 'adb', versionFlag: '--version', mandatory: false, macOsOnly: false, installHint: 'Install Android SDK Platform-Tools' },
  { name: 'fastlane', binary: 'fastlane', versionFlag: '--version', mandatory: false, macOsOnly: false, installHint: 'gem install fastlane' },
];

export async function runPrerequisiteChecks(): Promise<CheckResult[]> {
  const isMac = process.platform === 'darwin';
  const results: CheckResult[] = [];

  for (const tool of TOOLS) {
    if (tool.macOsOnly && !isMac) {
      results.push({ tool: tool.name, status: 'skip', message: 'macOS only' });
      continue;
    }

    try {
      const { stdout } = await execa(tool.binary, [tool.versionFlag]);
      const versionMatch = stdout.match(/\d+\.\d+[\.\d]*/);
      results.push({ tool: tool.name, status: 'pass', version: versionMatch?.[0] ?? 'installed' });
    } catch {
      if (tool.mandatory) {
        results.push({ tool: tool.name, status: 'fail', message: tool.installHint });
      } else {
        results.push({ tool: tool.name, status: 'warn', message: tool.installHint });
      }
    }
  }

  return results;
}
```

**Source:** Context7 `/sindresorhus/execa` (HIGH confidence); `process.platform` official Node.js docs (HIGH confidence)

**Note on xcrun version:** `xcrun --version` outputs to stderr on some Xcode versions. Use `{ all: true }` option in execa and check both stdout and stderr if the primary check fails.

### Pattern 5: Boxen Header Box

**What:** Displayed at every CLI startup before any other output. Shows tool name + active project name + version. Uses boxen for the border and chalk for colors.

**Example:**
```typescript
// src/ui/header.ts
import boxen from 'boxen';
import chalk from 'chalk';

export function renderHeader(projectName?: string, version?: string): string {
  const primary = chalk.cyan;
  const dim = chalk.dim;

  const title = primary.bold('Flutter Deploy');
  const project = projectName
    ? `  ${dim('Project:')} ${chalk.white(projectName)} ${dim(version ? `(${version})` : '')}`
    : dim('  No project selected');

  return boxen(`${title}\n${project}`, {
    padding: 1,
    margin: { top: 0, bottom: 1, left: 0, right: 0 },
    borderStyle: 'round',
    borderColor: 'cyan',
  });
}

export function showHeader(projectName?: string, version?: string): void {
  console.log(renderHeader(projectName, version));
}
```

**Source:** Context7 `/sindresorhus/boxen-cli` — border styles, colors (MEDIUM confidence — Context7 has limited snippets for boxen npm package, but API is stable and well-documented on npm)

### Pattern 6: First-Run Detection

**What:** Check if `~/.flutter-deploy/global.json` exists. If it does not, this is a first run. Show the welcome message in English (before locale is known), then run the language selection prompt, then guide the user through adding their first project.

**Example:**
```typescript
// src/startup.ts (first-run branch)
export async function startup(opts: StartupOptions): Promise<void> {
  if (!opts.color) chalk.level = 0;

  const isFirstRun = !(await fs.pathExists(GLOBAL_CONFIG_PATH));

  if (isFirstRun) {
    await runFirstRunWizard();
    return; // wizard ends with entering main menu
  }

  const global = await loadGlobalConfig();
  initLocale(global.language ?? 'en');
  showHeader(/* active project info loaded below */);
  await runPrerequisiteChecks();
  await selectOrResolveProject(opts.project);
}
```

### Anti-Patterns to Avoid

- **Loading config multiple times per command:** Config is loaded once in the startup pipeline and passed as a parameter to all utility functions. Utilities never call `loadProjectConfig()` themselves.
- **Storing `L` as a module-level const import across language switches:** Import `getL()` at call sites, not `L` at import time, if language switching is a concern in that module.
- **Calling `execa` inside `ui/` modules:** All shell execution lives in `utils/`. The UI layer only renders.
- **Writing global config path without `ensureDir`:** First-run state has no `~/.flutter-deploy/` directory. Always call `fs.ensureDir(CONFIG_DIR)` before any read or write.
- **Skipping the temp-file-rename pattern for config writes:** Write to `.tmp` then `rename()` to prevent truncated JSON on power loss or Ctrl-C.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Bilingual type-safe string lookup | Custom JSON loader + string interpolation | typesafe-i18n generator | Missing keys caught at compile time; parametric types prevent runtime format errors |
| Terminal color detection and CI auto-disabling | Manual `process.env` checks for `NO_COLOR`, `FORCE_COLOR`, `CI` | chalk (built-in via `supports-color`) | chalk auto-detects CI, TTY, level 0/1/2/3; respects `NO_COLOR` (no-color.org standard) and `FORCE_COLOR`; `--no-color` flag maps to `chalk.level = 0` |
| Prerequisite tool existence check | Manual `fs.access` on PATH directories | `execa(tool, ['--version'])` and catch | Execa handles cross-platform PATH resolution, Windows PATHEXT, and gives version output in one call |
| Config directory bootstrap | Manual `fs.mkdir` with error handling | `fs.ensureDir()` from fs-extra | Idempotent; no "already exists" errors; handles recursive creation |
| JSON config read/write | Manual `JSON.parse(fs.readFileSync(...))` | `fs.readJson` / `fs.outputJson` from fs-extra | Error handling, directory creation, pretty-print in one call |
| YAML parsing for pubspec.yaml | Regex on `version:` line | `js-yaml` | Handles comments, anchors, multi-doc YAML; avoids the build-number `+` regex edge case |
| Version string comparison | Manual string split + parseInt | semver | Handles edge cases in semver parsing that manual splits miss |
| Terminal bordered box | Manual `─┐` ASCII drawing | boxen | Handles terminal width, padding, margin, border styles consistently cross-platform |

**Key insight:** Phase 1 is almost entirely "plumbing" that other libraries solve better. The value is in wiring them correctly, not in building alternatives.

---

## Common Pitfalls

### Pitfall 1: i18n Key Mutation After Export

**What goes wrong:** The pattern `export { _L as L }` exports the current value of `_L`. After calling `initLocale('ar')` which reassigns `_L`, any module that already imported `L` (by destructuring or direct reference) still holds the old English translator object. The language switch has no effect on those modules.

**Why it happens:** JavaScript exports are live bindings for `export let`, but `export { _L as L }` when `_L` is module-local is not a live binding in the same way. Reassigning `_L` does not update the named export `L` in consuming modules.

**How to avoid:** Export a `getL()` function that returns `_L` at call time. All consuming modules call `getL()` when they need translations, not at import time. This is the safest pattern for a CLI where language may change.

```typescript
// CORRECT
export function getL() { return _L; }

// In any module:
import { getL } from '../i18n/loader.js';
// ...
console.log(getL().welcome()); // always uses current locale
```

**Warning signs:** Arabic is selected by user, but output still appears in English; only works on first-run language.

### Pitfall 2: `xcrun --version` Exits Non-Zero on Some Xcode Versions

**What goes wrong:** On some macOS configurations, `xcrun --version` exits with code 1 and prints to stderr, causing the check to incorrectly mark xcrun as missing. The tool is actually installed; the `--version` flag just behaves unexpectedly.

**Why it happens:** `xcrun` version behavior changed across Xcode releases. Using `xcrun --version` is unreliable as an existence check.

**How to avoid:** Use `xcrun --find xcodebuild` instead to verify Xcode CLI tools. It exits 0 and prints a path if installed, exits non-zero if not. Alternatively, try `xcode-select -p` which returns the active Xcode path.

```typescript
// PREFERRED for xcrun check
await execa('xcode-select', ['-p']); // exits 0 if CLI tools installed
```

**Warning signs:** Status table shows xcrun as missing on a Mac that has Xcode CLI tools installed.

### Pitfall 3: Project Name Sanitization for File Paths

**What goes wrong:** A project named `My App/Prod` or `../../../etc` creates a config file at an unexpected or dangerous path. Even benign names with spaces create files like `My App.json` which can cause issues with shell expansion in some contexts.

**Why it happens:** User input flows directly to the file path without sanitization.

**How to avoid:** Sanitize the project name before using it as a filename: strip path separators, replace spaces with hyphens or underscores, enforce `[a-zA-Z0-9_-]` only. Display name and filename can differ — store the original display name inside the JSON.

```typescript
function toFileName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-');
}
// "My App" → "my-app.json", display name inside JSON is "My App"
```

**Warning signs:** Config file not found when loading project; path traversal with `..` in names.

### Pitfall 4: typesafe-i18n Generator Not Run After Adding New Keys

**What goes wrong:** Developer adds a new key to `src/i18n/en/index.ts` but does not regenerate the types. TypeScript does not catch the missing Arabic translation. At runtime, the Arabic locale object lacks the key and `getL().newKey()` throws or returns undefined.

**Why it happens:** The typesafe-i18n generator is a build step, not automatic at TypeScript compilation time.

**How to avoid:** Add generator to `package.json` scripts: `"i18n:generate": "typesafe-i18n"`. Wire it into `prebuild` and as a watch script during development. The generator produces `i18n-types.ts` which makes Arabic's missing key a compile error once regenerated.

```json
{
  "scripts": {
    "dev": "concurrently \"tsx watch src/index.ts\" \"typesafe-i18n\"",
    "prebuild": "typesafe-i18n",
    "build": "tsup"
  }
}
```

**Warning signs:** Adding a key to `en/index.ts` but TypeScript not reporting an error in `ar/index.ts` — means types are stale.

### Pitfall 5: `fs-extra.outputJson` Is Not Atomic

**What goes wrong:** If the process is killed (Ctrl-C, power loss, OOM) during `outputJson`, the resulting file may be truncated or empty. On next startup, `readJson` throws a JSON parse error, and the user loses their project config.

**Why it happens:** `outputJson` writes directly to the target path. There is no temp-file-plus-rename atomic pattern built in.

**How to avoid:** Write config via temp file + `fs.rename()`:
```typescript
const tmpPath = filePath + '.tmp';
await fs.outputJson(tmpPath, config, { spaces: 2 });
await fs.rename(tmpPath, filePath);
```
`fs.rename` is atomic on POSIX filesystems when source and destination are on the same filesystem (same directory — always true here since both are in `~/.flutter-deploy/`).

**Warning signs:** Corrupted JSON in `~/.flutter-deploy/` after a crash; startup parse error.

### Pitfall 6: No Projects Registered When User Runs a Direct Command

**What goes wrong:** User installs the CLI and immediately runs `flutter-deploy beta` without having added a project. The startup pipeline tries to resolve a project but finds none. Without explicit handling, the error is cryptic.

**Why it happens:** Direct commands bypass the first-run wizard. The wizard only runs when `global.json` is absent — after the first run it is present, even if no projects were added.

**How to avoid:** In `selectOrResolveProject()`, check `listProjectNames()`. If the result is empty and the user is not in the first-run wizard, display a friendly message and guide them to `flutter-deploy projects add`.

```typescript
const names = await listProjectNames();
if (names.length === 0) {
  console.log(getL().noProjectsRegistered());
  console.log(getL().addProjectHint()); // "Run: flutter-deploy projects add"
  process.exit(1);
}
```

---

## Code Examples

Verified patterns from Context7 and official docs:

### typesafe-i18n Generator Config (`.typesafe-i18n.json`)

```json
{
  "$schema": "https://unpkg.com/typesafe-i18n@5.27.1/schema/typesafe-i18n.json",
  "baseLocale": "en",
  "outputPath": "./src/i18n/",
  "outputFormat": "TypeScript",
  "esmImports": false
}
```

Source: Context7 `/ivanhofer/typesafe-i18n` — generator config options (HIGH confidence)

### Commander `preAction` Hook for Startup Pipeline

```typescript
// Source: Context7 /tj/commander.js
program
  .hook('preAction', async (thisCommand, actionCommand) => {
    const opts = thisCommand.opts();
    await startup(opts);
  });
```

Source: Context7 `/tj/commander.js` — lifecycle hooks (HIGH confidence)

### Commander Default Action (No Subcommand = Show TUI Menu)

```typescript
// Source: Context7 /tj/commander.js — isDefault command pattern
program
  .command('menu', { isDefault: true, hidden: true })
  .description('Interactive TUI menu')
  .action(async () => {
    await showTUIMenu();
  });
```

The deprecated `.command('*')` syntax must not be used. The `isDefault: true` option is the current approach.

Source: Context7 `/tj/commander.js` — default command (HIGH confidence)

### tsup Config for CLI with Shebang

```typescript
// tsup.config.ts
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs'],          // CJS output for max compatibility with ESM-only deps bundled in
  splitting: false,
  sourcemap: false,
  clean: true,
  shims: true,              // Polyfill __dirname for ESM, import.meta.url for CJS
});
```

The shebang (`#!/usr/bin/env node`) goes at the top of `src/index.ts`. tsup detects it and automatically makes the output file executable (no `chmod +x` needed).

Source: Context7 `/websites/tsup_egoist_dev` — shebang auto-detection, CJS format, shims (HIGH confidence)

**Important:** `dts: true` in tsup config will break on the shebang line (known issue in tsup/issues#910). Do not generate declaration files for the CLI entry point. Types are used only during development via `tsx`.

### typesafe-i18n Synchronous Locale Loading (CLI pattern)

```typescript
// Source: Context7 /ivanhofer/typesafe-i18n — loadAllLocales sync
import { loadAllLocales } from './i18n/i18n-util.sync.js';
import { i18nObject } from './i18n/i18n-util.js';
import type { Locales } from './i18n-types.js';

loadAllLocales(); // synchronous — safe at CLI startup

const L = i18nObject('en' as Locales);
```

Source: Context7 `/ivanhofer/typesafe-i18n` — `loadAllLocales` sync, `i18nObject` (HIGH confidence)

### Chalk Color Disabling for `--no-color` and CI

```typescript
// Source: chalk GitHub — level property
import chalk from 'chalk';

// Commander parses --no-color as opts().color === false (note: double negative)
if (!opts.color || process.env.NO_COLOR) {
  chalk.level = 0; // 0 = no colors
}
```

chalk auto-detects `NO_COLOR` env var and TTY state. Explicit `chalk.level = 0` is the override for `--no-color` flag. `FORCE_COLOR=1/2/3` is respected automatically.

Source: chalk npm README / supports-color GitHub (HIGH confidence)

### pubspec.yaml Version Read Using js-yaml

```typescript
// src/utils/pubspec.ts
import * as fs from 'fs-extra';
import * as yaml from 'js-yaml';

interface PubspecDoc {
  name: string;
  version?: string;
}

export async function readPubspecVersion(projectPath: string): Promise<{ version: string; buildNumber: string } | null> {
  const pubspecPath = `${projectPath}/pubspec.yaml`;
  if (!(await fs.pathExists(pubspecPath))) return null;

  const content = await fs.readFile(pubspecPath, 'utf-8');
  const doc = yaml.load(content) as PubspecDoc;

  if (!doc.version) return null;

  const [version, buildNumber = '0'] = doc.version.split('+');
  return { version, buildNumber };
}
```

Source: Prior project research PITFALLS.md — YAML parser required (HIGH confidence); js-yaml npm package

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `typesafe-i18n` with framework adapter even for Node scripts | No adapter; use `i18nObject(locale)` and `loadAllLocales()` directly | Always correct for Node.js; adapters are for UI reactivity | Simpler setup, smaller bundle, no reactive overhead |
| `command('*')` default command in Commander | `command('name', { isDefault: true })` | Commander v9+ | Old syntax deprecated; `isDefault` is the canonical way |
| `ts-node` for development running | `tsx` | 2023 | tsx is faster, handles ESM-only deps correctly, no tsconfig edge cases |
| `chalk.enabled = false` to disable colors | `chalk.level = 0` | chalk v4+ | `enabled` property removed; `level` is the correct toggle |
| `execa` template literal `$` for simple checks | `execa(binary, [args])` array form | Both valid; prefer array form | Array form is safer (no injection), explicit, and testable |

**Deprecated/outdated:**
- `chalk@5.6.1`: Malicious version. Hard-pin to `^5.6.2`. Audit lockfiles from Sep 8, 2025 window.
- `ts-node`: Do not use for this project. `tsx` is the replacement.
- `configstore` package (mentioned in prior ARCHITECTURE.md as `utils/prefs.ts`): Can be replaced entirely by `fs-extra` reading/writing `~/.flutter-deploy/global.json`. No need for an additional dependency.

---

## Open Questions

1. **xcrun version detection reliability**
   - What we know: `xcrun --version` behaves inconsistently across Xcode versions
   - What's unclear: The exact command to reliably get xcrun/Xcode version in a single call
   - Recommendation: Use `xcode-select -p` for existence check and `xcodebuild -version` for version display; mark xcrun version as `N/A` if version extraction fails but existence is confirmed

2. **Arabic RTL in terminal**
   - What we know: typesafe-i18n provides correct Arabic strings; RTL rendering depends on the terminal emulator
   - What's unclear: Whether Windows Terminal (WSL users) renders Arabic RTL correctly at the time of Phase 1
   - Recommendation: Ship Arabic strings; document that RTL display quality depends on the user's terminal. Do not add RTL override characters at this stage — they cause issues in non-RTL-aware terminals.

3. **`--project` flag resolution order**
   - What we know: The flag allows skipping the project selection prompt
   - What's unclear: Should `--project <name>` do a case-insensitive lookup, or exact match?
   - Recommendation: Use case-insensitive match with normalization; provide a clear error listing available project names if the specified name is not found

4. **typesafe-i18n and tsup bundling**
   - What we know: typesafe-i18n generates files into `src/i18n/`; tsup bundles `src/index.ts`
   - What's unclear: Whether the generated sync loader (`i18n-util.sync.ts`) bundles correctly with tsup into CJS or requires special treatment
   - Recommendation: Test the bundle in Phase 1 with a minimal locale and fix any import path issues early. The `esmImports: false` setting in `.typesafe-i18n.json` should produce CJS-compatible imports.

---

## Sources

### Primary (HIGH confidence)
- Context7 `/ivanhofer/typesafe-i18n` — generator config options, `loadAllLocales`, `i18nObject`, `BaseTranslation`, `Translation` types, locale file structure
- Context7 `/tj/commander.js` — `hook('preAction')`, `isDefault` command, `parseAsync`, subcommand registration patterns
- Context7 `/websites/tsup_egoist_dev` — shebang auto-injection, CJS format, `shims` option, entry configuration
- Context7 `/jprichardson/node-fs-extra` — `readJson`, `outputJson`, `ensureDir`, `pathExists`, `readdir`
- Context7 `/sindresorhus/execa` — array arg execution, exit code handling
- Project prior research `/Users/mohd/Projects/deployCLI/.planning/research/STACK.md` — full stack with verified npm versions
- Project prior research `/Users/mohd/Projects/deployCLI/.planning/research/ARCHITECTURE.md` — project structure, patterns, anti-patterns
- Project prior research `/Users/mohd/Projects/deployCLI/.planning/research/PITFALLS.md` — pubspec YAML pitfall, config write corruption pattern

### Secondary (MEDIUM confidence)
- [chalk/supports-color GitHub](https://github.com/chalk/supports-color) — `NO_COLOR`, `FORCE_COLOR`, CI detection behavior
- [tsup/issues#910](https://github.com/egoist/tsup/issues/910) — DTS build fails with shebang line (don't use `dts: true` on CLI entry)
- [typesafe-i18n npm](https://www.npmjs.com/package/typesafe-i18n) — active maintenance, version 5.27.1 confirmed

### Tertiary (LOW confidence)
- WebSearch: xcrun version flag inconsistency — multiple Stack Overflow and community reports; validate with direct testing in Phase 1

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all versions verified from prior project research (npm registry 2026-02-23)
- Architecture patterns: HIGH — commander `preAction` verified via Context7; typesafe-i18n patterns verified via Context7; fs-extra patterns verified via Context7
- Pitfalls: HIGH for config corruption and i18n singleton (verified via official docs and language spec); MEDIUM for xcrun version detection (community reports, needs validation)

**Research date:** 2026-02-23
**Valid until:** 2026-03-23 (stable libraries; typesafe-i18n moves slowly; re-check if commander or tsup major version bumps)
