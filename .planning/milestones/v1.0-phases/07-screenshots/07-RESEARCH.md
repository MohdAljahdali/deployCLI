# Phase 7: Screenshots - Research

**Researched:** 2026-02-25
**Domain:** iOS Simulator capture (xcrun simctl), Android emulator capture (adb), terminal image preview, TUI reorder list
**Confidence:** HIGH (core APIs verified against live tools on this machine), MEDIUM (orientation handling, terminal image), LOW (drag-and-drop via custom @inquirer/core prompt)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Screen Configuration Schema
Each screen entry in config supports:
- `name` (string, **required**) — display name and default filename basis
- `delay` (number, optional) — milliseconds to wait after capture command before saving
- `orientation` (string, optional) — `"portrait"` or `"landscape"`
- `description` (string, optional) — shown in CLI session UI for context
- `filename` (string, optional) — overrides default filename pattern if set
- `enabled` (boolean, optional, default `true`) — disabled screens are skipped without being removed
- `platform` (string[], optional, default `["ios", "android"]`) — which platforms this screen applies to

#### Screen List Management (TUI)
- Screen list is managed via a dedicated TUI menu (not by editing JSON directly)
- Adding a screen via TUI requires **only the name** (all other fields are optional, filled with defaults)
- Screens can be **reordered via drag-and-drop** in the TUI list
- Screens can be **enabled/disabled** (toggled) without deleting them
- Empty screen list → **clear error + instructions**, then exit

#### Device Configuration
- iOS Simulator **UDID** and Android emulator **serial** are **mandatory** in per-project config
- Missing config → clear error + instructions before starting session
- No simulator running → offer to boot one; show list of available simulators with config-stored UDID highlighted as preferred
- Simulator running but wrong UDID → **clear error + instructions**, then exit
- Boot wait behavior: Claude's discretion

#### Interactive Session Flow
- At session start: ask user which platform(s) to capture (iOS / Android / Both) — always prompt
- Per screen, capture is **sequential: iOS first, then Android** when both platforms selected
- Per-screen keyboard controls: `Enter` = capture, `s` = skip, `r` = retry, `q` = quit (with confirmation)
- After successful capture: show **thumbnail preview** in terminal (sixel/chafa if supported, else skip silently) + auto-advance
- On capture failure: show error message + options `[r] retry  [s] skip  [q] quit`
- Session end summary: **table showing each screen with status icon** (✓ / ✗ / —) + thumbnail previews

#### Output File Organization
- Directory structure: `screenshots/ios/{lang}/` and `screenshots/android/{lang}/`
- Default filename: `{index:02d}_{screen_name}.png` (e.g., `01_Home.png`)
- Custom `filename` in screen config overrides the default filename
- Existing file at same path: **auto-overwrite** without prompt
- Language code: any user-defined code (not limited to `ar`/`en`)

#### Platform & Language Selection
- At session start, prompt: "Which platform(s)?" → iOS / Android / Both
- Then prompt: "Which language?" → free text input for locale code (e.g., `ar`, `en`, `fr`)
- Platform-scoped screens (`platform: ["ios"]`) are only captured when iOS is selected

