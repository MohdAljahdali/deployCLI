# Architecture Research

**Domain:** Flutter Deploy CLI — v1.1 feature integration into existing TypeScript CLI
**Researched:** 2026-02-25
**Confidence:** HIGH (derived from direct codebase inspection of all relevant source files)

---

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      Entry Layer                                 │
│  src/index.ts — Commander setup, bin registration, preAction     │
└──────────────────────────┬──────────────────────────────────────┘
                           │ startup hook (preAction)
┌──────────────────────────▼──────────────────────────────────────┐
│                      Startup Pipeline                            │
│  src/startup.ts — color/locale/first-run/header/checks/project  │
│    └── exports: startup(), getStartupContext()                   │
└──────────────┬─────────────────────────────┬────────────────────┘
               │ commands read context        │ ui display
┌──────────────▼──────────┐   ┌──────────────▼──────────────────┐
│  src/commands/          │   │  src/ui/                         │
│  ├── ios.ts             │   │  ├── header.ts  (boxen banner)   │
│  ├── android.ts         │   │  ├── table.ts   (check results)  │
│  ├── beta.ts            │   │  ├── menu.ts    (TUI loop)       │
│  ├── release.ts         │   │  ├── prompts.ts (shared prompts) │
│  ├── projects.ts        │   │  ├── theme.ts   (chalk helpers)  │
│  ├── version.ts         │   │  └── deploy-confirm.ts           │
│  ├── changelog.ts       │   └──────────────────────────────────┘
│  └── screenshots.ts     │
└──────────────┬──────────┘
               │ delegates to utils
