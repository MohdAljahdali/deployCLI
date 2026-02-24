# Phase 5: TUI and Deployment Flows - Research

**Researched:** 2026-02-24
**Domain:** Interactive TUI menus, combined deploy orchestration, confirmation screens, dry-run mode, config auto-save
**Confidence:** HIGH

## Summary

Phase 5 is a pure orchestration and UI layer built on top of already-complete platform commands (Phases 3–4). The hard work — building, uploading, credential resolution, spinner integration — is entirely done. What remains is: (1) a main menu loop, (2) two new commands (`beta` and `release`) that sequence the existing iOS and Android flows, (3) a confirmation screen with typed-name guard for release, (4) a platform-order selector and version bump prompt, (5) config auto-save after deploy, and (6) wiring `--platform` and `--dry-run` flags.

All required libraries are already installed. The stack is `@inquirer/prompts` 8.3.0 (already used everywhere), `boxen` 8.0.1 (already used for the header), `ora` 9.3.0 (already used in build/upload utils), `commander` 14.0.3 (program already defined in `src/index.ts`), and `chalk` 5.6.2 (via `theme`). No new dependencies are needed.

The primary architectural challenge is **re-use without copy-paste**: the `beta`/`release` commands must invoke the same credential resolution, build, and upload logic already in `src/commands/ios.ts` and `src/commands/android.ts`, but in a new sequential wrapper that handles cross-platform error recovery and emits a combined summary. The cleanest approach is to extract each command's imperative logic into standalone async functions (e.g., `runIosDeploy(opts)`, `runAndroidDeploy(opts)`) that the existing `ios`/`android` commands call, and that the new `beta`/`release` commands also call.

**Primary recommendation:** Extract the deploy logic from `ios.ts` and `android.ts` into shared utility functions in `src/utils/deploy-ios.ts` and `src/utils/deploy-android.ts`. The combined commands call these sequentially. The TUI menu is a `while (true)` loop with a single `select()` call using `Separator` for category headers. No new libraries required.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### TUI Menu Design
- Categorized menu layout with three groups: Deploy (Beta Deploy, Release Deploy), Tools (Version Management, Screenshots), Settings (Projects, Language, Exit)
- Arrow keys + Enter navigation (classic — no number shortcuts)
- After completing any operation (deploy, version, screenshots), always return to the main menu automatically
- Default deploy target is both platforms (iOS + Android); `--platform ios|android|all` flag overrides
- Language toggle accessible directly from Settings group in the menu

#### Combined Deployment Flow (beta/release)
- `beta` = TestFlight + Google Play internal track; `release` = App Store + Google Play production track
- `release` requires stricter confirmation: type the app name to confirm (not just Y/n); `beta` uses standard Y/n confirmation
- Full confirmation screen before deploy: app name, version, target platforms, tracks, last deploy date — all in a boxed display
- User chooses platform order each time (iOS first or Android first) when deploying to both
- Version bump prompt before deploy: shows current version from pubspec and asks if user wants to bump before building
- After successful deploy, config auto-saves: lastPublished build numbers (per platform), deploy date, published version, and commit SHA (for changelog anchor)

#### Error Recovery During Multi-Platform Deploy
- If one platform fails (build or upload), ask user: continue to next platform / retry failed platform / cancel all
- Upload-only retry: when upload fails but build succeeded, user chooses between retry upload only / rebuild and retry / cancel
- Comprehensive deploy summary at the end showing each platform + each step (build/upload) with status (success/failed/skipped) and timing
- Summary uses a boxed table format matching the design discussed

#### Startup Experience
- Header box shows: tool name ("Flutter Deploy CLI"), project name, and version from pubspec (e.g., "MyApp v1.2.3+4")
- Prerequisites status table displayed on every launch — shows all tools (flutter, xcode-select, adb, etc.) with checkmark/cross status
- First-run (no project registered): shows welcome message, then launches first-run wizard from Phase 1

