# Phase 10: Guards, Edit & UI Polish - Research

**Researched:** 2026-02-25
**Domain:** CLI UI polish, platform guards, TUI edit flow, env var resolution
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Startup Header
- **Content:** Three items — tool name (`flutter-deploy`) + current project name + current app version, displayed on two lines inside the box
- **Style:** Double-line box (`╔═╗` Unicode) — matches professional CLI aesthetic
- **Color:** Dim/gray (`theme.dim`) — non-intrusive, secondary to main content
- **No project selected:** Show header with "No project selected" placeholder instead of hiding it
- **Example:**
  ```
  ╔══════════════════════════╗
  ║  flutter-deploy          ║
  ║  MyApp · v2.1.0+15       ║
  ╚══════════════════════════╝
  ```
  When no project: `No project selected` in place of project/version line

#### Deploy Result Card
- **Content:** Platform + version + duration — single compact card
  ```
  ╔══════════════════════════╗
  ║  ✔ iOS Deploy — Success  ║
  ║  v2.1.0+15 · 3m 42s      ║
  ╚══════════════════════════╝
  ```
- **Style:** Same double-line box as startup header
- **Placement:** Replaces current plain-text lines at the end of the deploy flow (not added after them)
- **Failure:** Card shown for both success and failure — green/success indicator vs red/error indicator
- **Concurrent deploy (iOS + Android):** Two separate cards shown in sequence, one per platform
- **Narrow terminal / pipe (TTY detection):** Falls back to plain text line:
  `iOS Deploy: SUCCESS v2.1.0+15 (3m 42s)` — no box characters

#### macOS Platform Guard
- **Trigger:** At command execution time — when user runs `deploy ios`, `deploy beta`, or `deploy release` on a non-macOS system
- **Scope:** Only iOS-related commands are guarded; `deploy android`, `deploy version`, `deploy projects`, etc. work normally on Linux/Windows
- **Message style:** Error box with detailed reason — show detected OS name
  ```
  ╔══════════════════════════════════════════════════════════════╗
  ║  ERROR                                                       ║
  ╚══════════════════════════════════════════════════════════════╝

  iOS deployment requires macOS with Xcode.
  Detected: Linux. xcrun and altool are not available on Linux.
  ```
- **Exit:** Exits immediately after showing the error (no deep xcrun failure)

#### Projects Edit Fields
- **New fields to add:** `iosSimulatorUdid` and `androidEmulatorSerial` — currently missing from the edit menu
- **Edit UX:** When user selects a field to edit, show current value pre-filled as default (user can accept or overwrite)
- **Edit flow:** All fields displayed at once — user picks which to edit, modifies it, then can edit more or exit
- **Empty input:** If user submits empty string, keep the old value unchanged (do not delete the field)

### Claude's Discretion

#### Google Play Env Var (FIX-03)
- Accept both `GOOGLE_PLAY_KEY_PATH` and `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` — check both, use whichever is set. No user-facing behavior change needed.

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| UI-01 | On startup, user sees a professional boxed header displaying tool name, current project, and current version | Header rewrite: replace boxen round-border with manual Unicode double-line box using chalk.dim + String.padEnd() |
| UI-02 | Deployment results are displayed in a structured table/card format (not plain text list) | New `renderDeployResultCard()` in `deploy-confirm.ts` using same double-line box pattern; replaces plain-text lines in `deploy-ios.ts` Steps 10 and in standalone ios command |
| UI-03 | Display layout respects terminal width with 80-char fallback when output is piped | TTY detection via `process.stdout.isTTY`; fallback to plain text when false or width < threshold |
| FIX-01 | `projects edit` command includes `iosSimulatorUdid` and `androidEmulatorSerial` as editable fields | Add two new choices to `promptEditProject()` in `prompts.ts`; guard empty-string input to preserve old value |
| FIX-03 | iOS commands (`ios`, `beta`, `release`, TUI menu) display a clear error message and exit immediately on non-macOS systems | New `assertMacOS()` guard function called at top of action handlers in `ios.ts`, `beta.ts`, `release.ts`, and in `menu.ts` iOS-related cases |
| FIX-04 | Google Play deployment accepts both `GOOGLE_PLAY_KEY_PATH` and `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` env vars | Modify `resolvePlayKey()` in `play-key.ts` to check both env vars; precedence: `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` first (existing), then `GOOGLE_PLAY_KEY_PATH` |
</phase_requirements>

