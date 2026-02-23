# Architecture Research

**Domain:** Node.js TypeScript CLI deployment tool
**Researched:** 2026-02-23
**Confidence:** HIGH — patterns verified against Context7 (commander.js), real-world CLI repositories (mobilecli, cli-typescript-starter), and official documentation

---

## Standard Architecture

### System Overview

```
┌────────────────────────────────────────────────────────────────────┐
│                         Entry Point Layer                           │
│                                                                     │
│   bin/flutter-deploy  →  src/index.ts  →  Commander program setup  │
│                                                                     │
├────────────────────────────────────────────────────────────────────┤
│                          Command Layer                              │
│                                                                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌─────────┐  │
│  │  beta    │ │ release  │ │   ios    │ │ android  │ │ version │  │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬────┘  │
│       │            │            │             │            │       │
│  ┌────┴────────────┴────────────┴─────────────┴────────────┘       │
│  │                                                                  │
│  ├──────────────┐ ┌───────────────┐                                 │
│  │ screenshots  │ │     bump      │                                 │
│  └──────────────┘ └───────────────┘                                 │
│                                                                     │
├────────────────────────────────────────────────────────────────────┤
│                           UI Layer                                  │
│                                                                     │
│  ┌─────────────┐  ┌─────────────┐  ┌────────────────────────────┐  │
│  │    menu     │  │   header    │  │         prompts            │  │
│  │ (@inquirer) │  │  (chalk/    │  │  (@inquirer/prompts forms) │  │
│  │             │  │   boxen)    │  │                            │  │
│  └─────────────┘  └─────────────┘  └────────────────────────────┘  │
│                                                                     │
├────────────────────────────────────────────────────────────────────┤
│                         Service / Util Layer                        │
│                                                                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌─────────┐  │
│  │  config  │ │  pubspec │ │   git    │ │  flutter │ │ upload  │  │
│  │ (fs-     │ │  (yaml   │ │ (execa/  │ │ (execa   │ │(xcrun / │  │
│  │  extra)  │ │  parse)  │ │  log)    │ │  build)  │ │ pilot)  │  │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └─────────┘  │
│                                                                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐                            │
│  │ version  │ │  prefs   │ │  checks  │                            │
│  │ (semver) │ │(configst │ │ (pre-run │                            │
│  │          │ │  ore)    │ │  guards) │                            │
│  └──────────┘ └──────────┘ └──────────┘                            │
│                                                                     │
├────────────────────────────────────────────────────────────────────┤
│                       Shell Execution Layer                         │
│                                                                     │
│           execa — wraps flutter, xcrun, adb, fastlane               │
│                   (array args, no shell injection)                  │
│                                                                     │
└────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Communicates With |
|-----------|----------------|-------------------|
| `src/index.ts` | Entry point. Registers all Commander subcommands, sets global options (--dry-run, --lang, --project). Parses argv. | All command modules |
| `src/commands/beta.ts` | Orchestrates a full beta deployment: loads config, bumps build number, builds app, uploads to TestFlight + Play Beta | config, pubspec, flutter, upload, git, ui/prompts |
| `src/commands/release.ts` | Same as beta but targets production stores | config, pubspec, flutter, upload, git, ui/prompts |
| `src/commands/ios.ts` | iOS-only build and upload | config, flutter, upload, ui/header |
| `src/commands/android.ts` | Android-only build and upload | config, flutter, upload, ui/header |
| `src/commands/screenshots.ts` | Capture screenshots from iOS Simulator / Android emulator | flutter, execa (xcrun simctl / adb), config |
| `src/commands/version.ts` | Read and display current version from pubspec.yaml | pubspec, ui/header |
| `src/commands/bump.ts` | Bump version (build/patch/minor/major), smart warning from conventional commits | pubspec, git, version, ui/prompts |
| `src/ui/menu.ts` | Interactive TUI navigation using @inquirer/prompts select | ui/header, all commands (calls them after selection) |
| `src/ui/header.ts` | Renders branded header box using boxen + chalk | i18n |
| `src/ui/prompts.ts` | Reusable prompt helpers (confirm deploy, pick platform, enter build note) | @inquirer/prompts, i18n |
| `src/utils/config.ts` | Loads, saves, validates per-project JSON config. Merges env vars over config values. | fs-extra, i18n |
| `src/utils/pubspec.ts` | Reads and writes pubspec.yaml: extracts name, version, build number | fs-extra (or yaml parser), version |
| `src/utils/version.ts` | Semver operations: parse, compare, inc (build/patch/minor/major) | semver |
| `src/utils/git.ts` | Reads git log for changelog generation (incremental, no duplicates), detects conventional commits for smart bump warnings | execa |
| `src/utils/flutter.ts` | Wraps `flutter build ipa` / `flutter build appbundle` / `flutter build apk`. Handles dry-run gating. | execa, config |
| `src/utils/upload.ts` | Uploads to TestFlight via xcrun altool (default) or Fastlane pilot (configurable). Uploads to Google Play via fastlane supply. | execa, config |
| `src/utils/prefs.ts` | Stores user-level preferences (preferred language, last project) using configstore or XDG-style JSON | fs-extra |
| `src/utils/checks.ts` | Pre-run guards: verify flutter, xcrun, adb, fastlane are installed. Verify env vars present. Fail fast with clear error. | execa, i18n |

---

## Recommended Project Structure

```
flutter-deploy/
├── bin/
│   └── flutter-deploy          # Shebang entry: #!/usr/bin/env node → dist/index.js
├── src/
│   ├── index.ts                # Commander setup, global options, command registration
│   ├── commands/
│   │   ├── beta.ts             # Deploy to beta channels (TestFlight + Play Beta)
│   │   ├── release.ts          # Deploy to production stores
│   │   ├── ios.ts              # iOS-only build + upload
│   │   ├── android.ts          # Android-only build + upload
│   │   ├── screenshots.ts      # Capture from simulators/emulators
│   │   ├── version.ts          # Read current version
│   │   └── bump.ts             # Bump version with smart warning
│   ├── ui/
│   │   ├── menu.ts             # Interactive TUI main menu
│   │   ├── header.ts           # Branded header renderer
│   │   └── prompts.ts          # Reusable prompt helpers
│   ├── utils/
│   │   ├── config.ts           # Per-project JSON config (load/save/validate)
│   │   ├── pubspec.ts          # pubspec.yaml read/write
│   │   ├── version.ts          # Semver operations
│   │   ├── git.ts              # Git log, changelog, conventional commits
│   │   ├── flutter.ts          # flutter build wrapper
│   │   ├── upload.ts           # xcrun altool / fastlane pilot / supply wrapper
│   │   ├── prefs.ts            # User preferences persistence
│   │   └── checks.ts           # Pre-run environment guards
│   ├── i18n/
│   │   ├── en/                 # English locale (base — typesafe-i18n derives types from this)
│   │   └── ar/                 # Arabic locale
│   └── types/
│       ├── config.ts           # ProjectConfig interface
│       ├── deploy.ts           # DeployOptions, BuildTarget interfaces
│       └── index.ts            # Re-exports
├── dist/                       # tsup compiled output (gitignored)
├── package.json
├── tsconfig.json
├── tsup.config.ts
└── .env.example                # API key env var names (documented, not committed)
```

### Structure Rationale

- **`commands/`**: Each file is a thin orchestrator. It calls utils in sequence and delegates all output to the UI layer. Commands never write to stdout directly — they call `ui/` helpers. This keeps command logic testable.
- **`ui/`**: Isolated presentation. Nothing in `ui/` runs shell commands or touches config. It renders and prompts only. This allows UI to evolve independently (e.g., swap inquirer for clack later).
- **`utils/`**: Single-concern modules with no cross-dependencies between util files, except `upload.ts` calling `config.ts` for tool preference (xcrun vs pilot). Each util can be unit tested in isolation.
- **`i18n/`**: Locale strings live outside `ui/` so any layer (including error messages in `checks.ts`) can use translated strings.
- **`types/`**: Shared TypeScript interfaces, no runtime code. Prevents circular imports by being import-only.

---

## Architectural Patterns

### Pattern 1: Command as Thin Orchestrator

**What:** A command file holds only the sequence of steps: load config → validate → build → upload → report. All logic lives in utils.

**When to use:** Always. Every command file.

**Trade-offs:** More files, clearer boundaries, easier to test utils independently. The tradeoff is indirection — you read 2 files to understand a full flow.

**Example:**
```typescript
// src/commands/ios.ts
import { Command } from 'commander';
import { loadConfig } from '../utils/config.js';
import { buildIOS } from '../utils/flutter.js';
import { uploadToTestFlight } from '../utils/upload.js';
import { showHeader } from '../ui/header.js';
import { confirmDeploy } from '../ui/prompts.js';