┌──────────────▼──────────────────────────────────────────────────┐
│  src/utils/                                                      │
│  ├── deploy-ios.ts       — iOS build+upload orchestration        │
│  ├── deploy-android.ts   — Android build+upload orchestration    │
│  ├── deploy-orchestrator.ts — combined iOS+Android flow          │
│  ├── ios-build.ts        — flutter build ipa subprocess          │
│  ├── ios-upload.ts       — xcrun altool / fastlane upload        │
│  ├── android-build.ts    — flutter build appbundle subprocess    │
│  ├── android-upload.ts   — Google Play API / fastlane upload     │
│  ├── api-key.ts          — iOS credential chain resolution       │
│  ├── play-key.ts         — Android credential chain resolution   │
│  ├── config.ts           — atomic r/w of ~/.flutter-deploy/*.json│
│  ├── checks.ts           — tool availability checks              │
│  └── pubspec.ts          — pubspec.yaml version read/write       │
└──────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Key Constraint |
|-----------|---------------|----------------|
| `src/index.ts` | Commander setup, bin registration, preAction hook wiring | Single entry point; no business logic |
| `src/startup.ts` | Color/locale/first-run/header/checks/project-selection pipeline | Stores singleton StartupContext |
| `src/commands/*.ts` | Thin command shells: pull context, delegate to utils flows | Never import each other |
| `src/ui/*.ts` | Display primitives: header, table, prompts, theme | No business logic; consumed by startup + flows |
| `src/utils/deploy-ios.ts` | Full iOS deploy flow (credential → build → upload) | Returns IosDeployFlowResult; honors skipConfirmation/skipCredentialPrompt |
| `src/utils/deploy-android.ts` | Full Android deploy flow | Returns AndroidDeployFlowResult; same skip flags |
| `src/utils/api-key.ts` | iOS credential chain resolution and validation | Pure utility; no UI side effects beyond writing temp file |
| `src/utils/play-key.ts` | Android credential chain resolution and validation | Same constraint as api-key.ts |
| `src/utils/config.ts` | Atomic JSON r/w; env-var overlay at load time | All saves use tmp+rename pattern |
| `src/types/config.ts` | ProjectConfig and GlobalConfig interfaces | Single source of truth for config shape |

---

## v1.1 Integration Analysis

### Feature 1: `fd` Alias

**Integration point:** `package.json` only — no TypeScript changes.

**What to change:**
```json
"bin": {
  "flutter-deploy": "dist/index.js",
  "fd": "dist/index.js"
}
```

**Why nothing else changes:** Both bin entries point to the same compiled output. The `tsup.config.ts` entry point is `src/index.ts` only; it produces a single `dist/index.js` with the shebang banner already in place via `banner: { js: '#!/usr/bin/env node' }`. No tsup changes needed. Commander's `program.name('flutter-deploy')` only affects `--help` display, not runtime behavior.

**Risk to note:** The name `fd` conflicts with the popular `fd-find` binary on macOS/Linux developer systems. This is a user-facing tradeoff, not an architectural one — no code mitigation possible.

**File changed:** `package.json` only.

---

### Feature 2: Version Sync Check

**Goal:** Before upload, warn (or gate) when the other platform was last deployed at a different semantic version.

**Where the check belongs:** Inside `runIosDeployFlow` (in `deploy-ios.ts`) and `runAndroidDeployFlow` (in `deploy-android.ts`), inserted immediately after the pre-build confirmation block and before the build subprocess is invoked. This mirrors the existing `checkVersionCodeAcrossTracks` pattern: a pre-build guard that can abort the flow without wasting build time.

**New config fields required — add to `src/types/config.ts`:**

```typescript
/** Full version string (semver+build) of last successfully uploaded iOS build, e.g. "1.2.3+7" */
lastDeployedIosVersion?: string;
/** Full version string (semver+build) of last successfully uploaded Android build, e.g. "1.2.3+7" */
lastDeployedAndroidVersion?: string;
```

These are distinct from the existing `lastPublishedIosBuildNumber` / `lastPublishedAndroidBuildNumber` integer fields (used for build number comparison during bump). The new fields carry the full version string for cross-platform sync display.

**Insertion point in deploy-ios.ts** — after current Step 4 confirmation, before Step 5 build (approximately after line 284):

```typescript
// VERSION SYNC CHECK — inserted between confirmation and build
const lastAndroid = projectConfig.lastDeployedAndroidVersion;
const lastIos = projectConfig.lastDeployedIosVersion;
if (lastAndroid && lastIos && lastAndroid !== lastIos) {
  console.log(theme.warning(
    `iOS last deployed at ${lastIos}, Android at ${lastAndroid}. Platforms are out of sync.`
  ));
  if (!skipConfirmation) {
    const proceed = await confirm({ message: 'Continue anyway?', default: true });
    if (!proceed) {
      // cleanup temp key before return
      return { platform: 'ios', buildStatus: 'skipped', uploadStatus: 'not_reached', ... };
    }
  }
  // If skipConfirmation: warn but don't gate (orchestrator already confirmed)
}
```

**Insertion point in deploy-android.ts** — same position: after Step 4 confirmation, before Step 5 build. The check is symmetric.

**Write back on success** — in the upload success block of each flow (current "Step 10" section), after `finalUploadStatus === 'success'`:

```typescript
// In deploy-ios.ts upload success:
projectConfig.lastDeployedIosVersion = versionInfo.fullVersion;
await saveProjectConfig(projectConfig);

// In deploy-android.ts upload success:
projectConfig.lastDeployedAndroidVersion = versionInfo.fullVersion;
await saveProjectConfig(projectConfig);
```

**Data flow:**
```
deploy-ios.ts (upload success)
  → saveProjectConfig({ lastDeployedIosVersion: versionInfo.fullVersion })
  → ~/.flutter-deploy/{project}.json  (atomic write via tmp+rename)

deploy-android.ts (upload success)
  → saveProjectConfig({ lastDeployedAndroidVersion: versionInfo.fullVersion })
  → ~/.flutter-deploy/{project}.json