### Claude's Discretion
- Exact spinner/progress display during capture
- Boot polling interval and timeout duration for simulator/emulator startup
- Thumbnail rendering fallback behavior when sixel/chafa unsupported
- TUI drag-and-drop implementation details (inquirer plugin or similar)

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| SHOT-01 | Running `screenshots` on a project shows each configured screen name in sequence; user presses Enter to capture, s to skip, or q to quit; a summary shows captured vs skipped count at the end | Interactive session loop pattern using `@inquirer/core` `createPrompt` with `useKeypress` + `useState` hooks for per-screen keyboard control |
| SHOT-02 | iOS screenshots are captured via xcrun simctl using a specific UDID from config (never the generic "booted" shorthand); if no simulator is running, the CLI offers to boot one | `xcrun simctl io {UDID} screenshot file.png` verified live; `xcrun simctl list --json devices` JSON parsed to find Booted state; `xcrun simctl boot {UDID}` for boot |
| SHOT-03 | Android screenshots are captured via adb using a specific emulator serial (not targeting all connected devices); if no emulator is running, the CLI offers to launch one | `adb -s {serial} exec-out screencap -p` with `execa({ stdout: { file: path } })`; `adb devices` for connected serial list; emulator binary for AVD launch |
| SHOT-04 | User selects Arabic or English at the start of the screenshot session; screenshots save to the correct Fastlane folder path for the selected language | Free-text locale prompt at session start; output path `screenshots/{platform}/{lang}/`; any locale code accepted |
| SHOT-05 | The screen list is read from per-project config, so different Flutter apps can define their own set of screens to capture | `ProjectConfig.screenshotScreens` already exists as `string[]`; needs migration to `ScreenConfig[]` with full schema |
| SHOT-06 | Screen list TUI management (add, reorder, toggle, delete) | Custom `@inquirer/core` `createPrompt` reorder prompt using `useKeypress` + `useState`; no off-shelf drag-drop npm package exists |
| SHOT-07 | Per-screen orientation control (portrait/landscape) | iOS: no simctl rotate command exists — must rely on app's orientation lock or AppleScript; Android: `adb -s serial shell settings put system user_rotation 1` (low confidence, needs validation) |
| SHOT-08 | Terminal thumbnail preview after each successful capture | `terminal-image` v4.2.0 supports Kitty, iTerm2, ANSI fallback; ESM-compatible; wraps in try/catch for silent fallback |
</phase_requirements>

---

## Summary

Phase 7 implements screenshot capture from iOS Simulator and Android emulator with an interactive per-screen session, TUI screen management, and terminal thumbnail previews. The core platform APIs are mature and verified: `xcrun simctl io {UDID} screenshot` for iOS and `adb -s {serial} exec-out screencap -p` for Android. Both require specific device identifiers — never generic aliases — which is exactly what the locked decisions specify.

The main complexity areas are: (1) the reorder/drag-and-drop TUI for the screen list, which has no off-the-shelf npm package and must be built as a custom `@inquirer/core` prompt; (2) orientation handling, where iOS has no `simctl rotate` command and the behavior must be documented as a limitation (the app must already be in the correct orientation); and (3) binary output piping for Android screenshots using execa v9's `stdout: { file: path }` option.

The existing codebase already has `screenshotScreens: string[]` in `ProjectConfig`, `execa` (v9.6.1) in dependencies, `@inquirer/core` (v11.1.5) available, and a stub menu item for screenshots. The config type needs migration from `string[]` to a rich `ScreenConfig[]` object. `terminal-image` (v4.2.0) needs to be added as a new dependency for thumbnail previews.

**Primary recommendation:** Build the reorder prompt as a custom `@inquirer/core` createPrompt. Handle iOS orientation as a "user responsibility" with a documented note. Use execa's `stdout: { file }` option for Android binary capture. Use `terminal-image` for previews with a try/catch fallback.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `xcrun simctl` | system (Xcode) | iOS Simulator control — list, boot, screenshot | Apple's official CLI; no npm equivalent needed |
| `adb` | system (Android SDK) | Android emulator control — list devices, screenshot | Google's official tool; already checked in `runPrerequisiteChecks` |
| `execa` | 9.6.1 (already installed) | Run simctl/adb subprocess commands | Already used throughout codebase; v9 has `stdout: {file}` for binary |
| `@inquirer/core` | 11.1.5 (already installed) | Custom reorder TUI prompt via `createPrompt` | Already used via `@inquirer/prompts`; no external drag-drop package needed |
| `@inquirer/prompts` | 8.3.0 (already installed) | Session start prompts (platform, language, confirm) | Already used throughout codebase |
| `fs-extra` | 11.3.3 (already installed) | Create output directories, atomic writes | Already used in config utils |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `terminal-image` | 4.2.0 (needs install) | Terminal thumbnail preview after capture | Supports Kitty, iTerm2, ANSI fallback automatically |
| `ora` | 9.3.0 (already installed) | Spinner during boot wait polling | Already used in ios-build.ts and android-build.ts |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `terminal-image` | `chafa` (system binary) | chafa needs to be installed separately; terminal-image is a single npm dep with built-in fallback — prefer terminal-image |
| Custom `@inquirer/core` reorder | `enquirer` SortPrompt | enquirer is a separate library, not compatible with existing @inquirer/prompts usage; custom prompt reuses existing hooks |
| `execa stdout:{file}` for adb binary | `child_process.spawn` + pipe | execa is already used throughout; consistent API; v9 supports file output natively |