export function registerIosCommand(program: Command): void {
  program
    .command('ios')
    .description('Build and upload to TestFlight')
    .option('--dry-run', 'Simulate without uploading')
    .action(async (options) => {
      await showHeader();
      const config = await loadConfig();
      const confirmed = await confirmDeploy('iOS', options.dryRun);
      if (!confirmed) return;
      await buildIOS(config, options);
      await uploadToTestFlight(config, options);
    });
}
```

### Pattern 2: Shell Runner Abstraction

**What:** All `execa` calls live in util files, never in command files or UI. All shell args are arrays (never template strings with user input). All callers get a structured result or a thrown error.

**When to use:** Any time a shell command is needed (flutter, xcrun, adb, fastlane, git).

**Trade-offs:** One more layer of indirection. Benefit: dry-run gating, consistent error messages, and testability are all centralized.

**Example:**
```typescript
// src/utils/flutter.ts
import { execa } from 'execa';
import type { ProjectConfig } from '../types/config.js';

export async function buildIOS(
  config: ProjectConfig,
  opts: { dryRun?: boolean }
): Promise<void> {
  const args = ['build', 'ipa', '--release'];
  if (opts.dryRun) {
    console.log('[dry-run] Would run: flutter', args.join(' '));
    return;
  }
  await execa('flutter', args, { stdio: 'inherit' });
}
```

### Pattern 3: Config Merge (Env Vars Over Project Config)

**What:** API keys are read from environment variables first; the project JSON config is the fallback. The config loader performs this merge once at load time.

**When to use:** For any sensitive value: App Store Connect API key, Google Play JSON key path, any credential.

**Trade-offs:** Simple, no extra libraries. Makes CI integration clean (set env var, no config file modification needed).

**Example:**
```typescript
// src/utils/config.ts
export async function loadConfig(projectName: string): Promise<ProjectConfig> {
  const filePath = configPath(projectName);
  const stored: ProjectConfig = await fs.readJson(filePath);
  return {
    ...stored,
    // Env vars always win
    appStoreApiKey: process.env.APP_STORE_API_KEY ?? stored.appStoreApiKey,
    googlePlayKeyPath: process.env.GOOGLE_PLAY_KEY_PATH ?? stored.googlePlayKeyPath,
  };
}
```

### Pattern 4: Incremental Changelog (No Duplicates)

**What:** The git util reads commits since a stored anchor (last release commit SHA or tag). Stores the last-released SHA in per-project config. On next changelog generation, only commits after that anchor are included.

**When to use:** In `bump.ts` and `beta.ts` / `release.ts` when generating release notes.

**Trade-offs:** Requires reading and writing the anchor SHA to config. The alternative (always using last tag) fails if the user never tags releases.

**Example:**
```typescript
// src/utils/git.ts
export async function getChangelogSince(
  lastReleaseSha: string | null
): Promise<string[]> {
  const range = lastReleaseSha ? `${lastReleaseSha}..HEAD` : 'HEAD~20..HEAD';
  const { stdout } = await execa('git', ['log', range, '--oneline', '--no-merges']);
  return stdout.split('\n').filter(Boolean);
}
```

---

## Data Flow

### Interactive Menu Flow (no direct command)

```
User runs: flutter-deploy
    ↓