Next deploy (either platform):
  → loadProjectConfig() already called in startup, projectConfig passed to flow
  → version sync check compares lastDeployedIosVersion vs lastDeployedAndroidVersion
  → warn if mismatch before build
```

**No circular dependency risk:** Both deploy files already import `saveProjectConfig` from `config.ts` and `readPubspecVersion` from `pubspec.ts`. The new fields are type additions only — no new imports required.

**Files changed:** `src/types/config.ts`, `src/utils/deploy-ios.ts`, `src/utils/deploy-android.ts`.

---

### Feature 3: Professional UI / Welcome Screen

**Current header:** `src/ui/header.ts` exports `renderHeader(projectName?, version?)` (returns string) and `showHeader(projectName?, version?)` (prints it). Called from `startup.ts` at two points: project selection resolution and first-run wizard completion. Uses `boxen` for the banner frame.

**Where to enhance:** Modify `src/ui/header.ts` directly. Do not create a new `ui/welcome.ts` module.

The separation of `renderHeader` (string) and `showHeader` (print) is already correct for testability. Adding tagline, richer color, or version badge is an enhancement inside this one file.

**First-run welcome:** `runFirstRunWizard()` in `startup.ts` currently calls:
```typescript
console.log(String(getL().firstRun.welcome()));
```
This should be replaced or supplemented with a richer `showHeader()` invocation. The change is localized to `startup.ts` only.

**Do not create `src/ui/welcome.ts`:** It would be called from exactly one place in `startup.ts` and has no reuse value. The single `header.ts` is the right home for all "tool identity" display.

**Files changed:** `src/ui/header.ts`, `src/startup.ts` (first-run section only).

---

### Feature 4: Tech Debt Fixes

#### 4a. `projects edit` — Missing Fields

**File:** `src/ui/prompts.ts`, function `promptEditProject`.

**Current state:** The `select` union in `promptEditProject` exposes: `path`, `appStoreUrl`, `playConsoleUrl`, `appleIdEmail`, `appleAppSpecificPassword`. The credentials needed for deployment workflows are absent.

**Fields to add to the edit menu:**

| Field | `ProjectConfig` key | Why missing is a problem | Input type |
|-------|---------------------|--------------------------|------------|
| App Store Key ID | `appStoreKeyId` | Required for iOS API key auth; currently env-only or set during first deploy interactively | Text input |
| App Store Issuer ID | `appStoreIssuerId` | Same as above | Text input |
| iOS Bundle ID | `bundleId` | Required for altool upload; currently prompted inline during first deploy | Text input |
| App Store Numeric ID | `appleId` | Required for altool upload | Text input |
| Android Package Name | `androidPackageName` | Required for Play upload | Text input |
| Play Key Path | `googlePlayKeyPath` | Currently only set interactively during first Android deploy | Path input with validation |
| .p8 Key Path | `appStoreKeyPath` | Same pattern | Path input with validation |

The `select` type union must be extended. Each new case gets a corresponding `input` handler block. All `ProjectConfig` fields already exist in `src/types/config.ts` — only the UI prompt needs updating.

**`commands/projects.ts` does not need changes:** The edit action already uses `{ ...config, ...updates }` spread, and `saveProjectConfig(updatedConfig)` will persist any new fields returned from `promptEditProject`.

**`ui/menu.ts` does not need changes:** The menu calls `promptEditProject` via `handleProjectsSubMenu`, which passes the result directly to `saveProjectConfig`.

**Files changed:** `src/ui/prompts.ts`.

#### 4b. `iosUploader` — Read but Not Respected

**Current state (the bug):**

The field `ProjectConfig.iosUploader: 'altool' | 'fastlane'` is:
- Written as `'altool'` default during project creation in `commands/projects.ts` (line 47) and `startup.ts` (line 129) and `ui/menu.ts` (line 205).
- **Never read** in `deploy-ios.ts`. Step 7 in `runIosDeployFlow` presents an interactive `select` prompt every time, ignoring the saved preference.

**What the fix is:** In `deploy-ios.ts` Step 7, change the `select` prompt to use `projectConfig.iosUploader` as the default pre-selection. After the user confirms (or overrides), save the preference back if it changed:

```typescript
// deploy-ios.ts Step 7 — use saved preference as default
uploadMethod = await select({
  message: String(L.ios.uploadMethodTitle()),
  choices: [
    { name: String(L.ios.uploadMethodAltool()), value: 'altool' as const },
    { name: String(L.ios.uploadMethodFastlane()), value: 'fastlane' as const },
  ],
  default: projectConfig.iosUploader ?? 'altool',
});