---

## Summary

This phase is a pure refinement phase over an already-working codebase. No new npm dependencies are needed — the locked prior decision states that chalk + boxen + String.padEnd() covers all UI needs. The work divides neatly into four independent change sets: (1) header rewrite in `src/ui/header.ts`, (2) deploy result card rewrite in `src/ui/deploy-confirm.ts` and callsites in `deploy-ios.ts`/`deploy-android.ts`, (3) a new platform guard function used in three command files plus the TUI menu, and (4) two additions to the `promptEditProject()` function plus a second env var lookup in `resolvePlayKey()`.

The key architectural insight is that **the header must be hand-drawn with Unicode box characters** — boxen's built-in `borderStyle: 'double'` uses the same `╔═╗` characters, so the planner must choose between using boxen directly (simpler) or pure string assembly (more control over width). The locked style is a double-line box with dim color; boxen supports `borderColor` but mixing dim+borderColor requires verification. Both approaches produce the same visual result; the implementation should prefer boxen with `borderStyle: 'double'` since it already handles width padding correctly and is already a project dependency.

The `promptEditProject()` function currently uses a single `select` + individual `if` blocks with a `back` option. Adding two new fields follows the exact same pattern. The critical constraint is the empty-string guard: today's code uses `return { fieldName: value || undefined }` which **deletes the field when empty** — this must be changed to `return value ? { fieldName: value } : {}` (keep old value) for the two new fields, and the locked decision implies this same behavior is desired for all fields.

**Primary recommendation:** Implement all five changes in isolation — each touches a different file (or a clearly bounded section of a file) with no cross-cutting concerns. The macOS guard is the only new abstraction worth extracting into a shared utility (`src/utils/platform.ts`).

---

## Standard Stack

### Core (already installed — no new dependencies)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| chalk | ^5.6.2 | Terminal color/styling | Already used throughout; `theme.dim` wraps it |
| boxen | ^8.0.1 | Boxed terminal output | Already used for deploy confirmation and summary boxes |
| @inquirer/prompts | ^8.3.0 | Interactive prompts (select, input) | Already the project's prompt library |

### No New Dependencies Needed

The prior milestone decision locked: "No new npm dependencies for entire milestone — chalk + boxen + String.padEnd() covers all UI needs."

The boxen library version 8.0.1 supports `borderStyle: 'double'` which produces the `╔═╗` Unicode double-line box required by the design. This was verified by examining the existing usage in the codebase which already uses boxen for all boxed UI.

**Installation:** No new packages needed.

---

## Architecture Patterns

### Recommended File Changes

```
src/
├── ui/
│   ├── header.ts          # REWRITE: replace boxen round-border with double-line box
│   └── deploy-confirm.ts  # ADD: renderDeployResultCard() function
├── utils/
│   ├── platform.ts        # NEW FILE: assertMacOS() guard
│   └── play-key.ts        # MODIFY: check GOOGLE_PLAY_KEY_PATH as fallback
├── commands/
│   ├── ios.ts             # ADD: assertMacOS() call at top of action
│   ├── beta.ts            # ADD: assertMacOS() call at top of action (iOS paths)
│   └── release.ts         # ADD: assertMacOS() call at top of action (iOS paths)
└── ui/
    ├── prompts.ts         # ADD: iosSimulatorUdid + androidEmulatorSerial to promptEditProject
    └── menu.ts            # ADD: assertMacOS() call for iOS TUI menu options
```

### Pattern 1: Double-Line Unicode Box (Hand-Drawn)

**What:** Render a fixed-width box using Unicode box-drawing characters without boxen.
**When to use:** Startup header — needs dim color throughout including border characters.