**Installation:**
```bash
npm install terminal-image
```

---

## Architecture Patterns

### Recommended Project Structure
```
src/
├── commands/
│   └── screenshots.ts          # Commander command entry point (runScreenshotsFlow)
├── utils/
│   ├── screenshot-capture.ts   # iOS + Android capture logic, device detection, boot wait
│   └── screenshot-config.ts    # ScreenConfig type, config migration helpers
├── ui/
│   └── screenshot-tui.ts       # Custom reorder prompt, session UI, summary table
└── types/
    └── config.ts               # Add iosSimulatorUdid, androidEmulatorSerial, update screenshotScreens type
```

### Pattern 1: iOS Screenshot Capture

**What:** Call `xcrun simctl io {UDID} screenshot /path/to/file.png` using execa. UDID comes from `projectConfig.iosSimulatorUdid`. Never use `"booted"`.

**When to use:** When platform includes iOS and the screen's `platform` array includes `"ios"`.

**Example:**
```typescript
// Source: xcrun simctl io help (verified live on this machine)
import { execa } from 'execa';
import fs from 'fs-extra';
import * as path from 'path';

async function captureIosScreenshot(
  udid: string,
  outputPath: string
): Promise<void> {
  await fs.ensureDir(path.dirname(outputPath));
  // execa v9: stdout:{file} writes binary directly to disk
  await execa('xcrun', ['simctl', 'io', udid, 'screenshot', outputPath]);
  // simctl writes directly to the path argument — no stdout piping needed
}
```

**Note:** `xcrun simctl io {UDID} screenshot {path}` writes the PNG directly to the file path given as the last argument. No stdout pipe is needed.

### Pattern 2: Android Screenshot Capture

**What:** Call `adb -s {serial} exec-out screencap -p` and write raw binary stdout to a file. `exec-out` avoids the `\n → \r\n` corruption that `adb shell` introduces.

**When to use:** When platform includes Android and the screen's `platform` array includes `"android"`.

**Example:**
```typescript
// Source: adb official docs + exec-out approach verified via adb --help
import { execa } from 'execa';
import fs from 'fs-extra';
import * as path from 'path';

async function captureAndroidScreenshot(
  serial: string,
  outputPath: string
): Promise<void> {
  await fs.ensureDir(path.dirname(outputPath));
  // execa v9: stdout:{file} pipes binary output directly to file
  // exec-out avoids pty corruption of binary PNG data
  await execa('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], {
    stdout: { file: outputPath },
  });
}
```

### Pattern 3: Detect Running iOS Simulator

**What:** Parse `xcrun simctl list --json devices` to find devices with `state === "Booted"`. Compare against the configured UDID.

**When to use:** At session start, before capturing any screens.

**Example:**
```typescript
// Source: xcrun simctl list --json (verified live — state values are "Booted" or "Shutdown")
import { execa } from 'execa';

interface SimctlDevice {
  name: string;
  udid: string;
  state: 'Booted' | 'Shutdown' | string;
  isAvailable: boolean;
  deviceTypeIdentifier: string;
  dataPath: string;
  logPath: string;
}

interface SimctlListOutput {
  devices: Record<string, SimctlDevice[]>;
}

async function listSimulators(): Promise<SimctlDevice[]> {
  const result = await execa('xcrun', ['simctl', 'list', '--json', 'devices']);
  const data: SimctlListOutput = JSON.parse(result.stdout);
  return Object.values(data.devices).flat().filter(d => d.isAvailable);
}

async function findBootedSimulator(): Promise<SimctlDevice | undefined> {
  const all = await listSimulators();
  return all.find(d => d.state === 'Booted');
}
```

### Pattern 4: Boot iOS Simulator and Wait

**What:** Call `xcrun simctl boot {UDID}` then poll `xcrun simctl list --json devices` until `state === "Booted"`. Use ora spinner during wait. Recommended polling interval: 2s, timeout: 120s.