// Persist changed preference
if (uploadMethod !== projectConfig.iosUploader) {
  projectConfig.iosUploader = uploadMethod;
  await saveProjectConfig(projectConfig);
}
```

No new imports required — `saveProjectConfig` is already imported in `deploy-ios.ts`.

**Files changed:** `src/utils/deploy-ios.ts`.

#### 4c. macOS Guard — Command-Level, Not Startup-Level

**Current state:** `utils/checks.ts` already exports `isIosAvailable(results: CheckResult[]): boolean`, which returns true only if Xcode CLI Tools check passed. The `checkResults` array is stored in `_startupContext.checkResults`. However, `commands/ios.ts`, `commands/beta.ts`, `commands/release.ts`, and the relevant cases in `ui/menu.ts` do not call `isIosAvailable()`.

**Where the guard belongs:** At the command level, not in `startup.ts`. Startup runs before every command including Android-only flows. An iOS guard in startup would incorrectly block Android deployments on Linux CI.

**Pattern to add in each iOS-capable command:**

```typescript
// commands/ios.ts — add at top of action handler, before runIosDeployFlow
const { checkResults, projectConfig } = getStartupContext();
if (!isIosAvailable(checkResults)) {
  console.error(theme.error('iOS deploy requires macOS with Xcode CLI Tools installed.'));
  process.exit(1);
}
```

**Import chain:** `isIosAvailable` is exported from `utils/checks.ts`. Adding this import to command files creates no circular dependency — `checks.ts` only imports from `i18n/loader.ts` and `types/checks.ts`.

**Locations to add the guard:**
- `src/commands/ios.ts` — action handler
- `src/commands/beta.ts` — before iOS platform is triggered
- `src/commands/release.ts` — before iOS platform is triggered
- `src/ui/menu.ts` — `handleMenuChoice` for `beta-ios`, `release-ios`, `beta` (combined), `release` (combined) cases

**Files changed:** `src/commands/ios.ts`, `src/commands/beta.ts`, `src/commands/release.ts`, `src/ui/menu.ts`.

#### 4d. Google Play Env Var — Backward Compatibility

**Current state:**

Two env vars relate to the Google Play key:

1. `GOOGLE_PLAY_KEY_PATH` — handled in `config.ts` `loadProjectConfig` (merges into `config.googlePlayKeyPath`)
2. `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` — handled directly in `play-key.ts` `resolvePlayKey` (supports path-like strings AND base64 JSON content)

This means `GOOGLE_PLAY_KEY_PATH` works via the config overlay path, and `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` is checked directly in `resolvePlayKey`. Both work correctly today.

**The backward compat gap:** If v1.1 renames `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` to a shorter name (e.g., `GOOGLE_PLAY_JSON_KEY`), the old name must remain supported. The fix is a two-env-var check in `resolvePlayKey`:

```typescript
// play-key.ts — add alias support
const envValue = process.env['GOOGLE_PLAY_JSON_KEY']               // new name (checked first)
  ?? process.env['GOOGLE_PLAY_SERVICE_ACCOUNT_KEY'];               // old name (backward compat)