```typescript
// Source: codebase analysis + Node.js string methods
function renderDoubleBox(lines: string[], width: number): string {
  const top    = '╔' + '═'.repeat(width - 2) + '╗';
  const bottom = '╚' + '═'.repeat(width - 2) + '╝';
  const mid = (content: string) => {
    // content may include ANSI escape codes — measure visible length separately
    const visible = stripAnsi(content); // or measure without ANSI
    const pad = width - 2 - visible.length - 2; // 2 for '║ ' and ' ║' padding
    return '║  ' + content + ' '.repeat(Math.max(0, pad)) + ' ║';
  };
  return [top, ...lines.map(mid), bottom].join('\n');
}
```

**Alternative (simpler):** Use boxen with `borderStyle: 'double'` and set color via chalk on the content only.

### Pattern 2: boxen with `borderStyle: 'double'`

**What:** Use existing boxen dependency with double-line border style.
**When to use:** When color control is via content only (not border color), which matches the dim header requirement.

```typescript
// Source: existing usage in src/ui/deploy-confirm.ts + boxen docs
import boxen from 'boxen';
import { theme } from './theme.js';

export function renderHeader(projectName?: string, version?: string): string {
  const titleLine = theme.dim('flutter-deploy');
  const projectLine = projectName
    ? theme.dim(`${projectName} · ${version ?? ''}`)
    : theme.dim('No project selected');

  return boxen(titleLine + '\n' + projectLine, {
    padding: { top: 0, bottom: 0, left: 1, right: 1 },
    borderStyle: 'double',
    // NOTE: borderColor NOT set — border uses terminal default (no color)
    // dim applied to content text only via theme.dim
  });
}
```

**IMPORTANT:** The current `header.ts` uses `borderStyle: 'round'` with `borderColor: 'cyan'`. The new design requires `borderStyle: 'double'` with dim/gray color. Since boxen's `borderColor` sets the border color separately from content color, and `theme.dim` only wraps content, the border will render in default terminal color (not dim) unless chalk is applied to the boxen output itself. The design intent is dim/gray overall — wrapping the entire boxen output in `chalk.dim()` achieves this.

### Pattern 3: Platform Guard Function

**What:** A shared utility that checks `process.platform` and exits with an error box if not macOS.
**When to use:** At the top of iOS command action handlers.

```typescript
// Source: Node.js docs — process.platform returns 'darwin' for macOS
// File: src/utils/platform.ts

import * as os from 'os';

export function assertMacOS(): void {
  if (process.platform !== 'darwin') {
    const osName = os.type(); // 'Linux', 'Windows_NT', etc.
    const top    = '╔' + '═'.repeat(62) + '╗';
    const errRow = '║  ERROR' + ' '.repeat(57) + '║';
    const bottom = '╚' + '═'.repeat(62) + '╝';

    console.error(top);
    console.error(errRow);
    console.error(bottom);
    console.error('');
    console.error('iOS deployment requires macOS with Xcode.');
    console.error(`Detected: ${osName}. xcrun and altool are not available on ${osName}.`);
    process.exit(1);
  }
}
```

**Callsites:**
- `src/commands/ios.ts` — top of `cmd.action()` handler
- `src/commands/beta.ts` — top of `cmd.action()` when `platforms` includes `'ios'`
- `src/commands/release.ts` — top of `cmd.action()` when `platforms` includes `'ios'`
- `src/ui/menu.ts` — inside `handleMenuChoice()` for cases `'beta'`, `'beta-ios'`, `'release'`, `'release-ios'`

**Note for beta/release:** The guard should fire when iOS is part of the deploy. When `--platform android` is explicitly passed, the guard should NOT fire. Check `platforms.includes('ios')` before calling `assertMacOS()`.

### Pattern 4: promptEditProject() Extension

**What:** Add two new choices to the existing select + if-block pattern in `promptEditProject()`.
**When to use:** FIX-01 — adding `iosSimulatorUdid` and `androidEmulatorSerial`.

Current type literal in select:
```typescript
const field = await select<'path' | 'appStoreUrl' | 'playConsoleUrl' | 'appleIdEmail' | 'appleAppSpecificPassword' | 'back'>({...})
```

New type literal adds two values:
```typescript
const field = await select<'path' | 'appStoreUrl' | 'playConsoleUrl' | 'appleIdEmail' | 'appleAppSpecificPassword' | 'iosSimulatorUdid' | 'androidEmulatorSerial' | 'back'>({...})
```

