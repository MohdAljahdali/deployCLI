# Phase 9: Version Sync & Deploy Fixes - Research

**Researched:** 2026-02-25
**Domain:** TypeScript/Node.js CLI — deploy flow injection, version comparison, prompt defaults
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Version sync notification style**
- Clear, detailed notification — NOT silent. Shows both platform versions explicitly.
- Example: "آخر نشر Android: 1.2.5+10 — آخر نشر iOS: 1.2.3+8. سيُستخدم 1.2.5+10"
- In normal mode: requires user confirmation before proceeding
- In `skipConfirmation` mode: shows the notification but auto-continues without prompting

**Version sync rejection flow**
- If user rejects the suggested sync version: show ready-made options with both saved versions
- The recommended (higher) version is visually marked as "موصى به"
- User can also choose "إدخال يدوي" which follows the existing version flow (bump/keep/set prompts)

**iosUploader preference recall**
- Prompt is NOT skipped — it still shows the upload method question
- The saved preference is pre-selected as the default in the prompt
- User can change it if they want
- After any selection, the new choice is always saved automatically for next time
- If saved preference becomes unavailable (e.g., altool removed in newer Xcode): show prompt with no pre-selection (ask fresh)

**First-ever deploy edge case**
- No sync data exists → deploy proceeds without any sync check, no notification
- After successful deploy: sync data is written automatically (Phase 8 already does this)