```

Precedence: new name wins over old name. This is the minimal, non-breaking approach — no config migration needed, no deprecation warnings required unless the team wants them.

**If the env var name is not being changed:** No changes to `play-key.ts`. The existing two-var pattern is already functional.

**Files changed (conditional):** `src/utils/play-key.ts` only if renaming the env var.

---

## Recommended Project Structure for v1.1

No new directories required. All v1.1 changes are targeted modifications to existing files.

```
src/
├── index.ts                   — no changes (package.json gets "fd" bin entry)
├── startup.ts                 — MODIFY: enhance first-run welcome display
├── types/
│   └── config.ts              — MODIFY: add lastDeployedIosVersion, lastDeployedAndroidVersion
├── ui/
│   ├── header.ts              — MODIFY: enhance visual design (tagline, color)
│   └── prompts.ts             — MODIFY: add missing credential fields to promptEditProject
├── utils/
│   ├── deploy-ios.ts          — MODIFY: version-sync check, iosUploader preference
│   ├── deploy-android.ts      — MODIFY: version-sync check, write lastDeployedAndroidVersion
│   └── play-key.ts            — MODIFY: backward-compat env var alias (if renaming)
└── commands/
    ├── ios.ts                 — MODIFY: add isIosAvailable guard
    ├── beta.ts                — MODIFY: add isIosAvailable guard before iOS paths
    ├── release.ts             — MODIFY: add isIosAvailable guard before iOS paths
    └── [menu.ts is in ui/]
src/ui/
    └── menu.ts                — MODIFY: add isIosAvailable guard for iOS menu choices
```

**Files NOT changed:** `android.ts`, `screenshots.ts`, `version.ts`, `changelog.ts`, `config.ts`, `ios-build.ts`, `ios-upload.ts`, `android-build.ts`, `android-upload.ts`, `api-key.ts`, `checks.ts`, `pubspec.ts`, `tsup.config.ts`.

---

## Data Flow Changes

### Version Sync Data Flow

```
Upload success in deploy-ios.ts or deploy-android.ts
    ↓
projectConfig.lastDeployedIosVersion = versionInfo.fullVersion
saveProjectConfig(projectConfig)  → ~/.flutter-deploy/{project}.json (atomic)

Next deploy invocation:
startup.ts → loadProjectConfig() (already happens; includes new fields)
    ↓
projectConfig passed to runIosDeployFlow or runAndroidDeployFlow
    ↓
After confirmation, before build:
  compare lastDeployedIosVersion vs lastDeployedAndroidVersion
    ↓ mismatch → warn + optional prompt (gates on skipConfirmation)
    ↓ match or no prior deploy → proceed silently
    ↓
Build subprocess starts
```

### iosUploader Preference Data Flow

```
First deploy: user selects 'altool' | 'fastlane' interactively
    ↓
deploy-ios.ts: if (uploadMethod !== projectConfig.iosUploader) saveProjectConfig(...)
    ↓
~/.flutter-deploy/{project}.json stores iosUploader preference

Next deploy:
loadProjectConfig() returns iosUploader field
    ↓
deploy-ios.ts Step 7: select({ default: projectConfig.iosUploader ?? 'altool' })
    ↓