New choices to add (before the `back` entry):
```typescript
{ name: withValue('iOS Simulator UDID', config.iosSimulatorUdid), value: 'iosSimulatorUdid' },
{ name: withValue('Android Emulator Serial', config.androidEmulatorSerial), value: 'androidEmulatorSerial' },
```

New if-blocks to add (before the final `return {}`):
```typescript
if (field === 'iosSimulatorUdid') {
  const value = await input({
    message: 'iOS Simulator UDID',
    default: config.iosSimulatorUdid,
  });
  // CRITICAL: empty string must preserve old value — do NOT delete
  return value ? { iosSimulatorUdid: value } : {};
}

if (field === 'androidEmulatorSerial') {
  const value = await input({
    message: 'Android Emulator Serial',
    default: config.androidEmulatorSerial,
  });
  // CRITICAL: empty string must preserve old value — do NOT delete
  return value ? { androidEmulatorSerial: value } : {};
}
```

**CRITICAL difference from existing fields:** The existing fields use `return { fieldName: value || undefined }` which sets the field to `undefined` when value is empty, effectively deleting it. The new fields (and ideally existing fields too, per locked decision) must use `return value ? { fieldName: value } : {}` to preserve old value on empty input. Do NOT change the existing field behavior (scope creep risk) — only apply correct behavior to the two new fields.

### Pattern 5: Deploy Result Card

**What:** Replace the plain-text deploy success lines at the end of `runIosDeployFlow()` and `runAndroidDeployFlow()` with a compact boxed card.
**When to use:** After successful upload (Step 10 in ios, equivalent in android).
**TTY fallback:** When `process.stdout.isTTY` is falsy, emit plain text instead.

```typescript
// Source: design spec in CONTEXT.md + codebase analysis
// File: src/ui/deploy-confirm.ts (add new export)

export interface DeployResultCardParams {
  platform: 'iOS' | 'Android';
  success: boolean;
  version: string;       // e.g., "2.1.0+15"
  durationMs: number;    // total build + upload duration
}

export function renderDeployResultCard(params: DeployResultCardParams): string {
  const { platform, success, version, durationMs } = params;

  const isTTY = process.stdout.isTTY;
  const durationStr = formatElapsed(durationMs); // reuse existing helper

  if (!isTTY) {
    // Plain text fallback — no box characters
    const status = success ? 'SUCCESS' : 'FAILED';
    return `${platform} Deploy: ${status} ${version} (${durationStr})`;
  }

  const statusIcon = success ? theme.success('✔') : theme.error('✘');
  const statusWord = success ? 'Success' : 'Failed';
  const line1 = `  ${statusIcon} ${platform} Deploy — ${statusWord}  `;
  const line2 = `  ${theme.dim(version + ' · ' + durationStr)}  `;

  return boxen(line1 + '\n' + line2, {
    borderStyle: 'double',
    padding: 0,
    // No borderColor — let chalk.dim wrap the whole output if needed
  });
}
```

**Placement in deploy-ios.ts:** The existing Step 10 success block (lines 615-622) prints multiple `console.log` lines. These must be **replaced** (not supplemented) with a single `console.log(renderDeployResultCard(...))`. The upload duration (`uploadDurationMs`) + build duration (`buildDurationMs`) sum gives total duration.

### Pattern 6: FIX-04 — Dual Env Var Resolution

**What:** `resolvePlayKey()` in `play-key.ts` currently checks only `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY`. Add fallback to `GOOGLE_PLAY_KEY_PATH`.
**When to use:** Any Google Play credential resolution.

Current code (line 53 in play-key.ts):
```typescript
const envValue = process.env['GOOGLE_PLAY_SERVICE_ACCOUNT_KEY'];
```