**Example:**
```typescript
// Source: xcrun simctl boot (verified command exists), poll pattern from node-simctl approach
import { execa } from 'execa';
import ora from 'ora';

async function bootAndWaitSimulator(udid: string): Promise<void> {
  const spinner = ora('Booting simulator...').start();
  try {
    await execa('xcrun', ['simctl', 'boot', udid]);
  } catch {
    // May throw "Unable to boot device in current state: Booted" — safe to ignore
  }

  const timeout = 120_000;
  const interval = 2_000;
  const deadline = Date.now() + timeout;

  while (Date.now() < deadline) {
    const booted = await findBootedSimulator(); // reuse pattern 3
    if (booted?.udid === udid) {
      spinner.succeed('Simulator booted.');
      return;
    }
    await new Promise(r => setTimeout(r, interval));
  }
  spinner.fail('Simulator boot timed out after 120s.');
  throw new Error('Simulator boot timed out');
}
```

### Pattern 5: Detect Running Android Emulator

**What:** Call `adb devices` and parse output for emulator serials. Compare against the configured serial.

**Example:**
```typescript
// Source: adb official docs (https://developer.android.com/tools/adb)
import { execa } from 'execa';

async function listAdbDevices(): Promise<Array<{ serial: string; state: string }>> {
  const result = await execa('adb', ['devices']);
  return result.stdout
    .split('\n')
    .slice(1) // skip "List of devices attached"
    .filter(line => line.trim())
    .map(line => {
      const [serial, state] = line.split('\t');
      return { serial: serial.trim(), state: state?.trim() ?? '' };
    })
    .filter(d => d.state === 'device');
}
```

### Pattern 6: Launch Android Emulator AVD

**What:** Call `emulator -avd {avdName}` in background. Wait for boot by polling `adb -s {serial} shell getprop sys.boot_completed` until it returns `"1"`. The emulator binary is at `$ANDROID_SDK_ROOT/emulator/emulator` or via PATH after Android Studio setup.

**Example:**
```typescript
// Source: Android emulator command-line docs + boot check pattern from CI scripts
import { execaCommand } from 'execa'; // or child_process for detached
import { execa } from 'execa';

async function waitForAndroidBoot(serial: string, timeoutMs = 120_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const result = await execa('adb', ['-s', serial, 'shell', 'getprop', 'sys.boot_completed']);
      if (result.stdout.trim() === '1') return;
    } catch { /* device not yet available */ }
    await new Promise(r => setTimeout(r, 2_000));
  }
  throw new Error('Android emulator boot timed out');
}
```

### Pattern 7: Custom Reorder Prompt via @inquirer/core

**What:** Build a custom `createPrompt` that renders an ordered list of screens. Arrow keys move cursor, `Space` grabs/releases the item to drag, Enter confirms order.

**When to use:** The manage-screens TUI for drag-and-drop reordering.

**Example:**
```typescript
// Source: @inquirer/core README (https://github.com/SBoudrias/Inquirer.js/blob/main/packages/core/README.md)
import {
  createPrompt,
  useState,
  useKeypress,
  usePagination,
  isUpKey,
  isDownKey,
  isEnterKey,
  isSpaceKey,
} from '@inquirer/core';

type ReorderConfig = {
  message: string;
  items: string[];
};

const reorderPrompt = createPrompt<string[], ReorderConfig>((config, done) => {
  const [items, setItems] = useState<string[]>(config.items);
  const [cursor, setCursor] = useState(0);
  const [dragging, setDragging] = useState(false);

  useKeypress((key) => {
    if (isUpKey(key)) {
      const next = Math.max(0, cursor - 1);
      if (dragging) {
        const arr = [...items];
        [arr[cursor], arr[next]] = [arr[next], arr[cursor]];
        setItems(arr);
      }
      setCursor(next);
    } else if (isDownKey(key)) {
      const next = Math.min(items.length - 1, cursor + 1);
      if (dragging) {
        const arr = [...items];
        [arr[cursor], arr[next]] = [arr[next], arr[cursor]];
        setItems(arr);
      }
      setCursor(next);
    } else if (isSpaceKey(key)) {
      setDragging(!dragging);
    } else if (isEnterKey(key)) {
      done(items);
    }
  });

  const rendered = items.map((item, i) => {
    const isCursor = i === cursor;
    const prefix = dragging && isCursor ? '✥' : isCursor ? '›' : ' ';
    return `${prefix} ${item}`;
  }).join('\n');

  return `${config.message}\n${rendered}\n(↑↓ move, Space grab/release, Enter confirm)`;
});
```

### Pattern 8: Terminal Thumbnail Preview