User confirms or overrides; saved again if changed
```

---

## Architectural Patterns

### Pattern 1: Skip-Flag Propagation (Existing — Must Be Maintained)

**What:** `IosDeployOptions` and `AndroidDeployOptions` carry `skipConfirmation` and `skipCredentialPrompt` booleans. When the combined deploy orchestrator calls per-platform flows, it passes `skipConfirmation: true` to bypass interactive prompts already handled at the orchestrator level.

**For v1.1:** Any new pre-build check (version sync) must respect `skipConfirmation`. When true, emit the warning but do not prompt — the orchestrator already has the user's consent.

```typescript
// Correct pattern for version sync check in deploy-ios.ts:
if (mismatch && !skipConfirmation) {
  const proceed = await confirm({ message: 'Platforms out of sync. Continue?', default: true });
  if (!proceed) return { ..., userCancelled: true };
} else if (mismatch) {
  // skipConfirmation: print warning only, do not gate
  console.log(theme.warning(`Version sync: iOS=${lastIos}, Android=${lastAndroid}`));
}
```

### Pattern 2: Anti-Circular via Duplication (Existing — Maintain)

**What:** `formatElapsed()` is duplicated in `ios-build.ts` and `ios-upload.ts` by explicit design. The comment in `ios-upload.ts` says: "Duplicated from ios-build.ts to avoid circular dependencies."

**For v1.1:** If any helper is needed in both `deploy-ios.ts` and `deploy-android.ts` (e.g., `detectVersionMismatch`), place it in a new thin module `src/utils/version-sync.ts` that imports only from `src/types/config.ts`. Both deploy files can safely import from it. Do not create cross-imports between `deploy-ios.ts` and `deploy-android.ts`.

```typescript
// src/utils/version-sync.ts  (new file if needed)
import type { ProjectConfig } from '../types/config.js';

export function detectVersionMismatch(config: ProjectConfig): string | null {
  const ios = config.lastDeployedIosVersion;
  const android = config.lastDeployedAndroidVersion;
  if (ios && android && ios !== android) {
    return `iOS=${ios}, Android=${android}`;
  }
  return null;
}
```

This file is only needed if the mismatch detection logic is non-trivial. For a simple string comparison, inline it in each deploy file — no shared module needed.

### Pattern 3: Env-Var Overlay at Load Time (Existing — Follow for New Fields)

**What:** `loadProjectConfig` in `config.ts` merges environment variables over stored JSON at load time:
```typescript
googlePlayKeyPath: process.env['GOOGLE_PLAY_KEY_PATH'] ?? stored.googlePlayKeyPath,
```

**For v1.1:** If `iosUploader` should be overridable by env var (e.g., `IOS_UPLOADER=fastlane`), add it to the merge block in `config.ts`. This is not in current v1.1 scope but is the correct pattern if added.

---

## Anti-Patterns

### Anti-Pattern 1: Adding iOS-Specific Logic to startup.ts

**What people do:** Add the `isIosAvailable` guard in `startup.ts` because it "runs first."

**Why it's wrong:** Startup runs for every command, including Android-only and version bump flows. An iOS guard in startup incorrectly blocks non-iOS workflows on Linux/Windows CI.

**Do this instead:** Add the guard at the top of each iOS-capable command's action handler. `getStartupContext().checkResults` is already populated — the data is available without any additional work.

### Anti-Pattern 2: Creating ui/welcome.ts

**What people do:** Create a dedicated welcome screen module because the first-run experience "feels different" from the regular header.

**Why it's wrong:** It would be called from exactly one location in `startup.ts`. The existing `header.ts` already exports both `renderHeader` (string, for testing) and `showHeader` (print). Adding a welcome module creates an unnecessary boundary.

**Do this instead:** Enhance `header.ts` with an optional parameter or an additional named export if the visual difference is significant. Keep tool-identity display in one file.

### Anti-Pattern 3: Reading Config Directly in Deploy Flows

**What people do:** Add a `fs.readJson` call in `deploy-ios.ts` to read the other platform's last deployed version from the config file directly, rather than accessing it from `projectConfig`.

**Why it's wrong:** The config layer in `config.ts` applies env-var overlay and uses the atomic write pattern. Bypassing it with raw `fs.readJson` reads stale data (no env overlay) and creates a second read path with different semantics.

**Do this instead:** Add `lastDeployedIosVersion` and `lastDeployedAndroidVersion` to `ProjectConfig` in `types/config.ts`. The `projectConfig` object passed to each deploy flow already contains all config fields, including the new ones.

---

## Build Order for v1.1 Implementation

Dependencies determine order. Later items depend on earlier ones being complete.

```
Step 1 — package.json                              [independent]
  └── Add "fd" bin entry
      No code changes, no build required to test the entry