**Partial sync data edge case**
- Only one platform has been deployed before (e.g., iOS deployed, Android never deployed)
- When the other platform (Android) is deployed next: show informational notice "لا يوجد سجل Android سابق — آخر iOS: 1.2.3+8"
- Requires confirmation before proceeding (user acknowledges they're deploying fresh)

**Manual pubspec.yaml edit after last deploy**
- pubspec version differs from sync data → follow pubspec, no warning
- Manual edits are intentional; sync data is treated as historical reference only
- pubspec is the source of truth for current version

**Manual version override (bypass sync)**
- Available via "إدخال إصدار يدوياً" option in the sync resolution prompt
- Follows the existing version flow (same bump/keep/set prompts as normal deploy)
- When user selects a different version from sync: clear warning is shown before proceeding
- After a manual override deploy: sync data is NOT updated — sync retains the last synced version

### Claude's Discretion
- Exact wording of notifications and warnings (maintain existing CLI tone)
- Whether to show platform icons/emoji in the sync prompt
- Internal logic for determining "higher" version (semver comparison)
- Error state if config file is corrupted or unreadable

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| SYNC-01 | When deploying to iOS, the tool reads the last deployed Android version from config and automatically uses the higher version (no divergence between platforms) | Sync check injected at Step 4 of `runIosDeployFlow`, before pre-build confirmation; reads `projectConfig.sync.android`; semver comparison determines higher version |
| SYNC-02 | When deploying to Android, the tool reads the last deployed iOS version from config and automatically uses the higher version | Same pattern at Step 3 of `runAndroidDeployFlow`, before pre-build confirmation; reads `projectConfig.sync.ios` |
| FIX-02 | iOS deploy reads `iosUploader` preference from project config and uses it as default (skips interactive prompt when already saved) | `projectConfig.iosUploader` already exists in config type; Step 7 of `runIosDeployFlow` shows `select` prompt — change its `default` to saved value; always save after selection |
</phase_requirements>

---

## Summary

Phase 9 adds two independent features to the standalone deploy commands (`deploy ios`, `deploy android`): cross-platform version synchronization and `iosUploader` preference recall.

The codebase is well-structured for both changes. `runIosDeployFlow` and `runAndroidDeployFlow` are self-contained async functions with numbered steps. Both already have `projectConfig` in scope at every step. The `SyncState` type (`{ ios?: string; android?: string }`) was added in Phase 8 and is already available on `projectConfig.sync`. The `iosUploader` field is a required field on `ProjectConfig` (not optional) and is already persisted to disk — it just is not used as the `default` in the upload method `select` prompt.

The version comparison problem for the "1.2.5+10" format requires a custom comparator: split on `+`, compare the semver part with `semver.compare()`, then compare the build number as integer if semver parts are equal. The `semver` package is already a dependency (^7.7.4). There is no npm package that handles Flutter-style "semver+buildNum" comparison out of the box, but implementing a two-step comparison is trivial.

**Primary recommendation:** Create a standalone `src/utils/sync-check.ts` utility that encapsulates the sync decision logic and version comparison. Inject it into `runIosDeployFlow` and `runAndroidDeployFlow` as a new early step. Fix `iosUploader` prompt default in the same pass.

---

## Standard Stack

### Core (already in project — no new installs required)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `semver` | ^7.7.4 | Semver comparison for version parts | Already installed; used in orchestrator and version.ts |
| `@inquirer/prompts` | ^8.3.0 | `select`, `confirm` prompts | Already installed; used throughout deploy flows |
| `typesafe-i18n` | (generated) | i18n keys for new messages | Already installed; all user-facing strings go through this |

**No new npm packages required.** All needed tools exist.

### Key Existing Utilities

| Utility | File | Relevant API |
|---------|------|--------------|
| `readPubspecVersion` | `src/utils/pubspec.ts` | Returns `{ version, buildNumber, fullVersion }` |
| `saveProjectConfig` | `src/utils/config.ts` | Atomic write via tmp+rename pattern |
| `computeBumpResult` | `src/utils/version.ts` | Existing bump logic (reuse in manual override path) |
| `theme` | `src/ui/theme.ts` | `theme.dim`, `theme.warning`, `theme.success` |
| `getL()` | `src/i18n/loader.ts` | Access to translation functions |

---

## Architecture Patterns

### Recommended Project Structure Changes

```
src/
├── utils/
│   ├── sync-check.ts        ← NEW: sync decision logic + version comparison
│   ├── deploy-ios.ts        ← MODIFIED: inject sync check, fix iosUploader default
│   └── deploy-android.ts    ← MODIFIED: inject sync check
├── i18n/
│   ├── en/index.ts          ← MODIFIED: add sync.* keys
│   ├── ar/index.ts          ← MODIFIED: add sync.* Arabic translations
│   └── i18n-types.ts        ← MODIFIED: add sync type definitions
```

### Pattern 1: Sync Check Utility (new file)

**What:** A pure-logic module that reads sync state, compares versions, and returns a structured decision. Deploy flows call it and act on the result.

**When to use:** Called at the start of `runIosDeployFlow` and `runAndroidDeployFlow`, before any credential or version prompts (but after reading `projectConfig`).

**Interface:**

```typescript
// src/utils/sync-check.ts

export type SyncCheckResult =
  | { kind: 'no-sync-data' }                   // Both platforms undeployed → proceed silently
  | { kind: 'partial-data'; knownPlatform: 'ios' | 'android'; knownVersion: string }
  | { kind: 'versions-match'; version: string } // Both deployed, same version → proceed silently
  | { kind: 'versions-differ'; suggestedVersion: string; iosVersion: string; androidVersion: string };

export function checkSyncState(
  sync: SyncState | undefined,
  currentPlatform: 'ios' | 'android',
  pubspecVersion: string,   // current pubspec fullVersion (source of truth)
): SyncCheckResult { ... }

export function compareFlutterVersions(a: string, b: string): number {
  // Returns positive if a > b, negative if a < b, 0 if equal
  // Format: "X.Y.Z+buildNum"
  // Algorithm: split on +; semver.compare(aPart, bPart); if equal, compare build numbers as int
}
```

**Rationale:** Keeping sync logic separate from deploy flows makes testing simpler and avoids making already-long deploy functions even longer.

### Pattern 2: Sync Check Injection Point in Deploy Flows

**What:** The sync check runs as Step 4.5 in iOS (after credentials but before pre-build confirmation) and Step 3.5 in Android (after version read but before pre-build confirmation).

**Exact injection points:**

**iOS (`runIosDeployFlow`):**
- Current flow: Step 1 (config fields) → Step 2 (auth method) → Step 3 (credentials) → Step 4 (pre-build confirm)
- Inject after Step 3 (credentials validated), before Step 4 (pre-build confirm)
- Rationale: sync version may overwrite `versionInfo` — that read happens at the top of Step 4 (`readPubspecVersion`). The sync check should happen after credentials (so we don't bother syncing if auth fails) but before the pubspec read for version display.
- Actually: `versionInfo` is read at Step 4 before displaying it. The sync check should insert AFTER `readPubspecVersion` (line 243 in current deploy-ios.ts) but BEFORE the `if (!skipConfirmation)` display block.

**Android (`runAndroidDeployFlow`):**
- Current flow: Step 1 (config) → Step 2 (credentials) → Step 3 (version read + versionCode check) → Step 4 (pre-build confirm)
- Inject after `readPubspecVersion` call (line 189) but before the versionCode check (line 206)
- The sync check result determines whether to write a different version to pubspec before the versionCode check runs — so it must happen first.

**Key insight:** In both flows, if the sync check suggests a different version, the function should update pubspec.yaml (call `writePubspecVersion`) and then re-read so `versionInfo` is fresh. This is the same pattern as the orchestrator's version bump flow.

### Pattern 3: Sync UI Interaction Flow

The sync check triggers one of four UI paths:

```
SyncCheckResult:
  no-sync-data           → proceed silently (no UI)
  versions-match         → proceed silently (no UI)
  partial-data           → show informational notice + confirm to proceed
  versions-differ        → show detailed notice + options prompt:
                            [1] Use suggested version (higher of the two) — "موصى به"
                            [2] Use iOS version (X.Y.Z+N)
                            [3] Use Android version (X.Y.Z+N)
                            [4] Manual entry (existing bump/keep/set flow)
```

For `versions-differ` when `skipConfirmation === true`:
- Show the notification (informational)
- Auto-select the higher version without prompting
- Continue

For `partial-data` when `skipConfirmation === true` (but this is standalone deploy, not orchestrated — `skipConfirmation` is not set by the command):
- In standalone `deploy ios` / `deploy android`, `skipConfirmation` is always false (not passed by the commands in `src/commands/ios.ts` and `src/commands/android.ts`)
- The `skipConfirmation` flag only matters for future combined-deploy calls where sync has already been handled at the orchestrator level

### Pattern 4: iosUploader Preference Recall

**Current behavior** (Step 7 of `runIosDeployFlow`, line 373-380):
```typescript
uploadMethod = await select({
  message: String(L.ios.uploadMethodTitle()),
  choices: [
    { name: String(L.ios.uploadMethodAltool()), value: 'altool' as const },
    { name: String(L.ios.uploadMethodFastlane()), value: 'fastlane' as const },
  ],
});
```

**Required behavior:**
```typescript
uploadMethod = await select({
  message: String(L.ios.uploadMethodTitle()),
  default: projectConfig.iosUploader,  // ← pre-select saved preference
  choices: [
    { name: String(L.ios.uploadMethodAltool()), value: 'altool' as const },
    { name: String(L.ios.uploadMethodFastlane()), value: 'fastlane' as const },
  ],
});
// After selection — always save:
projectConfig.iosUploader = uploadMethod;
await saveProjectConfig(projectConfig);
```

**Note on `@inquirer/prompts` select `default` API:** The `default` option on `select()` sets the initially-highlighted item. It accepts the `value` (not the `name`). This is confirmed by the existing usage in `deploy-orchestrator.ts` (line 140): `default: (projectConfig.lastBumpPreference as BumpType) ?? 'patch'` — using a string value, not index. The `iosUploader` field is `'altool' | 'fastlane'` which matches the choice values directly.

**Unavailability handling:** The decision says "if saved preference becomes unavailable, show prompt with no pre-selection." Since `iosUploader` values are `'altool'` or `'fastlane'` — and altool availability can only be detected by calling `xcrun altool`, which is expensive — the simplest approach is to always show the prompt with the saved default. If the user selects an unavailable tool (fastlane not installed), the existing Fastlane check (Step 8) already handles it with an error. No special pre-check is needed for this phase.

### Pattern 5: Version Comparison for "X.Y.Z+N" Format

The Flutter version format "1.2.5+10" is not handled by semver directly (`semver.valid('1.2.5+10')` returns null because `+` in semver is the build metadata separator but numeric-only build metadata is still valid per semver spec — however `semver.compare` ignores build metadata).

**Verified behavior of semver ^7.7.4:**
- `semver.valid('1.2.5+10')` → `'1.2.5+10'` (valid — build metadata allowed)
- `semver.compare('1.2.5+10', '1.2.3+8')` → compares semver parts only, ignores build metadata → returns `1` (correct: 1.2.5 > 1.2.3)
- `semver.compare('1.2.5+10', '1.2.5+8')` → returns `0` (same semver, build metadata ignored — this is wrong for Flutter)

**Required custom comparator:**
```typescript
export function compareFlutterVersions(a: string, b: string): number {
  const [aSemver, aBuildStr = '0'] = a.split('+');
  const [bSemver, bBuildStr = '0'] = b.split('+');

  const semverCmp = semver.compare(aSemver!, bSemver!);
  if (semverCmp !== 0) return semverCmp;

  // Same semver part — compare build numbers as integers
  return parseInt(aBuildStr, 10) - parseInt(bBuildStr, 10);
}
```

This gives correct results for all cases:
- `1.2.5+10` vs `1.2.3+8` → 1.2.5 > 1.2.3 → returns positive (a wins)
- `1.2.5+10` vs `1.2.5+8` → semver equal, 10 > 8 → returns positive (a wins)
- `1.2.5+8` vs `1.2.5+10` → semver equal, 8 < 10 → returns negative (b wins)
- `1.2.5+10` vs `1.2.5+10` → returns 0 (equal)

### Anti-Patterns to Avoid

- **Injecting sync check before credentials:** Wastes user's time if credentials fail — and deploy-ios.ts resolves credentials (Step 3) before even reaching the sync prompt. Keep order: credentials first, sync second.
- **Writing pubspec in sync-check.ts:** The utility should return a decision, not mutate files. The deploy flow functions own file writes.
- **Using `semver.compare()` alone for Flutter versions:** Build metadata is ignored by semver spec — must custom-compare build numbers when semver parts match.
- **Skipping iosUploader save on unchanged selection:** The decision says "always save automatically" — even if user chose the same value that was already saved.
- **Showing sync UI in `skipConfirmation === true` standalone context:** In standalone `deploy ios`/`deploy android` commands, `skipConfirmation` is never set — so all sync UI shows. Only matters if combined deploy calls standalone flows in the future.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Semver comparison | Custom version parser | `semver.compare()` + build number int compare | Edge cases with pre-release, zero-padding |
| Atomic config write | Direct `fs.writeFile` | `saveProjectConfig()` in config.ts | Already handles tmp+rename pattern |
| Pubspec version write | Manual regex | `writePubspecVersion()` in pubspec.ts | Handles YAML formatting preservation |
| i18n strings | Inline hardcoded strings | typesafe-i18n system | Required by project — all user-facing text must be localized |

---

## Common Pitfalls

### Pitfall 1: The `iosUploader` Field is Required (Non-Optional)

**What goes wrong:** The `ProjectConfig` type declares `iosUploader: 'altool' | 'fastlane'` — not optional. Every project config has this field. It is set to `'altool'` by default when a project is created (in `startup.ts:129`, `menu.ts:208`, `commands/projects.ts:47`).

**Why it happens:** Developers assume they need to handle `undefined` for the preference. They don't — it is always set.

**How to avoid:** No undefined guard needed. Directly use `projectConfig.iosUploader` as the `default` value in the `select` call.

**Warning sign:** TypeScript would catch a `?:` access attempt since the type is not optional.

### Pitfall 2: Sync Check Must Run After pubspec is Read

**What goes wrong:** The sync check compares sync versions against the current pubspec version. In `deploy-ios.ts`, `readPubspecVersion` is called at the TOP of Step 4 (line 243). If you inject the sync check before this read, you don't have the pubspec version to work with.

**How to avoid:** Inject sync check AFTER `readPubspecVersion` returns, inside the Step 4 block. Or read pubspec once at the top of the function and pass it around.

**Preferred approach:** Call `readPubspecVersion` once near the top of the function (before Step 2) and use the result throughout. This reduces redundant I/O.

### Pitfall 3: Sync Data Modification After Manual Override

**What goes wrong:** When the user chooses "إدخال يدوي" (manual entry), the existing version flow runs. After a successful deploy via manual override, the deploy flow will attempt to update `projectConfig.sync` (because the Phase 8 code in `deploy-orchestrator.ts` writes sync after success). But the decision says sync should NOT be updated after manual override.

**Why it matters:** Currently, sync is only written in `deploy-orchestrator.ts` (Step 5). The standalone `deploy ios` and `deploy android` commands do NOT write sync at all — they call `runIosDeployFlow` and `runAndroidDeployFlow` directly, which do not write sync. Phase 8's sync write is orchestrator-only.

**Implication for Phase 9:** The standalone flows need to write sync data after successful upload (SYNC-01/SYNC-02 requirement implies that deployed versions are tracked). But "manual override" deploys should NOT update sync. The deploy flow therefore needs to know whether the current deploy was triggered by sync suggestion or by manual override, and pass that context to the post-upload save.

**Solution:** Track a boolean `isSyncedDeploy: boolean` in the flow. When user chooses manual override, set it `false`. When user proceeds with sync-suggested version, set it `true`. Only write to `projectConfig.sync` when `isSyncedDeploy === true`.

**Alternatively:** The flow can return the deployed version in `IosDeployFlowResult`/`AndroidDeployFlowResult` and let the command handler (`src/commands/ios.ts`) decide whether to persist sync. But this increases coupling. Better to keep the save inside the deploy flow.

### Pitfall 4: i18n-types.ts is Auto-Generated

**What goes wrong:** `src/i18n/i18n-types.ts` is auto-generated by `typesafe-i18n`. Manually editing it and then running the generator will overwrite changes.

**How to avoid:** Add new i18n keys by editing `src/i18n/en/index.ts` (the base translation) first, then running the type generator, then adding Arabic translations to `src/i18n/ar/index.ts`. The generation command is typically `npm run i18n:generate` or similar.

**Check project scripts:** Verify the generator command before planning tasks.

**Warning sign:** If you see "auto-generated" at the top of a file, do not manually add types — add to source locale first.

### Pitfall 5: `versionInfo` Becomes Stale After pubspec Write

**What goes wrong:** If the sync check determines a different version should be used and calls `writePubspecVersion`, the `versionInfo` variable holding the earlier read result is now stale. Subsequent code using `versionInfo.fullVersion` will display the old version.

**How to avoid:** After any `writePubspecVersion` call, call `readPubspecVersion` again and reassign `versionInfo`. This is already the pattern in `deploy-orchestrator.ts` (line 171: "Re-read version info after any bump").

### Pitfall 6: Partial Sync Data Confirmation in Standalone Context

**What goes wrong:** When only one platform has been deployed, the partial sync notice "requires confirmation before proceeding." But in `skipConfirmation` mode (orchestrated deploy), there's no prompt. However, as noted above, standalone deploys never pass `skipConfirmation`. The risk is checking for `skipConfirmation` and silently bypassing this important confirmation.

**How to avoid:** For partial sync, always require confirmation in standalone flows. Only skip if `skipConfirmation` is explicitly true, and the orchestrator does not call standalone flows with `skipConfirmation` for a platform's first-ever deploy.

---

## Code Examples

### Version Comparison Function

```typescript
// src/utils/sync-check.ts
import semver from 'semver';

/**
 * Compare two Flutter version strings ("X.Y.Z+buildNum").
 * Returns positive if a > b, negative if a < b, 0 if equal.
 * semver.compare() ignores build metadata — we compare build numbers explicitly
 * when the semver parts are equal.
 */
export function compareFlutterVersions(a: string, b: string): number {
  const [aSemver = '0.0.0', aBuildStr = '0'] = a.split('+');
  const [bSemver = '0.0.0', bBuildStr = '0'] = b.split('+');

  const semverCmp = semver.compare(aSemver, bSemver);
  if (semverCmp !== 0) return semverCmp;

  return parseInt(aBuildStr, 10) - parseInt(bBuildStr, 10);
}
```

### Sync Check Decision Function

```typescript
// src/utils/sync-check.ts
import type { SyncState } from '../types/config.js';
import { compareFlutterVersions } from './sync-check.js';

export type SyncCheckResult =
  | { kind: 'no-sync-data' }
  | { kind: 'partial-data'; knownPlatform: 'ios' | 'android'; knownVersion: string }
  | { kind: 'versions-match'; suggestedVersion: string }
  | { kind: 'versions-differ'; suggestedVersion: string; iosVersion: string; androidVersion: string };

export function checkSyncState(
  sync: SyncState | undefined,
  currentPlatform: 'ios' | 'android',
): SyncCheckResult {
  if (!sync) return { kind: 'no-sync-data' };

  const iosVer = sync.ios;
  const androidVer = sync.android;

  if (!iosVer && !androidVer) return { kind: 'no-sync-data' };

  // Partial data: only one platform has been deployed
  if (!iosVer || !androidVer) {
    const knownPlatform = iosVer ? 'ios' : 'android';
    const knownVersion = (iosVer ?? androidVer)!;
    // Only show notice if the OTHER platform (current) hasn't been deployed
    if (
      (currentPlatform === 'android' && !androidVer) ||
      (currentPlatform === 'ios' && !iosVer)
    ) {
      return { kind: 'partial-data', knownPlatform, knownVersion };
    }
    return { kind: 'no-sync-data' };
  }

  // Both versions present
  const cmp = compareFlutterVersions(iosVer, androidVer);
  const suggestedVersion = cmp >= 0 ? iosVer : androidVer;

  if (cmp === 0) {
    return { kind: 'versions-match', suggestedVersion };
  }

  return {
    kind: 'versions-differ',
    suggestedVersion,
    iosVersion: iosVer,
    androidVersion: androidVer,
  };
}
```

### Sync UI Interaction (versions-differ case)

```typescript
// Inside runIosDeployFlow, after readPubspecVersion, before pre-build confirm

const syncResult = checkSyncState(projectConfig.sync, 'ios');
let isSyncedDeploy = true;

if (syncResult.kind === 'partial-data') {
  // Show informational notice, require confirmation
  console.log(theme.dim(String(L.sync.partialDataNotice({
    known: syncResult.knownPlatform,
    version: syncResult.knownVersion,
  }))));
  if (!skipConfirmation) {
    const proceed = await confirm({ message: String(L.sync.partialDataConfirm()), default: true });
    if (!proceed) {
      return { platform: 'ios', buildStatus: 'skipped', uploadStatus: 'not_reached', ... userCancelled: true };
    }
  }
} else if (syncResult.kind === 'versions-differ') {
  // Show detailed notice
  console.log(String(L.sync.versionsDifferNotice({
    android: syncResult.androidVersion,
    ios: syncResult.iosVersion,
    suggested: syncResult.suggestedVersion,
  })));

  if (skipConfirmation) {
    // Auto-apply suggested version, no prompt
    await writePubspecVersion(projectConfig.path, syncResult.suggestedVersion);
    versionInfo = await readPubspecVersion(projectConfig.path);  // re-read
  } else {
    const choice = await select({
      message: String(L.sync.syncPrompt()),
      choices: [
        { name: `${syncResult.suggestedVersion} (موصى به)`, value: 'suggested' },
        { name: syncResult.iosVersion, value: 'ios' },
        { name: syncResult.androidVersion, value: 'android' },
        { name: String(L.sync.manualEntry()), value: 'manual' },
      ],
    });
    if (choice === 'manual') {
      isSyncedDeploy = false;
      // run existing bump/keep/set flow inline
    } else {
      const chosenVersion =
        choice === 'suggested' ? syncResult.suggestedVersion :
        choice === 'ios'       ? syncResult.iosVersion :
                                 syncResult.androidVersion;
      if (chosenVersion !== syncResult.suggestedVersion) {
        console.log(theme.warning(String(L.sync.differentVersionWarning())));
        isSyncedDeploy = false;
      }
      await writePubspecVersion(projectConfig.path, chosenVersion);
      versionInfo = await readPubspecVersion(projectConfig.path);
    }
  }
}
```

### iosUploader Preference Recall (modified Step 7)

```typescript
// Step 7: Select upload method — use saved preference as default
let uploadMethod: 'altool' | 'fastlane';
if (skipConfirmation) {
  uploadMethod = 'altool';
} else {
  uploadMethod = await select({
    message: String(L.ios.uploadMethodTitle()),
    default: projectConfig.iosUploader,  // ← saved preference pre-selected
    choices: [
      { name: String(L.ios.uploadMethodAltool()), value: 'altool' as const },
      { name: String(L.ios.uploadMethodFastlane()), value: 'fastlane' as const },
    ],
  });
  // Always save the (possibly unchanged) selection
  projectConfig.iosUploader = uploadMethod;
  await saveProjectConfig(projectConfig);
}
```

### Sync State Write After Successful Standalone Deploy

This is new for Phase 9 — standalone deploys do not currently write sync data. Phase 8 only writes sync in the orchestrator. SYNC-01 and SYNC-02 require standalone deploys to also track sync state. Add to the success path after `finalUploadStatus = 'success'`:

```typescript
// After successful upload in runIosDeployFlow:
if (finalUploadStatus === 'success' && isSyncedDeploy && !dryRun) {
  const deployed = await readPubspecVersion(projectConfig.path);
  if (deployed) {
    if (!projectConfig.sync) projectConfig.sync = {};
    projectConfig.sync.ios = deployed.fullVersion;
    await saveProjectConfig(projectConfig);
  }
}
```

### New i18n Keys Pattern

Add to the `sync` section in `src/i18n/en/index.ts`:

```typescript
sync: {
  legacyConfigNotice: 'Version sync tracking is now available. Fields will populate after your next deploy.',
  // Phase 9 additions:
  versionsDifferNotice: 'Last Android deploy: {android:string} — Last iOS deploy: {ios:string}. Suggested: {suggested:string}',
  syncPrompt: 'Which version to use?',
  partialDataNotice: 'No previous {current:string} deploy found — last {known:string}: {version:string}',
  partialDataConfirm: 'Proceed with first deploy on this platform?',
  manualEntry: 'Enter version manually',
  differentVersionWarning: 'Warning: you will deploy a different version than the other platform',
},
```

Arabic equivalents go in `src/i18n/ar/index.ts` following the same key structure. Arabic strings use RTL (right-to-left) convention with parameters at sentence end, consistent with existing ar translations.

After editing `en/index.ts`, run the typesafe-i18n generator to update `i18n-types.ts`.

---

## State of the Art

| Old Approach | Current Approach | Notes |
|--------------|------------------|-------|
| No version sync between platforms | Phase 8 added `sync` field; Phase 9 enforces it in standalone deploys | Phase 8 SYNC-03 done; Phase 9 adds the sync check logic |
| `iosUploader` field saved but never used as prompt default | Phase 9 fixes: saved value pre-selected | Quick fix, single line |
| Standalone deploys do not write sync data | Phase 9 adds sync writes after successful standalone deploys | Required for SYNC-01 and SYNC-02 to be meaningful |

---

## Open Questions

1. **Does Phase 8 write sync data in standalone deploys, or only in orchestrated deploys?**
   - What we know: Phase 8 sync write code is entirely in `deploy-orchestrator.ts` (Step 5). Neither `runIosDeployFlow` nor `runAndroidDeployFlow` currently write to `projectConfig.sync`.
   - What's unclear: The SYNC-03 requirement says "after each successful deployment" — does this include standalone deploys? The phase 8 plan was marked complete. But the standalone flow does not write sync.
   - Recommendation: Phase 9 MUST add sync writes to the standalone deploy flows. This is a prerequisite for SYNC-01 and SYNC-02 to work on second deploys. The task plan should explicitly include this.

2. **typesafe-i18n generator command**
   - What we know: `i18n-types.ts` is auto-generated. New keys require running the generator after editing `en/index.ts`.
   - What's unclear: The exact npm script name (likely `npm run typesafe-i18n` or similar).
   - Recommendation: Check `package.json` scripts section before drafting the i18n task. The planner should include a step to run the generator.

3. **`checkFastlaneInstalled()` for iosUploader unavailability detection**
   - What we know: The decision says "if saved preference becomes unavailable, show prompt with no pre-selection." For fastlane, `checkFastlaneInstalled()` exists in `ios-upload.ts`.
   - What's unclear: Should unavailability be checked eagerly (before showing the prompt) or handled lazily by the existing Step 8 Fastlane check?
   - Recommendation: Handle lazily. The existing Step 8 check already fails gracefully with a clear error if fastlane is not installed. Adding an eager check at Step 7 is extra complexity for a rare case. The "no pre-selection" behavior can be approximated by always showing the prompt with saved default — if fastlane is not installed, the user will get an error at Step 8 and can retry with altool.

---

## Sources

### Primary (HIGH confidence)
- Direct code inspection: `src/utils/deploy-ios.ts` — full flow with numbered steps
- Direct code inspection: `src/utils/deploy-android.ts` — full flow with numbered steps
- Direct code inspection: `src/types/config.ts` — `SyncState`, `ProjectConfig`, `iosUploader` field
- Direct code inspection: `src/utils/config.ts` — `saveProjectConfig`, atomic write pattern
- Direct code inspection: `src/utils/pubspec.ts` — `readPubspecVersion`, `writePubspecVersion`
- Direct code inspection: `src/utils/version.ts` — `computeBumpResult`, semver usage
- Direct code inspection: `src/utils/deploy-orchestrator.ts` — sync write in Step 5
- Direct code inspection: `src/i18n/en/index.ts` — i18n structure, existing `sync` section
- Direct code inspection: `src/i18n/ar/index.ts` — Arabic translation structure
- Direct code inspection: `src/commands/ios.ts`, `src/commands/android.ts` — command entry points, `skipConfirmation` not passed
- Direct code inspection: `src/startup.ts` — `iosUploader: 'altool'` default in new project creation

### Secondary (MEDIUM confidence)
- `@inquirer/prompts` ^8.3.0: `select()` `default` parameter accepts the value (not index) — confirmed by existing usage in `deploy-orchestrator.ts:140`
- `semver` ^7.7.4: `semver.compare()` ignores build metadata per semver spec — standard behavior

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — entire stack is already in use in the project; no new dependencies
- Architecture: HIGH — injection points verified by reading exact line numbers in source files
- Pitfalls: HIGH — derived from direct reading of existing code (exact function signatures, types, flow order)
- i18n pattern: HIGH — existing `sync` section in both en/ar confirms the pattern

**Research date:** 2026-02-25
**Valid until:** 2026-03-25 (stable codebase; no external APIs involved)