src/index.ts → no subcommand detected → ui/menu.ts
    ↓
menu.ts renders platform select prompt (@inquirer/prompts)
    ↓
User selects option (e.g., "Deploy iOS Beta")
    ↓
menu.ts calls commands/ios.ts action directly
    ↓
[See Direct Command Flow below]
```

### Direct Command Flow

```
User runs: flutter-deploy ios --dry-run
    ↓
src/index.ts (Commander parses argv)
    ↓
commands/ios.ts action handler
    ├── utils/checks.ts   (verify tools installed, env vars present)
    ├── utils/config.ts   (load per-project config, merge env vars)
    ├── ui/header.ts      (render branded header)
    ├── ui/prompts.ts     (confirm? ask build note?)
    ├── utils/pubspec.ts  (read current version)
    ├── utils/flutter.ts  (run flutter build ipa)
    └── utils/upload.ts   (run xcrun altool or fastlane pilot)
         ↓
    ui/header.ts          (success or failure message)
```

### Config Data Flow

```
~/.flutter-deploy/{projectName}.json  (persisted per-project config)
    ↓ fs-extra readJson
utils/config.ts (loadConfig)
    ↓ merge env vars over stored values
commands/*.ts (ProjectConfig passed as argument)
    ↓ read-only access, never mutate in commands
utils/flutter.ts, utils/upload.ts (use config fields)
    ↑
    └── On config change (e.g., bump stores lastReleaseSha):
        commands/bump.ts → utils/config.ts (saveConfig) → JSON file
```

### Version Bump Data Flow

```
pubspec.yaml
    ↓ utils/pubspec.ts (readVersion)
utils/version.ts (semver.inc)
    ↓ new version string
    ↓ utils/git.ts (read commits → smart bump suggestion)
    ↓ ui/prompts.ts (confirm new version)
utils/pubspec.ts (writeVersion)
    ↓
pubspec.yaml (updated)
    ↓
utils/config.ts (store lastReleaseSha → current HEAD)
```

---

## Build Order (Implementation Dependencies)

Build in this order because each layer depends on the previous one.

```
Phase 1: Foundation
├── types/           No dependencies — define first
├── i18n/            No dependencies — define locale strings first
└── utils/checks.ts  No dependencies — standalone guard

Phase 2: Data Access
├── utils/config.ts  Depends on: types/, fs-extra
├── utils/pubspec.ts Depends on: types/, fs-extra
├── utils/version.ts Depends on: types/, semver
└── utils/prefs.ts   Depends on: types/, fs-extra

Phase 3: Shell Wrappers
├── utils/git.ts     Depends on: execa
├── utils/flutter.ts Depends on: execa, config
└── utils/upload.ts  Depends on: execa, config

Phase 4: UI Layer
├── ui/header.ts     Depends on: chalk, boxen, i18n
├── ui/prompts.ts    Depends on: @inquirer/prompts, i18n
└── ui/menu.ts       Depends on: ui/header, ui/prompts (assembled after commands exist)

Phase 5: Commands
├── commands/version.ts     Depends on: pubspec, ui/header
├── commands/bump.ts        Depends on: pubspec, version, git, ui/prompts
├── commands/ios.ts         Depends on: config, flutter, upload, ui/*
├── commands/android.ts     Depends on: config, flutter, upload, ui/*
├── commands/screenshots.ts Depends on: config, execa, ui/header
├── commands/beta.ts        Depends on: ios, android (or their utils), git, config
└── commands/release.ts     Depends on: ios, android (or their utils), git, config

Phase 6: Wiring
└── src/index.ts     Depends on: all commands, checks, prefs, ui/menu
```

---

## Anti-Patterns

### Anti-Pattern 1: Shell Commands in Command Files

**What people do:** Call `execa` directly inside `commands/ios.ts`.

**Why it's wrong:** Dry-run gating is repeated in every command. Error messages are inconsistent. You can't unit test the command without mocking execa everywhere.

**Do this instead:** All execa calls live in `utils/flutter.ts`, `utils/upload.ts`, `utils/git.ts`. Commands call the util. Utils handle dry-run internally.

### Anti-Pattern 2: Config Read/Write Scattered Across Modules

**What people do:** Call `fs.readJson('config.json')` directly in flutter.ts, upload.ts, git.ts.

**Why it's wrong:** Config path changes in one place, breaks everywhere. Env var merging doesn't happen consistently. Schema validation is missed.

**Do this instead:** One `utils/config.ts` module owns all reads and writes. Every other module receives `ProjectConfig` as a parameter — they never load config themselves.

### Anti-Pattern 3: String-Interpolated Shell Commands

**What people do:** `exec(`flutter build ipa --export-options-plist ${userPath}`)` — interpolating user-controlled values into a shell string.

**Why it's wrong:** Shell injection risk. If `userPath` contains spaces or shell metacharacters, behavior is undefined or exploitable.

**Do this instead:** `execa('flutter', ['build', 'ipa', '--export-options-plist', userPath])` — execa with array args. No shell, no injection.

### Anti-Pattern 4: stdout Calls in Utils

**What people do:** `console.log('Building...')` inside `utils/flutter.ts`.

**Why it's wrong:** Utils become responsible for UX. You can't test utils without capturing stdout. Bilingual support becomes inconsistent.

**Do this instead:** Utils return results or throw errors. Commands and UI layer handle all output, using chalk + i18n strings.

### Anti-Pattern 5: Single Monolithic Index File

**What people do:** Put all Commander `.command()` definitions and action handlers in `src/index.ts`.

**Why it's wrong:** File grows to 500+ lines. Impossible to navigate. All commands are coupled to each other.

**Do this instead:** Each command is a separate module that exports a `registerXxxCommand(program: Command)` function. `index.ts` imports them and calls registration. Commander supports `.addCommand()` for this pattern exactly.

---

## Integration Points

### External Services

| Service | How Connected | Notes |
|---------|---------------|-------|
| Flutter SDK | `execa('flutter', [...])` in `utils/flutter.ts` | Requires `flutter` on PATH. `checks.ts` verifies this at startup. |
| xcrun altool | `execa('xcrun', ['altool', ...])` in `utils/upload.ts` | Requires Xcode CLI tools. macOS only. App Store Connect API key via env var. |
| Fastlane pilot | `execa('fastlane', ['pilot', ...])` in `utils/upload.ts` | Optional override for iOS upload. Requires `gem install fastlane`. Config flag selects between xcrun and pilot. |
| Fastlane supply | `execa('fastlane', ['supply', ...])` in `utils/upload.ts` | Required for Google Play upload. Requires Google Play JSON key path. |
| adb (Android Debug Bridge) | `execa('adb', [...])` in `utils/flutter.ts` and `commands/screenshots.ts` | Requires Android SDK on PATH. |
| xcrun simctl | `execa('xcrun', ['simctl', 'io', ...])` in `commands/screenshots.ts` | iOS Simulator screenshot capture. macOS only. |
| Git | `execa('git', ['log', ...])` in `utils/git.ts` | Must run inside a git repository. `checks.ts` should verify `.git` exists. |

### Internal Boundaries

| Boundary | Communication Pattern | Notes |
|----------|-----------------------|-------|
| `commands/` ↔ `utils/` | Direct function calls, typed parameters | Commands pass `ProjectConfig` + `Options` to utils. No shared mutable state. |
| `commands/` ↔ `ui/` | Direct function calls | Commands call `ui/` helpers to render output. UI never calls commands. |
| `utils/config.ts` ↔ all other utils | Parameter passing only | Config is loaded once in the command, passed as argument to utils. Utils do not call `loadConfig()` themselves. |
| `ui/menu.ts` ↔ `commands/` | Direct function invocation | Menu imports command action functions and calls them. This is acceptable coupling since menu.ts exists solely to provide an alternative entry path to commands. |
| `i18n/` ↔ all layers | Import translation function | Any module can call `L.en.someKey()` or `L[currentLang].someKey()`. No side effects. |
| `types/` ↔ all layers | TypeScript import only | No runtime code. Import-only. Safe to import from anywhere without circular risk. |

---

## Scaling Considerations

This is a personal CLI tool, not a multi-user service. Scaling concerns are tooling complexity, not user load.

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 1 developer, 1-5 projects | Current architecture. JSON file per project. No daemon. |
| Team of developers, shared projects | Add a shared config store (e.g., git-tracked JSON). Promote `prefs.ts` to handle project discovery from a shared manifest. |
| Many platforms (web, desktop added later) | `utils/upload.ts` splits into `utils/upload-ios.ts`, `utils/upload-android.ts`, `utils/upload-web.ts`. The `beta.ts` command becomes a platform dispatcher. |
| Plugin-based extensions | At this scale, migrate from commander to oclif. Not recommended until clearly needed — oclif adds significant boilerplate. |

### Scaling Priorities

1. **First friction point:** Config management becomes unwieldy if per-project JSON grows. Fix by adding Zod schema validation to `loadConfig()` early — catches config drift before it causes silent failures.
2. **Second friction point:** `upload.ts` grows large as more upload paths are added (xcrun, pilot, supply, Shorebird, etc.). Fix by splitting upload.ts into platform-specific files when it exceeds ~150 lines.

---

## Sources

- Context7 `/tj/commander.js` — command registration patterns, `.addCommand()`, subcommand architecture (HIGH confidence)
- mobilecli GitHub (`mobile-next/mobilecli`) — real-world mobile CLI with `commands/`, `devices/`, `utils/` separation pattern (HIGH confidence, live repo)
- kucherenko/cli-typescript-starter GitHub — TypeScript CLI starter with `src/commands/` modular pattern (HIGH confidence, live repo)
- nanagaisie.com — Modern TypeScript CLI architecture layers: presentation/business/utility/data (MEDIUM confidence, tutorial article)
- LogRocket blog — Commander.js TypeScript CLI: separation of concerns, async action handlers (MEDIUM confidence, verified against Context7 commander docs)
- Node.js official docs (`child_process`) — exec vs spawn vs execFile security tradeoffs; execa as safe wrapper (HIGH confidence)
- WebSearch: "Node.js TypeScript CLI file structure src/commands src/utils src/ui patterns" 2026-02-23 (MEDIUM confidence, multiple sources converge)
- WebSearch: cosmiconfig / configstore per-project config patterns (MEDIUM confidence, npm official pages)

---

*Architecture research for: flutter-deploy CLI (Node.js TypeScript deployment tool)*
*Researched: 2026-02-23*