**What:** After a successful screenshot, display a small preview using `terminal-image`. Wrap in try/catch so it fails silently on unsupported terminals.

**Example:**
```typescript
// Source: terminal-image v4.2.0 README (https://github.com/sindresorhus/terminal-image)
import terminalImage from 'terminal-image';

async function showThumbnail(filePath: string): Promise<void> {
  try {
    const preview = await terminalImage.file(filePath, {
      width: '25%',    // keep compact — side column width
      height: '25%',
      preserveAspectRatio: true,
    });
    console.log(preview);
  } catch {
    // Terminal doesn't support image display — skip silently per locked decision
  }
}
```

### Anti-Patterns to Avoid

- **Using `"booted"` alias in simctl:** When multiple simulators are running, `"booted"` picks an arbitrary one. Always pass the explicit UDID from config.
- **Using `adb shell screencap` + pull instead of `exec-out screencap -p`:** The shell pseudo-TTY corrupts binary PNG by converting `\n` to `\r\n`. Always use `exec-out`.
- **Starting an Android screenshot session when `adb devices` shows no device at the configured serial:** The `-s` flag fails silently in some adb versions; detect first.
- **Not creating output directories before writing:** `fs-extra.ensureDir` must be called before attempting to write the screenshot file.
- **Blocking the event loop during boot polling:** Always use `await new Promise(r => setTimeout(r, interval))` between polls, never `setInterval` without await.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Terminal image display | Custom sixel encoder | `terminal-image` v4.2.0 | Handles Kitty/iTerm2/ANSI protocol detection automatically; battle-tested |
| Subprocess execution | `child_process.spawn` wrappers | `execa` v9.6.1 (already installed) | Already used everywhere; `stdout:{file}` handles binary correctly |
| List ordering UI | Raw readline cursor manipulation | Custom `@inquirer/core` `createPrompt` | `useKeypress` + `useState` give all needed primitives; raw readline is error-prone |
| Config file writes | `fs.writeFile` directly | `fs-extra` with `.tmp` + rename (already in pattern from Phase 1) | Atomic write prevents corrupt config on crash |
| Simulator listing | Parsing text output of `simctl list` | `simctl list --json devices` | JSON is stable; text format has changed between Xcode versions |

**Key insight:** The binary PNG pipeline (`adb exec-out` → `execa stdout:{file}`) is the one area where a wrong approach (using `adb shell screencap` + file pull) looks correct but produces corrupted output. The `exec-out` subcommand was added specifically to fix this.

---

## Common Pitfalls

### Pitfall 1: iOS Simulator Orientation Cannot Be Rotated via simctl

**What goes wrong:** `xcrun simctl` has no `rotate` or `orientation` subcommand. Attempting `xcrun simctl rotate {udid}` returns an error.

**Why it happens:** iOS simulator orientation is driven by the app's supported interface orientations and the physical device simulation, not a separate simctl command. The `simctl ui` subcommand only controls appearance (light/dark mode).

**How to avoid:** For screens with `orientation: "landscape"`, the plan must document that the app must already be in landscape mode at that point in the session. The CLI can show a prompt: "Switch app to landscape, then press Enter to capture." This is the correct behavior per the schema (orientation is informational context for the user, not an automation command).

**Warning signs:** If the plan tries to call `xcrun simctl ui {UDID} orientation landscape` — this does not exist.

**Confidence:** HIGH (verified via `xcrun simctl help 2>/dev/null` live on this machine — no rotate/orientation subcommand exists).

### Pitfall 2: adb Binary Output Corruption with `shell screencap`

**What goes wrong:** `adb shell screencap -p /sdcard/file.png && adb pull /sdcard/file.png` produces a valid file, but `adb shell screencap -p` (piped to stdout) is corrupted because the shell pseudo-TTY converts `\n` to `\r\n`.

**Why it happens:** `adb shell` allocates a pty; pty line discipline applies `\n → \r\n` translation to all output.

**How to avoid:** Always use `adb -s {serial} exec-out screencap -p` which bypasses the pty. Pipe stdout directly to the file via execa's `stdout: { file: outputPath }`.

**Warning signs:** PNG files open in some viewers but appear garbled, or file size is noticeably larger than expected.

**Confidence:** HIGH (documented in official ADB docs and multiple authoritative sources).

### Pitfall 3: adb emulator-5554 Serial Changes on Each Launch