Step 2 — src/types/config.ts                       [independent, do first]
  └── Add lastDeployedIosVersion, lastDeployedAndroidVersion fields
      Required before modifying deploy flows that read/write them

Step 3 — src/ui/prompts.ts                         [independent]
  └── Add missing fields to promptEditProject
      ProjectConfig already has all target fields; no dependency on Step 2

Step 4 — src/ui/header.ts                          [independent]
  └── Enhance visual design / first-run welcome banner
      Then update startup.ts runFirstRunWizard() to use enhanced header

Step 5 — src/utils/deploy-ios.ts                   [requires Step 2]
  ├── Add version-sync check (reads lastDeployedAndroidVersion)
  ├── Write lastDeployedIosVersion on upload success
  └── Read iosUploader as select default; save preference on change

Step 6 — src/utils/deploy-android.ts               [requires Step 2]
  ├── Add version-sync check (reads lastDeployedIosVersion)
  └── Write lastDeployedAndroidVersion on upload success

Step 7 — src/utils/play-key.ts                     [independent, conditional]
  └── Add env-var alias if renaming GOOGLE_PLAY_SERVICE_ACCOUNT_KEY

Step 8 — commands/ios.ts, beta.ts, release.ts, ui/menu.ts  [independent]
  └── Add isIosAvailable guard
      isIosAvailable already exported from utils/checks.ts — no changes there
```

**Parallelizable:** Steps 1, 3, 4, and 7 are fully independent and can be done simultaneously. Steps 5 and 6 require Step 2. Step 8 can be done any time — `isIosAvailable` already exists.

---

## Integration Points

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| `commands/*.ts` ↔ `startup.ts` | `getStartupContext()` singleton read | Commands are read-only; startup is sole writer |
| `deploy-ios.ts` / `deploy-android.ts` ↔ `config.ts` | `saveProjectConfig()` calls | Flows mutate config on the fly (credential saves, version sync writes) |
| `deploy-ios.ts` / `deploy-android.ts` ↔ `types/config.ts` | Direct type import | New fields added here propagate to all consumers automatically |
| `ui/prompts.ts` ↔ `utils/config.ts` | `sanitizeProjectName` import only | One utility imported; no risk |
| `ui/menu.ts` ↔ `commands/*.ts` | Imports `runVersionFlow`, `runChangelogFlow`, `runScreenshotsFlow` | Acceptable: menu is an alternative command entry path |
| `commands/*.ts` ↔ `utils/checks.ts` | `isIosAvailable()` import | Added in v1.1; no circular risk |

### External Services

| Service | Integration Point | Notes |
|---------|------------------|-------|
| xcrun altool | `utils/ios-upload.ts` | macOS-only; guarded by isIosAvailable at command level after v1.1 fix |
| Google Play API | `utils/play-key.ts`, `utils/android-upload.ts` | Cross-platform; no OS guard needed |
| Fastlane | `utils/ios-upload.ts`, `utils/android-upload.ts` | Optional; presence checked at upload time |
| npm registry | `package.json` bin entries | `fd` alias added here |

---

## Sources

- Direct inspection of `/Users/mohd/Projects/deployCLI/src/` — all relevant source files read 2026-02-25:
  - `src/index.ts`, `src/startup.ts`, `src/types/config.ts`
  - `src/utils/deploy-ios.ts`, `src/utils/deploy-android.ts`, `src/utils/play-key.ts`, `src/utils/api-key.ts`
  - `src/utils/config.ts`, `src/utils/checks.ts`, `src/utils/ios-upload.ts`
  - `src/commands/ios.ts`, `src/commands/projects.ts`
  - `src/ui/header.ts`, `src/ui/menu.ts`, `src/ui/prompts.ts`
  - `package.json`, `tsup.config.ts`

---

*Architecture research for: Flutter Deploy CLI v1.1 feature integration*
*Researched: 2026-02-25*