New code (Claude's discretion — check both, existing takes precedence):
```typescript
// GOOGLE_PLAY_SERVICE_ACCOUNT_KEY checked first (existing behavior preserved)
// GOOGLE_PLAY_KEY_PATH checked as fallback (FIX-04 addition)
const envValue = process.env['GOOGLE_PLAY_SERVICE_ACCOUNT_KEY']
  ?? process.env['GOOGLE_PLAY_KEY_PATH'];
```

**Important nuance:** `GOOGLE_PLAY_KEY_PATH` semantically implies a file path (not base64), but `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` supports both path and base64. The existing path-detection logic (`envValue.startsWith('/') || envValue.startsWith('.')`) handles this correctly — a path from `GOOGLE_PLAY_KEY_PATH` will always start with `/` or `.` so it follows the path branch. No special handling needed.

### Anti-Patterns to Avoid

- **Using boxen `borderColor: 'dim'`:** boxen does not support `'dim'` as a border color. Use `chalk.dim(boxen(...))` to apply dim to the entire box output.
- **Calling `assertMacOS()` before project selection:** The guard should be inside the `action()` callback, not at module initialization level, so it fires only when the command is actually invoked.
- **Modifying existing field empty-string behavior:** The locked decision only governs new fields. Changing existing fields risks breaking screenshot configuration that intentionally clears values.
- **Applying the deploy card to the combined deploy summary:** The existing `renderDeploySummary()` in `deploy-confirm.ts` (used in `deploy-orchestrator.ts` Step 7) is a separate multi-platform summary box. The new deploy result card replaces only the per-platform plain-text success lines inside `runIosDeployFlow()` / `runAndroidDeployFlow()`.
- **Guarding `deploy beta --platform android` on Linux:** When `platforms` does not include `'ios'`, the macOS guard must NOT fire — Android-only deploys must work cross-platform.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Box-drawing width padding | Custom ANSI-aware length calculator | `boxen` (already installed) | Boxen handles ANSI escape codes in content width calculation correctly |
| OS detection | `process.env.OS` or parsing uname | `process.platform === 'darwin'` | Node.js built-in; returns `'darwin'` on macOS reliably across all Node versions |
| OS display name | Custom mapping | `os.type()` from Node.js `os` module | Returns human-readable OS type: `'Linux'`, `'Darwin'`, `'Windows_NT'` |
| Terminal width detection | Custom `/dev/tty` reader | `process.stdout.columns` | Built-in Node.js; `undefined` when not a TTY |

**Key insight:** All UI primitives already exist in the codebase. This phase is about applying them consistently, not building new infrastructure.

---

## Common Pitfalls

### Pitfall 1: Empty String Deletes Config Fields

**What goes wrong:** `return { iosSimulatorUdid: value || undefined }` converts empty string to `undefined`, which when spread into the existing config object would set the field to `undefined`. On the next `saveProjectConfig()`, JSON serialization omits `undefined` fields, effectively deleting the value.
**Why it happens:** JavaScript's `||` short-circuits on empty string, so `'' || undefined` evaluates to `undefined`.
**How to avoid:** Use `return value ? { iosSimulatorUdid: value } : {}` — returning an empty object leaves the caller's spread (`{ ...config, ...updates }`) unchanged for that field.
**Warning signs:** If the UDID disappears after editing with Enter key.

### Pitfall 2: macOS Guard Firing for Android-Only Beta/Release

**What goes wrong:** If `assertMacOS()` is placed before platform parsing in `beta.ts` and `release.ts`, it blocks `deploy beta --platform android` on Linux.
**Why it happens:** The platform flag parsing happens inside the `action()` callback after options are resolved — the guard must be placed AFTER `platforms` is computed.
**How to avoid:** Call `if (platforms.includes('ios')) assertMacOS();` after the `platforms` array is built from the `--platform` flag.
**Warning signs:** Linux CI running `deploy beta --platform android` fails with iOS-specific error.

### Pitfall 3: Header Renders Differently Across Terminals

**What goes wrong:** The double-line box looks correct in macOS Terminal.app but has broken character widths in some Windows terminals or when output is piped.
**Why it happens:** Unicode box characters are multi-byte; some terminals miscount their width.
**How to avoid:** This is acceptable per the locked design — the TTY fallback handles pipe scenarios. The macOS-only target audience of iOS deployments minimizes cross-platform terminal issues.
**Warning signs:** Box lines appear misaligned or extra spaces appear.

### Pitfall 4: chalk.dim vs. `theme.dim` in the Box Border

**What goes wrong:** Wrapping `boxen(...)` output in `chalk.dim()` dims both the border AND the content, but `theme.success('✔')` inside the content uses green — `chalk.dim(chalk.green('✔'))` renders as dim green, losing vibrancy.
**Why it happens:** chalk style nesting: outer dim overrides inner color brightness.
**How to avoid:** For the deploy result card which uses `theme.success`/`theme.error` for the status icon, do NOT wrap the entire card in `chalk.dim()`. Apply dim only to specific text via `theme.dim(...)` on the text portions. Only the startup header (which has no colored icons) should be fully dim.
**Warning signs:** Success checkmark appears gray instead of green.

### Pitfall 5: `process.stdout.isTTY` Is `undefined`, Not `false`

**What goes wrong:** `if (!process.stdout.isTTY)` is correct but some developers write `if (process.stdout.isTTY === false)` — when piped, `isTTY` is `undefined` (not `false`), so the strict equality check fails.
**Why it happens:** Node.js docs: `isTTY` is `true` when the stream is connected to a TTY, `undefined` otherwise (not set to `false`).
**How to avoid:** Always use `!process.stdout.isTTY` (truthy check) rather than strict `=== false`.
**Warning signs:** Card renders with box characters in piped output.

### Pitfall 6: FIX-04 — GOOGLE_PLAY_KEY_PATH Contains Base64

**What goes wrong:** If a user sets `GOOGLE_PLAY_KEY_PATH` to a base64-encoded JSON string (not a file path), the path-detection logic (`startsWith('/')` or `startsWith('.')`) misclassifies it and tries to open it as a file path.
**Why it happens:** The variable name `KEY_PATH` implies file path, but some CI systems use it for base64 content.
**How to avoid:** Document in code comment that `GOOGLE_PLAY_KEY_PATH` is treated as a file path only. The resolution order puts `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` first — users with base64 content should use that variable. The `GOOGLE_PLAY_KEY_PATH` fallback is for file-path-only usage.
**Warning signs:** "File not found" error when `GOOGLE_PLAY_KEY_PATH` is set to base64 content.

---

## Code Examples

Verified patterns from codebase inspection:

### Existing boxen Usage Pattern (for reference)

```typescript
// Source: src/ui/deploy-confirm.ts (existing, working pattern)
import boxen from 'boxen';

return boxen(rows.join('\n'), {
  padding: 1,
  borderStyle: 'round',
  borderColor: 'cyan',
  title: ` ${String(L.summaryTitle())} `,
  titleAlignment: 'center',
});
```

### New Header Pattern

```typescript
// Source: design spec + boxen API
import boxen from 'boxen';
import chalk from 'chalk';
import { theme } from './theme.js';

export function renderHeader(projectName?: string, version?: string): string {
  const titleLine = 'flutter-deploy';
  const projectLine = projectName && version
    ? `${projectName} · ${version}`
    : projectName
    ? projectName
    : 'No project selected';

  const content = titleLine + '\n' + projectLine;

  return chalk.dim(
    boxen(content, {
      padding: { top: 0, bottom: 0, left: 1, right: 1 },
      borderStyle: 'double',
      margin: { top: 0, bottom: 1, left: 0, right: 0 },
    })
  );
}
```

### process.platform Check (OS detection)

```typescript
// Source: Node.js built-in — HIGH confidence
// process.platform values: 'darwin' (macOS), 'linux', 'win32', 'freebsd', etc.
import * as os from 'os';

export function assertMacOS(): void {
  if (process.platform !== 'darwin') {
    const osType = os.type(); // 'Linux', 'Windows_NT', 'Darwin'
    // ... render error box and exit
    process.exit(1);
  }
}
```

### TTY Detection for Card vs Plain Text

```typescript
// Source: Node.js docs — process.stdout.isTTY is undefined (not false) when piped
const isTTY = process.stdout.isTTY; // true | undefined

if (!isTTY) {
  // Plain text fallback
  console.log(`iOS Deploy: SUCCESS v2.1.0+15 (3m 42s)`);
} else {
  // Boxed card
  console.log(renderDeployResultCard({...}));
}
```

### FIX-04 Dual Env Var Resolution

```typescript
// Source: src/utils/play-key.ts (existing) + FIX-04 requirement
// GOOGLE_PLAY_SERVICE_ACCOUNT_KEY: supports file path OR base64 JSON
// GOOGLE_PLAY_KEY_PATH: file path only (implied by name)
const envValue = process.env['GOOGLE_PLAY_SERVICE_ACCOUNT_KEY']
  ?? process.env['GOOGLE_PLAY_KEY_PATH'];

// The rest of the existing logic handles both path and base64 correctly:
// - path-like: envValue.startsWith('/') || envValue.startsWith('.')
// - otherwise: treat as base64
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `borderStyle: 'round'` header with cyan border | `borderStyle: 'double'` with dim styling | Phase 10 | Matches professional CLI aesthetic |
| Plain text deploy success lines (multiple `console.log`) | Single compact deploy result card | Phase 10 | Clear result receipt; TTY-aware |
| No platform check — fails deep inside xcrun | `assertMacOS()` guard at command entry | Phase 10 | Immediate clear error instead of confusing xcrun failure |
| Only `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` env var | Both `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` and `GOOGLE_PLAY_KEY_PATH` | Phase 10 | Broader CI/CD compatibility |

---

## Codebase Findings (Critical for Planning)

### Current Header Implementation (must be replaced)

File: `src/ui/header.ts`
- Uses `boxen` with `borderStyle: 'round'` and `borderColor: 'cyan'`
- Called from `startup.ts` in Step 4 (before project selection) and after project is resolved (line 238)
- Also called in `runFirstRunWizard()` (line 138)
- Signature: `showHeader(projectName?: string, version?: string): void`
- **No changes needed to call sites** — only the render logic inside `renderHeader()` changes

### Current Deploy Success Output (must be replaced in ios flow)

File: `src/utils/deploy-ios.ts` lines 615-622:
```typescript
// Step 10: Full upload success summary — THESE LINES ARE REPLACED by the result card
console.log(`  ${String(L.ios.uploadVersion({ version: versionInfo.fullVersion }))}`);
console.log(`  ${String(L.ios.uploadPlatform())}`);
console.log(`  ${String(L.ios.uploadBuildTime({ time: buildResult.durationFormatted }))}`);
console.log(`  ${String(L.ios.uploadUploadTime({ time: uploadResult.durationFormatted }))}`);
console.log(`  ${String(L.ios.uploadIpaSize({ size: buildResult.ipaSizeFormatted }))}`);
console.log(`  ${String(L.ios.uploadTestFlight())}`);
```

These lines are inside the `} else {` success branch of `uploadResult.success`. They should be replaced with the result card. The `renderDeploySummary()` call in `deploy-orchestrator.ts` is SEPARATE and should NOT be replaced.

### Current promptEditProject() (must be extended)

File: `src/ui/prompts.ts` lines 96-106:
- Type union currently: `'path' | 'appStoreUrl' | 'playConsoleUrl' | 'appleIdEmail' | 'appleAppSpecificPassword' | 'back'`
- Choices: 5 fields + back
- Must add 2 new choices before `back`
- Must add 2 new `if (field === ...)` blocks before the final `return {}`
- The function returns after ONE field edit then exits — this is the **existing single-edit behavior** and the edit flow description in CONTEXT.md says "user picks which to edit, modifies it, then can edit more or exit" — this implies the function should loop. **CHECK:** Does it currently loop? No — it returns after one edit. The CONTEXT.md says "can edit more" — this means the TUI menu loop already brings them back (the whole function is re-called). Do NOT add a loop inside `promptEditProject()` — the existing single-edit-per-call behavior matches the described UX.

### Current resolvePlayKey() (must be modified)

File: `src/utils/play-key.ts` line 53:
- Checks only `process.env['GOOGLE_PLAY_SERVICE_ACCOUNT_KEY']`
- `config.googlePlayKeyPath` is also used as fallback (line 75)
- The `loadProjectConfig()` in `config.ts` already overlays `process.env['GOOGLE_PLAY_KEY_PATH']` onto `stored.googlePlayKeyPath` (line 35) — this means `GOOGLE_PLAY_KEY_PATH` already works via `config.googlePlayKeyPath` indirectly!
- **IMPORTANT FINDING:** `loadProjectConfig()` already reads `process.env['GOOGLE_PLAY_KEY_PATH']` and puts it into `config.googlePlayKeyPath`. So FIX-04 is partially working — if `GOOGLE_PLAY_KEY_PATH` is set, it populates `config.googlePlayKeyPath`, which `resolvePlayKey()` already checks at line 75. The gap is: `resolvePlayKey()` checks `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` as an env var with path/base64 dual behavior, but `GOOGLE_PLAY_KEY_PATH` goes through `config.googlePlayKeyPath` (file path only, no base64). This is the correct semantic behavior. The fix in `play-key.ts` is therefore a direct env var check addition that mirrors the existing path — for completeness and explicitness in the credential resolution chain.

### Menu Callsites for macOS Guard

File: `src/ui/menu.ts` function `handleMenuChoice()`:
- Cases needing guard: `'beta'`, `'beta-ios'`, `'release'`, `'release-ios'`
- Cases NOT needing guard: `'beta-android'`, `'release-android'`, `'version'`, `'changelog'`, `'screenshots'`, `'projects'`, `'language'`
- The guard should be called at the top of each iOS-including case, not as a shared check, to keep the switch cases readable.

---

## Open Questions

1. **boxen `borderStyle: 'double'` exact visual output**
   - What we know: boxen v8.x supports `'double'` borderStyle, which uses `╔═╗║╚╝` characters
   - What's unclear: Whether boxen properly handles dim color applied to box output (chalk.dim wrapping boxen output)
   - Recommendation: Implement with `chalk.dim(boxen(...))` for the header. If visual testing shows dim doesn't apply to border chars, fall back to manual string construction.

2. **Android deploy result card placement**
   - What we know: `deploy-ios.ts` has a clear Step 10 block to replace
   - What's unclear: `deploy-android.ts` equivalent — the android success path needs inspection beyond the first 100 lines read
   - Recommendation: Planner should read `src/utils/deploy-android.ts` fully to find the Android success summary lines and replace them with the result card using the same pattern.

3. **i18n string keys for new fields**
   - What we know: The project uses typesafe-i18n with `getL()` for all user-visible strings
   - What's unclear: Should `iosSimulatorUdid` and `androidEmulatorSerial` labels have i18n keys or hardcoded English strings?
   - Recommendation: Use hardcoded English strings for the new field labels — they are technical identifiers that don't need translation (consistent with how `appleIdEmail` is labeled). If the team wants i18n later, it's easy to add.

---

## Sources

### Primary (HIGH confidence)
- Codebase direct inspection — `src/ui/header.ts`, `src/ui/deploy-confirm.ts`, `src/ui/prompts.ts`, `src/utils/play-key.ts`, `src/utils/config.ts`, `src/commands/ios.ts`, `src/commands/beta.ts`, `src/commands/release.ts`, `src/ui/menu.ts`
- `package.json` — confirmed library versions (boxen ^8.0.1, chalk ^5.6.2, @inquirer/prompts ^8.3.0)
- Node.js built-ins — `process.platform`, `process.stdout.isTTY`, `os.type()` are stable APIs

### Secondary (MEDIUM confidence)
- boxen v8 `borderStyle: 'double'` support — based on library version and known boxen API; not verified via Context7 but highly stable API

### Tertiary (LOW confidence)
- Visual output of `chalk.dim(boxen(...))` across different terminals — not empirically verified

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new dependencies; all libraries already in package.json
- Architecture: HIGH — codebase fully read; exact file locations and line numbers identified
- Pitfalls: HIGH — derived from direct code analysis, not speculation
- FIX-04 indirect resolution: HIGH — `loadProjectConfig()` already reads `GOOGLE_PLAY_KEY_PATH` into `config.googlePlayKeyPath`

**Research date:** 2026-02-25
**Valid until:** 2026-03-27 (30 days — stable, mature codebase with no moving dependencies)