**What goes wrong:** Android emulators get an auto-assigned serial like `emulator-5554`. If another emulator was already running and occupying that port, the newly launched emulator gets `emulator-5556` instead.

**Why it happens:** Android emulators use TCP ports starting at 5554, incrementing by 2 for each running emulator. The serial `emulator-5554` is not stable across launches if any emulator was running.

**How to avoid:** After launching an AVD and waiting for boot, verify the running serial matches the expected one. If the stored config serial doesn't match any running device, re-scan with `adb devices` and update or warn.

**Warning signs:** Screenshots succeed but go to the wrong device.

**Confidence:** MEDIUM (from Android emulator documentation and community knowledge).

### Pitfall 4: `xcrun simctl boot` Throws When Simulator Already Booted

**What goes wrong:** `xcrun simctl boot {UDID}` returns non-zero exit code with "Unable to boot device in current state: Booted" when the simulator is already running.

**Why it happens:** simctl treats booting an already-booted device as an error.

**How to avoid:** Wrap the boot call in try/catch and inspect the error message. If it contains "Booted", treat it as success and skip the boot wait.

**Confidence:** HIGH (documented in Apple Developer Forums and community resources).

### Pitfall 5: `screenshotScreens: string[]` Must Migrate to `ScreenConfig[]`

**What goes wrong:** `ProjectConfig.screenshotScreens` is currently typed as `string[]` (legacy). The new schema requires a rich object with `name`, `delay`, `orientation`, `description`, `filename`, `enabled`, `platform`.

**Why it happens:** The type was a placeholder from Phase 1 foundation. Phase 7 is the first phase to actually use it.

**How to avoid:** The config type migration must happen as the first task of this phase. A migration function must convert old `string[]` values to `ScreenConfig[]` objects (each string becomes `{ name: string, enabled: true, platform: ["ios", "android"] }`). Run migration on config load.

**Warning signs:** TypeScript errors when accessing `.name` on `screenshotScreens[i]`.

**Confidence:** HIGH (verified by reading `src/types/config.ts` directly).

### Pitfall 6: terminal-image Is ESM-Only

**What goes wrong:** `import terminalImage from 'terminal-image'` fails at runtime if the build doesn't handle ESM correctly, or if `require('terminal-image')` is used.

**Why it happens:** `terminal-image` v4.x is ESM-only. The project uses `tsup` with ESM-only deps as a known pattern (noted in prior decisions).

**How to avoid:** Use `import` syntax only. Confirm `tsup.config.ts` has `terminal-image` in `noExternal` if needed (check existing pattern for `execa`, `chalk`, etc.).

**Warning signs:** `Error [ERR_REQUIRE_ESM]` at runtime.

**Confidence:** HIGH (project `package.json` has `"type": "module"` — ESM first; existing deps like `execa`, `chalk`, `ora` are all ESM — `terminal-image` follows the same pattern).

---

## Code Examples

Verified patterns from official sources and live testing:

### iOS Simulator — List All Simulators (JSON)
```typescript
// Source: xcrun simctl list --json (live verified on this machine)
const { stdout } = await execa('xcrun', ['simctl', 'list', '--json', 'devices']);
// stdout is valid JSON with structure: { devices: { "runtime-id": SimctlDevice[] } }
// SimctlDevice fields: name, udid, state ("Booted"|"Shutdown"), isAvailable, dataPath
const parsed: { devices: Record<string, Array<{ name: string; udid: string; state: string; isAvailable: boolean }>> } = JSON.parse(stdout);
const allDevices = Object.values(parsed.devices).flat().filter(d => d.isAvailable);
const booted = allDevices.find(d => d.state === 'Booted');
```

### iOS Simulator — Capture Screenshot
```typescript
// Source: xcrun simctl io help (live verified: "xcrun simctl io UDID screenshot /path/file.png")
await execa('xcrun', ['simctl', 'io', udid, 'screenshot', outputPath]);
// File is written directly by simctl — no stdout handling needed
```

### Android — List Connected Devices
```typescript
// Source: Android ADB docs (https://developer.android.com/tools/adb)
const { stdout } = await execa('adb', ['devices', '-l']);
// Parse: skip first line "List of devices attached", then split by \t
const lines = stdout.split('\n').slice(1).filter(Boolean);
const devices = lines.map(l => ({ serial: l.split('\t')[0].trim(), state: l.split('\t')[1]?.trim() })).filter(d => d.state === 'device');
```