### Claude's Discretion
- Exact box styling and spacing for the header and confirmation screen
- Menu library choice (can use @inquirer/prompts select or build custom)
- How the prerequisites table is formatted (compact vs expanded)
- Progress spinner integration with the combined flow
- Terminal bell behavior during combined deploy

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DEP-01 | User can deploy beta (TestFlight + Google Play internal) with one command | New `beta` command in `src/commands/beta.ts` calls extracted `runIosDeploy` + `runAndroidDeploy` with hardcoded tracks (`internal` for Android, TestFlight for iOS) |
| DEP-02 | User can deploy release (App Store + Google Play production) with one command | New `release` command in `src/commands/release.ts` with production track; typed-name confirmation guards the flow |
| DEP-03 | Full deployment flow: show version → ask strategy → smart warning → confirm → bump pubspec → build → upload → save state → show success with store URLs | Sequenced in the combined deploy function; version bump uses existing `computeBumpResult` + `writePubspecVersion`; save state calls `saveProjectConfig` with `lastPublished*` fields; store URLs come from `projectConfig.appStoreUrl` / `playConsoleUrl` |
| DEP-04 | Dry-run mode prints all commands with [DRY-RUN] prefix without executing or modifying files | `--dry-run` flag already handled in `ios.ts` and `android.ts`; combined commands must thread `dryRun` through extracted functions and skip `writePubspecVersion` + `saveProjectConfig` |
| DEP-05 | Deployment confirmation prompt shows exact version and target platforms before proceeding | Boxed confirmation screen using `boxen` with `borderStyle: 'round'`; `release` uses typed-name `input()` validation instead of `confirm()` |
| CLI-01 | Interactive TUI menu shown when CLI runs with no arguments | Replace the `menu` stub in `src/index.ts` with a real `showMainMenu()` async function in `src/ui/menu.ts`; `while (true)` loop with `select()` + `Separator` for groups |
| CLI-02 | Direct commands: beta, release, ios, android, screenshots, version, bump, bump-patch, bump-minor, bump-major | Add `beta` and `release` Commander commands; `bump`, `bump-patch`, `bump-minor`, `bump-major` as shortcuts that call version logic directly |
| CLI-03 | Flags: --dry-run, --version (patch\|minor\|major\|keep\|X.Y.Z), --platform (ios\|android\|all) | Add `--platform` and `--version` flags to `beta`/`release` commands; `--dry-run` already exists on `ios`/`android` |
| CLI-04 | Progress spinners during build and upload operations | Already implemented in `runIosBuild`, `runAndroidBuild`, `uploadWithAltool`, `uploadWithGooglePlayApi`; must ensure extracted functions don't double-start spinners |
| CLI-05 | Actionable error messages with remediation hints for all failure modes | Already implemented per-platform; combined flow needs cross-platform recovery prompts (continue / retry / cancel all) |
| CLI-06 | Header box showing tool name and current project version on startup | Already implemented via `showHeader()` in `startup.ts`; no changes needed |
</phase_requirements>

---

## Standard Stack

### Core (all already installed)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@inquirer/prompts` | 8.3.0 | `select`, `confirm`, `input` for TUI menu and all interactive prompts | Already used throughout; provides `Separator` for grouped menus |
| `boxen` | 8.0.1 | Boxed confirmation screen and deploy summary table | Already used in `src/ui/header.ts`; supports `title`, `borderColor`, `padding`, `borderStyle` |
| `ora` | 9.3.0 | Progress spinners during build/upload stages | Already used in build and upload utilities |
| `commander` | 14.0.3 | CLI command/flag parsing; `isDefault: true` already wired for menu | Already wired in `src/index.ts` |
| `chalk` (via `theme`) | 5.6.2 | Colorized output throughout | Already pinned; access via `src/ui/theme.ts` |

### Supporting (already installed)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `typesafe-i18n` | 5.27.1 | All user-facing strings in en/ar | Every new string needs an entry in `src/i18n/en/index.ts` and `src/i18n/ar/index.ts`; run `npm run build` to regenerate `i18n-types.ts` |
| `execa` | 9.6.1 | Subprocess execution (git SHA, etc.) | Use `execa('git', ['rev-parse', 'HEAD'], { cwd })` for commit SHA capture after deploy |
| `fs-extra` | 11.3.3 | Config persistence | Used by `saveProjectConfig` for atomic writes |

### No New Dependencies Needed
All Phase 5 requirements are satisfiable with the existing installed stack.

---

## Architecture Patterns

### Recommended Project Structure (new files only)
```
src/
├── commands/
│   ├── beta.ts            # new: `beta` command (TestFlight + GP internal)
│   ├── release.ts         # new: `release` command (App Store + GP production)
│   └── (existing: ios.ts, android.ts, version.ts, projects.ts, config.ts)
├── ui/
│   ├── menu.ts            # new: main TUI menu loop
│   ├── deploy-confirm.ts  # new: confirmation screen + deploy summary box
│   └── (existing: header.ts, table.ts, prompts.ts, theme.ts)
└── utils/
    ├── deploy-shared.ts   # new: shared deploy orchestration logic extracted from ios.ts/android.ts
    └── (existing: ios-build.ts, android-build.ts, ios-upload.ts, android-upload.ts, ...)
```

### Pattern 1: Main Menu Loop with Separator Groups
**What:** A `while (true)` async loop calling `select()` with `Separator` instances as category headers.
**When to use:** For the no-argument TUI entry point.