### Android — Capture Screenshot (Binary Safe)
```typescript
// Source: ADB exec-out docs (https://developer.android.com/tools/adb)
// exec-out avoids pty corruption; stdout:{file} writes binary directly
await execa('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], {
  stdout: { file: outputPath },
});
```

### Android — Check Boot Completion
```typescript
// Source: Android CI community pattern (multiple sources agree)
const { stdout } = await execa('adb', ['-s', serial, 'shell', 'getprop', 'sys.boot_completed']);
const isBooted = stdout.trim() === '1';
```

### List Available Android AVDs
```typescript
// Source: emulator binary (verified: ~/Library/Android/sdk/emulator/emulator -list-avds)
// Returns AVD names, one per line (e.g., "Medium_Phone_API_35")
const emulatorBin = `${process.env['ANDROID_SDK_ROOT'] ?? `${os.homedir()}/Library/Android/sdk`}/emulator/emulator`;
const { stdout } = await execa(emulatorBin, ['-list-avds']);
const avds = stdout.split('\n').filter(Boolean);
```

### Terminal Thumbnail Preview (with silent fallback)
```typescript
// Source: terminal-image v4.2.0 README (https://github.com/sindresorhus/terminal-image)
// Supports Kitty protocol, iTerm2, ANSI fallback — auto-detected
import terminalImage from 'terminal-image';
try {
  console.log(await terminalImage.file(filePath, { width: '25%', preserveAspectRatio: true }));
} catch { /* unsupported terminal — skip silently */ }
```

### Custom Reorder Prompt (@inquirer/core)
```typescript
// Source: @inquirer/core README — createPrompt, useState, useKeypress, isUpKey, isDownKey, isSpaceKey, isEnterKey
import { createPrompt, useState, useKeypress, isUpKey, isDownKey, isEnterKey, isSpaceKey } from '@inquirer/core';
const reorderList = createPrompt<string[], { message: string; items: string[] }>((config, done) => {
  const [items, setItems] = useState([...config.items]);
  const [cursor, setCursor] = useState(0);
  const [dragging, setDragging] = useState(false);
  useKeypress((key) => {
    const move = (dir: -1 | 1) => {
      const next = Math.max(0, Math.min(items.length - 1, cursor + dir));
      if (dragging) { const a = [...items]; [a[cursor], a[next]] = [a[next], a[cursor]]; setItems(a); }
      setCursor(next);
    };
    if (isUpKey(key)) move(-1);
    else if (isDownKey(key)) move(1);
    else if (isSpaceKey(key)) setDragging(d => !d);
    else if (isEnterKey(key)) done(items);
  });
  return `${config.message}\n` + items.map((item, i) => `${i === cursor ? (dragging ? '✥' : '›') : ' '} ${item}`).join('\n');
});
```