```typescript
// Source: @inquirer/prompts - Context7 /sboudrias/inquirer.js
import { select, Separator } from '@inquirer/prompts';

type MenuChoice = 'beta' | 'release' | 'version' | 'screenshots' | 'projects' | 'language' | 'exit';

export async function showMainMenu(projectConfig: ProjectConfig): Promise<void> {
  while (true) {
    const choice = await select<MenuChoice>({
      message: 'What would you like to do?',
      choices: [
        new Separator('── Deploy ──'),
        { name: 'Beta Deploy   (TestFlight + GP Internal)', value: 'beta' },
        { name: 'Release Deploy  (App Store + GP Production)', value: 'release' },
        new Separator('── Tools ──'),
        { name: 'Version Management', value: 'version' },
        { name: 'Screenshots', value: 'screenshots' },
        new Separator('── Settings ──'),
        { name: 'Projects', value: 'projects' },
        { name: 'Language', value: 'language' },
        { name: 'Exit', value: 'exit' },
      ],
      loop: false,
    });

    if (choice === 'exit') break;
    await handleMenuChoice(choice, projectConfig);
    // Loop continues — returns to menu automatically after each action
  }
}
```

**Critical note:** `Separator` items are NOT selectable — cursor skips over them automatically. Arrow keys + Enter navigation is the only mode; no number shortcuts (don't use `rawlist` or `theme: { indexMode: 'number' }`).

### Pattern 2: Replacing the `menu` Stub in `src/index.ts`
**What:** The `menu` command with `{ isDefault: true, hidden: true }` is already wired in `src/index.ts`. Replace its action with the real menu.

```typescript
// Current stub in src/index.ts (lines 29-35) — replace the action:
program
  .command('menu', { isDefault: true, hidden: true })
  .description('Interactive TUI menu')
  .action(async () => {
    const ctx = getStartupContext();
    if (ctx.projectConfig) {
      await showMainMenu(ctx.projectConfig);
    }
  });
```

### Pattern 3: Extraction Pattern — Re-using iOS/Android Logic
**What:** Extract the imperative body of `ios.ts` and `android.ts` commands into exported async functions. Both the existing command `.action()` and the new `beta`/`release` commands call these.

```typescript
// src/utils/deploy-shared.ts — shared result types
export interface PlatformDeployResult {
  platform: 'ios' | 'android';
  buildStatus: 'success' | 'failed' | 'skipped';
  uploadStatus: 'success' | 'failed' | 'skipped' | 'not_reached';
  buildDurationMs: number;
  uploadDurationMs: number;
  error?: string;
}

export type DeployTrackConfig = {
  iosTarget: 'testflight';          // always TestFlight
  androidTrack: 'internal' | 'production';
};
```

**Key pattern:** The functions that `ios.ts` and `android.ts` call already return typed results (`IosBuildResult`, `IosUploadResult`, `AndroidBuildOutcome`, `AndroidUploadOutcome`). The combined commands consume these same return values and build the deploy summary from them.

### Pattern 4: Boxed Confirmation Screen (release)
**What:** Use `boxen` to render the release confirmation card. The `input()` prompt then asks the user to type the app name.

```typescript
// Source: boxen 8.0.1 — https://github.com/sindresorhus/boxen
import boxen from 'boxen';
import { input } from '@inquirer/prompts';
import { theme } from '../ui/theme.js';

export async function showReleaseConfirmation(params: {
  appName: string;
  version: string;
  platforms: string[];
  iosTracks: string;
  androidTrack: string;
  lastDeployedAt?: string;
}): Promise<boolean> {
  const content = [
    `${theme.dim('App:')}        ${theme.value(params.appName)}`,
    `${theme.dim('Version:')}    ${theme.value(params.version)}`,
    `${theme.dim('Platforms:')}  ${theme.value(params.platforms.join(', '))}`,
    `${theme.dim('iOS:')}        ${theme.value(params.iosTracks)}`,
    `${theme.dim('Android:')}    ${theme.value(params.androidTrack)}`,
    `${theme.dim('Last deploy:')}${theme.value(params.lastDeployedAt ?? 'never')}`,
  ].join('\n');

  console.log(boxen(content, {
    padding: 1,
    margin: { top: 1, bottom: 1, left: 0, right: 0 },
    borderStyle: 'round',
    borderColor: 'yellow',   // yellow = warning tone for production deploy
    title: ' Release Deploy ',
    titleAlignment: 'center',
  }));

  const typed = await input({
    message: `Type "${params.appName}" to confirm:`,
    validate: (v) => v === params.appName || `Must type exactly: ${params.appName}`,
  });

  return typed === params.appName;
}
```

### Pattern 5: Deploy Summary Box
**What:** After the combined deploy finishes, render a boxed table showing each platform + step + status + timing.

```typescript
// Source: boxen 8.0.1
import boxen from 'boxen';

export function renderDeployySummary(results: PlatformDeployResult[]): string {
  const statusSymbol = (s: string) => {
    if (s === 'success') return theme.success('✓');
    if (s === 'failed') return theme.error('✗');
    if (s === 'skipped') return theme.warning('–');
    return theme.dim('○');
  };

  const lines = results.map((r) => {
    const buildPart = `build ${statusSymbol(r.buildStatus)} ${theme.dim(formatElapsed(r.buildDurationMs))}`;
    const uploadPart = `upload ${statusSymbol(r.uploadStatus)} ${theme.dim(formatElapsed(r.uploadDurationMs))}`;
    return `  ${r.platform.padEnd(8)} ${buildPart}   ${uploadPart}`;
  });

  return boxen(lines.join('\n'), {
    padding: 1,
    borderStyle: 'round',
    borderColor: 'cyan',
    title: ' Deploy Summary ',
    titleAlignment: 'center',
  });
}
```

### Pattern 6: Config Auto-Save After Successful Deploy
**What:** After each platform successfully uploads, update `projectConfig` with the per-platform build number, then save.

```typescript
// Matches existing ProjectConfig fields in src/types/config.ts
// Fields already present: lastPublishedIosBuildNumber, lastPublishedAndroidBuildNumber,
//   lastDeployedAt, lastPublishedVersion, lastDeployedCommitSha

import { execa } from 'execa';
import { saveProjectConfig } from '../utils/config.js';

async function captureCommitSha(projectPath: string): Promise<string | undefined> {
  const result = await execa('git', ['rev-parse', 'HEAD'], {
    cwd: projectPath,
    reject: false,
  });
  if (result.exitCode !== 0) return undefined;
  return result.stdout.trim();
}

// After successful combined deploy:
projectConfig.lastPublishedVersion = versionInfo.fullVersion;
projectConfig.lastPublishedIosBuildNumber = parseInt(versionInfo.buildNumber, 10);
projectConfig.lastPublishedAndroidBuildNumber = parseInt(versionInfo.buildNumber, 10);
projectConfig.lastDeployedAt = new Date().toISOString();
projectConfig.lastDeployedCommitSha = await captureCommitSha(projectConfig.path);
await saveProjectConfig(projectConfig);
```

**Note:** For partial deploys (only iOS or only Android succeeded), only update the platform-specific build number field that succeeded.

### Pattern 7: Platform Order Selector
**What:** When deploying to both platforms, ask user which runs first.

```typescript
const platformOrder = await select<['ios', 'android'] | ['android', 'ios']>({
  message: 'Which platform goes first?',
  choices: [
    { name: 'iOS first, then Android', value: ['ios', 'android'] as const },
    { name: 'Android first, then iOS', value: ['android', 'ios'] as const },
  ],
});
```

### Pattern 8: Cross-Platform Error Recovery
**What:** If the first platform fails, present a three-option recovery prompt before proceeding.

```typescript
const recovery = await select<'continue' | 'retry' | 'cancel'>({
  message: `${failedPlatform} failed. What next?`,
  choices: [
    { name: `Continue to ${nextPlatform}`, value: 'continue' },
    { name: `Retry ${failedPlatform}`, value: 'retry' },
    { name: 'Cancel all', value: 'cancel' },
  ],
});
```

For upload-only retry (build succeeded but upload failed):
```typescript
const uploadRecovery = await select<'retry-upload' | 'rebuild-retry' | 'cancel'>({
  message: 'Upload failed (build succeeded). What next?',
  choices: [
    { name: 'Retry upload only', value: 'retry-upload' },
    { name: 'Rebuild and retry', value: 'rebuild-retry' },
    { name: 'Cancel', value: 'cancel' },
  ],
});
```

### Pattern 9: i18n — Adding New Translation Keys
**What:** New strings for Phase 5 (menu items, deploy confirm, summary) must be added to BOTH `src/i18n/en/index.ts` AND `src/i18n/ar/index.ts`, then `npm run build` regenerates `i18n-types.ts`.

The existing pattern in this codebase:
1. Add to `src/i18n/en/index.ts` under a new `deploy` namespace
2. Add Arabic equivalents to `src/i18n/ar/index.ts`
3. Run `npm run build` (which runs `typesafe-i18n && tsup`)
4. `src/i18n/i18n-types.ts` is auto-regenerated — do NOT hand-edit it

Example structure for Phase 5 additions:
```typescript
// src/i18n/en/index.ts — add under existing structure
deploy: {
  menuTitle: 'What would you like to do?',
  groupDeploy: '── Deploy ──',
  groupTools: '── Tools ──',
  groupSettings: '── Settings ──',
  betaDeploy: 'Beta Deploy   (TestFlight + GP Internal)',
  releaseDeploy: 'Release Deploy  (App Store + GP Production)',
  // ... confirm screen strings
  confirmAppName: 'App:',
  confirmVersion: 'Version:',
  confirmPlatforms: 'Platforms:',
  confirmTrackIos: 'iOS track:',
  confirmTrackAndroid: 'Android track:',
  confirmLastDeploy: 'Last deploy:',
  releaseConfirmPrompt: 'Type "{appName}" to confirm:',
  releaseConfirmError: 'Must type exactly: {appName}',
  betaConfirmPrompt: 'Deploy beta to {platforms}?',
  platformOrderPrompt: 'Which platform goes first?',
  iosFirst: 'iOS first, then Android',
  androidFirst: 'Android first, then iOS',
  versionBumpPrompt: 'Bump version before deploy?',
  // error recovery
  platformFailed: '{platform} failed. What next?',
  continueToNext: 'Continue to {platform}',
  retryFailed: 'Retry {platform}',
  cancelAll: 'Cancel all',
  uploadFailedRetry: 'Upload failed (build succeeded). What next?',
  retryUploadOnly: 'Retry upload only',
  rebuildAndRetry: 'Rebuild and retry',
  // deploy summary
  summaryTitle: 'Deploy Summary',
  // config save
  deployComplete: 'Deploy complete — config saved.',
  dryRunNote: '[DRY-RUN] No files modified.',
},
```

### Anti-Patterns to Avoid
- **Copying ios.ts/android.ts logic into beta/release**: Creates maintenance burden and drift. Extract first.
- **Using `rawlist` with number indices**: User decision locks arrow keys + Enter only. Do NOT use `theme: { indexMode: 'number' }`.
- **Calling `process.exit(1)` inside extracted deploy functions**: The combined flow needs to handle platform failures gracefully. Return a `PlatformDeployResult` with `buildStatus: 'failed'` instead.
- **Writing pubspec.yaml in dry-run mode**: `writePubspecVersion` must be skipped when `dryRun === true`. Print `[DRY-RUN] bump version X → Y` instead.
- **Saving config in dry-run mode**: `saveProjectConfig` must be skipped when `dryRun === true`.
- **Hand-editing `i18n-types.ts`**: It is auto-generated. Always edit `en/index.ts` and `ar/index.ts`, then build.
- **Calling `startup()` again from menu**: Startup already ran. Menu actions call the extracted command logic directly (passing `projectConfig` from `getStartupContext()`), not `program.parseAsync()` again.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Boxed bordered text in terminal | Custom ASCII box drawing | `boxen` (already installed) | Handles Unicode wide chars, color codes, line wrapping, terminal width |
| Grouped select menu with headers | Custom key-handler or readline | `@inquirer/prompts` `select` + `Separator` | Separator items are auto-skipped by cursor; no custom logic needed |
| Spinner with per-stage persistence | Custom spinner state machine | `ora` `.stopAndPersist()` (already used in build utils) | Pattern already established in `ios-build.ts` and `android-build.ts` |
| Elapsed time formatting | New formatter | `formatElapsed()` from `src/utils/ios-build.ts` or `src/utils/android-build.ts` (duplicated per circular-dep decision) | Already exists; for a shared deploy-summary util, duplicate per the established pattern |
| i18n string management | Plain string constants | `typesafe-i18n` (already used) | Type-safe, bilingual, already wired |
| Version bumping | New logic | `computeBumpResult` + `writePubspecVersion` in `src/utils/version.ts` + `src/utils/pubspec.ts` | Already tested and handles build number protection |
| Config persistence | Direct file write | `saveProjectConfig` in `src/utils/config.ts` | Atomic write (temp + rename) already implemented |

**Key insight:** The entire lower half of the stack (build, upload, credential resolution, version management, config) is already built and tested. Phase 5 is glue code and UI only.

---

## Common Pitfalls

### Pitfall 1: `i18n-types.ts` Regeneration Required After Every New String
**What goes wrong:** Adding strings to `en/index.ts` without rebuilding causes TypeScript type errors at compile time (the auto-generated `TranslationFunctions` type is stale).
**Why it happens:** `typesafe-i18n` generates `i18n-types.ts` from the base translation. It is not incremental.
**How to avoid:** Run `npm run build` (or `npm run i18n:generate`) after adding any new strings. Do NOT add strings to `i18n-types.ts` directly.
**Warning signs:** TS error: "Property 'deploy' does not exist on type 'TranslationFunctions'".

### Pitfall 2: `Separator` Items Are Non-Selectable But Count in `pageSize`
**What goes wrong:** With `pageSize` set too small and many items + separators, the menu may scroll in unexpected ways.
**Why it happens:** `Separator` instances occupy visual lines but the cursor skips them — however `pageSize` counts all items including separators.
**How to avoid:** Either don't set `pageSize` (allow full list), or set it large enough (e.g., 15) to show all 9 choices + 3 separators without scrolling.
**Warning signs:** Menu appears to scroll when there are only 9 actual choices.

### Pitfall 3: `process.exit()` Inside Extracted Deploy Functions Breaks Combined Flow
**What goes wrong:** The existing `ios.ts` and `android.ts` commands call `process.exit(1)` on failures. If this logic is extracted as-is, a first-platform failure will terminate the entire process, skipping the cross-platform error recovery prompt.
**Why it happens:** `process.exit()` is appropriate for a standalone command but wrong for an orchestrated sub-call.
**How to avoid:** Extracted functions must return typed failure results instead of calling `process.exit()`. The callers (the commands themselves) call `process.exit(1)` after receiving a failure result; the combined orchestrator instead shows the recovery prompt.
**Warning signs:** The "continue / retry / cancel" prompt never appears after a platform build failure.

### Pitfall 4: Version Bump + Dry-Run Must Not Write Files
**What goes wrong:** In dry-run mode, `writePubspecVersion` and `saveProjectConfig` must be bypassed. If not guarded, the dry-run modifies the project.
**Why it happens:** The version bump prompt appears before build in the combined flow; developers testing with `--dry-run` expect zero side effects.
**How to avoid:** Gate every file-write on `!dryRun`. Print `[DRY-RUN] Would bump X.Y.Z+4 → X.Y.Z+5` and `[DRY-RUN] Would save config` instead.
**Warning signs:** `pubspec.yaml` modified after a `--dry-run` invocation.

### Pitfall 5: `Separator` Constructor Accepts a String — Not a Theme Call
**What goes wrong:** Passing a chalk-colored string to `new Separator(theme.dim('── Deploy ──'))` may render ANSI codes literally in some terminal configurations (the Separator is rendered by inquirer, which may double-escape).
**Why it happens:** Inquirer 8.x's `Separator` renders the string with its own chalk styling on top.
**How to avoid:** Pass a plain string to `Separator` constructor. Use `new Separator('── Deploy ──')`. If color is needed, test in the target terminal first.
**Warning signs:** ANSI escape codes visible as literal characters (e.g., `\u001b[2m── Deploy ──\u001b[0m`).

### Pitfall 6: Menu Action Handlers Must Not Re-invoke `startup()`
**What goes wrong:** If a menu action tries to call `startup()` or `program.parseAsync()` again, the prereq checks and header will re-render, creating a confusing double-header.
**Why it happens:** `startup()` is designed as a one-time initialization.
**How to avoid:** Menu action handlers call the extracted deploy functions directly, passing `getStartupContext().projectConfig` as the argument.
**Warning signs:** Header box appears twice, prereq table appears twice.

### Pitfall 7: Platform-Specific Build Number Updates on Partial Deploys
**What goes wrong:** If only iOS succeeds (Android fails), updating `lastPublishedAndroidBuildNumber` incorrectly marks Android as having been uploaded with the current build number.
**Why it happens:** The config auto-save step must be conditional per platform.
**How to avoid:** Update `lastPublishedIosBuildNumber` only when iOS upload succeeded, and `lastPublishedAndroidBuildNumber` only when Android upload succeeded. Both updates write to the same `projectConfig` object; call `saveProjectConfig` once at the end with the union of successful updates.
**Warning signs:** Version dashboard shows wrong last-published build number for a platform that had a failed deploy.

---

## Code Examples

### TUI Main Menu — Full Pattern
```typescript
// Source: @inquirer/prompts 8.3.0 Context7 verified
import { select, Separator } from '@inquirer/prompts';

type MainMenuChoice = 'beta' | 'release' | 'version' | 'screenshots' | 'projects' | 'language' | 'exit';

export async function showMainMenu(projectDisplayName: string): Promise<void> {
  while (true) {
    const choice = await select<MainMenuChoice>({
      message: String(getL().deploy.menuTitle()),
      choices: [
        new Separator(String(getL().deploy.groupDeploy())),
        { name: String(getL().deploy.betaDeploy()), value: 'beta' },
        { name: String(getL().deploy.releaseDeploy()), value: 'release' },
        new Separator(String(getL().deploy.groupTools())),
        { name: String(getL().version.title()), value: 'version' },
        { name: 'Screenshots', value: 'screenshots' },
        new Separator(String(getL().deploy.groupSettings())),
        { name: String(getL().projects.title()), value: 'projects' },
        { name: 'Language', value: 'language' },
        { name: 'Exit', value: 'exit' },
      ],
      loop: false,
    });

    if (choice === 'exit') {
      process.exit(0);
    }

    await handleMenuChoice(choice);
    // falls through → while (true) shows menu again
  }
}
```

### Typed-Name Confirmation (release)
```typescript
// Source: @inquirer/prompts 8.3.0 — input with validate
import { input } from '@inquirer/prompts';

const typed = await input({
  message: String(getL().deploy.releaseConfirmPrompt({ appName: projectConfig.displayName })),
  validate: (v) =>
    v === projectConfig.displayName ||
    String(getL().deploy.releaseConfirmError({ appName: projectConfig.displayName })),
});
const confirmed = typed === projectConfig.displayName;
```

### Boxen Confirmation Card
```typescript
// Source: boxen 8.0.1 — https://github.com/sindresorhus/boxen / jsdocs.io
import boxen from 'boxen';

const card = boxen(content, {
  padding: 1,
  margin: { top: 0, bottom: 1, left: 0, right: 0 },
  borderStyle: 'round',
  borderColor: isRelease ? 'yellow' : 'cyan',
  title: isRelease ? ' Release Deploy ' : ' Beta Deploy ',
  titleAlignment: 'center',
});
console.log(card);
```

### Ora Spinner — Consistent Pattern with Existing Code
```typescript
// Source: ora 9.3.0 — Context7 verified
// Pattern established in src/utils/ios-build.ts and android-build.ts
import ora from 'ora';
import { theme } from '../ui/theme.js';

const spinner = ora('validating credentials...').start();
// ... async work
spinner.stopAndPersist({
  symbol: theme.success('✓'),
  text: `credentials valid  ${theme.dim(formatElapsed(elapsed))}`,
});
```

### Commander — beta/release Command Registration
```typescript
// Source: Commander 14.0.3 — Context7 verified
// Add to src/index.ts alongside existing addCommand calls
import { makeBetaCommand } from './commands/beta.js';
import { makeReleaseCommand } from './commands/release.js';

program.addCommand(makeBetaCommand());
program.addCommand(makeReleaseCommand());
```

### `--platform` Flag Pattern
```typescript
// In makeBetaCommand() and makeReleaseCommand():
const cmd = new Command('beta');
cmd.option('--dry-run', 'Print commands without executing');
cmd.option('--platform <platform>', 'Target platform: ios|android|all', 'all');
cmd.option('--version <bump>', 'Version bump: patch|minor|major|keep|X.Y.Z', 'keep');

cmd.action(async (options: { dryRun?: boolean; platform?: string; version?: string }) => {
  const platform = (['ios', 'android', 'all'] as const).includes(options.platform as 'ios' | 'android' | 'all')
    ? (options.platform as 'ios' | 'android' | 'all')
    : 'all';
  // ...
});
```

### Config Auto-Save After Deploy
```typescript
// Matches src/types/config.ts fields and saveProjectConfig pattern
import { saveProjectConfig } from '../utils/config.js';

// After successful iOS upload:
projectConfig.lastPublishedIosBuildNumber = parseInt(versionInfo.buildNumber, 10);

// After successful Android upload:
projectConfig.lastPublishedAndroidBuildNumber = parseInt(versionInfo.buildNumber, 10);

// After all platforms complete (save once):
projectConfig.lastPublishedVersion = versionInfo.fullVersion;
projectConfig.lastDeployedAt = new Date().toISOString();
projectConfig.lastDeployedCommitSha = await captureCommitSha(projectConfig.path);
if (!dryRun) {
  await saveProjectConfig(projectConfig);
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `inquirer` (monolithic) | `@inquirer/prompts` (modular) | ~2023 | Already using the modern package; `Separator` import comes from `@inquirer/prompts`, not from a separate `inquirer` package |
| `program.command('*')` for default command | `{ isDefault: true }` option | Commander v7+ | Already using correct approach (stub at line 29 in `src/index.ts`) |
| Custom readline key handling for menus | `@inquirer/prompts` `select` with `Separator` | Inquirer rewrite ~2023 | No custom key handling needed |

**Deprecated/outdated:**
- `inquirer.prompt([])` array API: Replaced by individual named prompt imports (`select`, `confirm`, `input`). The codebase already uses the new API throughout.
- `program.command('*')`: Replaced by `{ isDefault: true }`. Already using the correct form.

---

## Open Questions

1. **Language toggle from Settings menu**
   - What we know: The `config` command in `src/commands/config.ts` handles language switching. `initLocale()` re-initializes the locale in memory.
   - What's unclear: After toggling language mid-session, will the menu re-render in the new language on the next loop iteration? The `getL()` function returns a fresh reference each call (confirmed by `src/i18n/loader.ts`), so yes — as long as `initLocale()` is called before the next `select()`, strings will switch.
   - Recommendation: Call `initLocale(newLang)` inside the language toggle handler, then let the menu loop re-render with the new locale on the next iteration. This should work with the existing `getL()` pattern.

2. **Screenshots menu entry**
   - What we know: Screenshots is listed as a menu item (`Tools > Screenshots`) per the locked decision.
   - What's unclear: Phase 5 specification does not define the screenshots implementation — it is listed as a placeholder menu item.
   - Recommendation: Wire the menu entry to invoke `makeScreenshotsCommand()` if it exists from a prior phase, or show "Coming soon" if not yet implemented. Do not block Phase 5 on screenshots functionality.

3. **bump/bump-patch/bump-minor/bump-major shortcut commands (CLI-02)**
   - What we know: These are listed in the CLI-02 requirement. The `version` command already has interactive bump logic.
   - What's unclear: Whether these are silent (non-interactive) version bump commands vs. wrappers that skip the type selection prompt and go straight to confirmation.
   - Recommendation: Implement as non-interactive wrappers that call `computeBumpResult` + `writePubspecVersion` directly with the specified bump type, skipping the interactive selection step. Show the before/after and confirm once, then write.

---

## Sources

### Primary (HIGH confidence)
- `/sboudrias/inquirer.js` (Context7) — `select` with `Separator`, grouped choices, `loop: false`, `pageSize`, keyboard navigation
- `/sindresorhus/ora` (Context7) — `stopAndPersist`, instance methods, error handling patterns
- `/tj/commander.js` (Context7) — `isDefault: true`, `preAction` hook, option parsing
- `https://github.com/sindresorhus/boxen/blob/main/readme.md` — boxen 8 full options: `borderStyle`, `title`, `titleAlignment`, `borderColor`, `padding`, `margin`, `dimBorder`
- `https://www.jsdocs.io/package/boxen` — boxen 8.0.1 TypeScript API reference

### Secondary (MEDIUM confidence)
- `https://www.npmjs.com/package/@inquirer/prompts` — version 8.3.0 release notes confirming `Separator` support in select
- GitHub issue `/SBoudrias/Inquirer.js/issues/1230` — confirms `Separator` was added back to `@inquirer/select`

### Codebase (HIGH confidence — direct file reads)
- `/Users/mohd/Projects/deployCLI/src/index.ts` — existing command registration, `menu` stub, `preAction` hook
- `/Users/mohd/Projects/deployCLI/src/startup.ts` — `StartupContext`, `getStartupContext()`, `showHeader()` already called
- `/Users/mohd/Projects/deployCLI/src/commands/ios.ts` — full iOS deploy flow to extract
- `/Users/mohd/Projects/deployCLI/src/commands/android.ts` — full Android deploy flow to extract
- `/Users/mohd/Projects/deployCLI/src/ui/header.ts` — existing `boxen` usage pattern
- `/Users/mohd/Projects/deployCLI/src/utils/ios-build.ts` — `BuildResult`, `BuildFailure`, `formatElapsed`, spinner pattern
- `/Users/mohd/Projects/deployCLI/src/utils/android-build.ts` — `AndroidBuildResult`, `AndroidBuildFailure`
- `/Users/mohd/Projects/deployCLI/src/utils/ios-upload.ts` — `IosUploadResult`, `UploadFailure`
- `/Users/mohd/Projects/deployCLI/src/utils/android-upload.ts` — `AndroidUploadOutcome`
- `/Users/mohd/Projects/deployCLI/src/utils/version.ts` — `computeBumpResult`, `getProtectedBuildNumber`
- `/Users/mohd/Projects/deployCLI/src/utils/pubspec.ts` — `writePubspecVersion`
- `/Users/mohd/Projects/deployCLI/src/utils/config.ts` — `saveProjectConfig`, atomic write pattern
- `/Users/mohd/Projects/deployCLI/src/types/config.ts` — `ProjectConfig` fields for auto-save
- `/Users/mohd/Projects/deployCLI/src/i18n/en/index.ts` — existing translation structure
- `/Users/mohd/Projects/deployCLI/src/i18n/i18n-types.ts` — auto-generated; confirms `typesafe-i18n` pattern
- `/Users/mohd/Projects/deployCLI/package.json` — installed versions of all libraries

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already installed and in active use; version-confirmed via `npm list`
- Architecture: HIGH — extraction pattern is a well-understood refactor; `Separator` confirmed by Context7 and npm docs; `boxen` options confirmed by official README and jsdocs
- Pitfalls: HIGH — all pitfalls derive directly from reading the existing codebase code (process.exit, i18n regeneration, dry-run write guards)
- i18n integration: HIGH — confirmed by reading full `i18n-types.ts` and both locale files; the regeneration workflow is confirmed by `package.json` `build` script

**Research date:** 2026-02-24
**Valid until:** 2026-03-24 (stable libraries; no fast-moving dependencies introduced)