### @inquirer/core — Return Error Message Tuple
```typescript
// Source: @inquirer/core README — prompts can return [main, error] tuple
// Use this for "q to quit" confirmation to show inline error on 'n'
return [`? Quit session? ${items.length} screenshots saved so far.`, showError ? '! Type y or n' : ''];
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `adb shell screencap -p` piped to stdout | `adb exec-out screencap -p` | adb 1.0.32+ | Binary data no longer corrupted by pty line discipline |
| `xcrun simctl screenshot booted` | `xcrun simctl io {UDID} screenshot` | Always preferred; "booted" is ambiguous with multiple sims | Per locked decision: always use explicit UDID |
| Custom sixel rendering in Node | `terminal-image` npm package | 2024 (v4.x) | Auto-detects Kitty/iTerm2/ANSI; zero configuration |
| `inquirer` (legacy, v8) for custom prompts | `@inquirer/core` `createPrompt` | 2023+ | Legacy inquirer's plugin API is deprecated; @inquirer/core is the supported way |

**Deprecated/outdated:**
- `inquirer` package (legacy): The old `inquirer.registerPrompt()` API does not work with `@inquirer/prompts`. Use `@inquirer/core createPrompt()` for all custom prompts.
- `adb shell screencap` stdout pipe: Produces corrupted PNG due to pty. Use `exec-out` instead.

---

## Open Questions

1. **iOS Orientation: How should landscape screens actually work?**
   - What we know: `xcrun simctl` has no `rotate` command. The `simctl ui` subcommand only controls appearance (light/dark), not rotation.
   - What's unclear: Can AppleScript (`osascript`) send rotate keyboard shortcut (Cmd+Left/Right) to Simulator.app? This would work but adds an AppleScript dependency.
   - Recommendation: For planning, treat `orientation` as informational only. When a screen has `orientation: "landscape"`, display a prompt: "Switch to landscape, then press Enter." This is the simplest, most reliable approach. Document it clearly in the session UI. AppleScript approach can be a future enhancement.

2. **Android Emulator Serial Stability After Launch**
   - What we know: Emulators get serial `emulator-5554`, `emulator-5556`, etc., depending on which ports are free. The stored serial in config may not match the freshly launched emulator.
   - What's unclear: Is there a way to request a specific serial? (The `-port` flag for the emulator binary exists but must be paired with the config.)
   - Recommendation: After launching AVD and waiting for boot, do a fresh `adb devices` scan to find the new emulator serial. If the found serial doesn't match the stored one, offer to update the config. This is a LOW confidence area needing validation.

3. **terminal-image Width in Non-Kitty Terminals**
   - What we know: `terminal-image` v4.2.0 uses `width: '25%'` option. In ANSI fallback mode, it renders Unicode half-blocks which may appear pixelated at small sizes.
   - What's unclear: What minimum width looks acceptable? At what terminal width does the image become too small to be useful?
   - Recommendation: Use `width: '30%'` as default for better visibility; allow silent fallback if rendering throws.

---

## Sources

### Primary (HIGH confidence)
- `xcrun simctl help` (live verified on this machine, Darwin 25.2.0, Xcode-based tools) — confirmed: no rotate subcommand, `io screenshot` syntax, `list --json` structure, `boot` command
- `adb --version` + `adb --help` (live verified: ADB 1.0.41, `exec-out screencap -p` approach)
- `/Users/mohd/Projects/deployCLI/node_modules/execa/types/` — encoding options, `stdout:{file}` API confirmed in type definitions
- `/Users/mohd/Projects/deployCLI/node_modules/@inquirer/core/package.json` — version 11.1.5 confirmed
- `@inquirer/core` README (https://github.com/SBoudrias/Inquirer.js/blob/main/packages/core/README.md) — `createPrompt`, `useKeypress`, `useState`, `usePagination`, key helpers confirmed
- `terminal-image` v4.2.0 README (https://github.com/sindresorhus/terminal-image) — API confirmed: `file()`, `width`, `height`, Kitty/iTerm2/ANSI support
- `/Users/mohd/Projects/deployCLI/src/types/config.ts` — `screenshotScreens: string[]` confirmed, needs migration
- `/Users/mohd/Projects/deployCLI/package.json` — all existing deps confirmed

### Secondary (MEDIUM confidence)
- Android ADB official docs (https://developer.android.com/tools/adb) — `exec-out screencap -p`, `-s` serial flag, `adb devices` format
- emulator binary `~/Library/Android/sdk/emulator/emulator -list-avds` (live verified: returns `Medium_Phone_API_35`)
- `sys.boot_completed` property check — from CI community scripts, multiple sources agree

### Tertiary (LOW confidence)
- Android emulator serial stability (`emulator-5554` port assignment) — from community knowledge, not official docs
- iOS orientation via AppleScript — mentioned in community discussions but not tested

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries verified in `node_modules` or confirmed by live tool execution
- iOS capture commands: HIGH — `xcrun simctl io` verified live on this machine
- Android capture commands: HIGH — `adb exec-out screencap -p` documented in official ADB docs + confirmed in adb `--help`
- iOS orientation: HIGH (for the limitation) — `xcrun simctl` definitively has no rotate command
- Android orientation: LOW — `adb shell settings put system user_rotation 1` approach from community; not tested live
- Custom reorder prompt: MEDIUM — `@inquirer/core` API documented and confirmed; pattern is straightforward but custom build (no existing package)
- terminal-image: HIGH — v4.2.0 README confirmed, ESM compatibility matches existing project pattern

**Research date:** 2026-02-25
**Valid until:** 2026-03-25 (stable APIs; `terminal-image` and `@inquirer/core` are both mature)
