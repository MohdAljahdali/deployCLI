# Phase 3: iOS Build and Upload - Research

**Researched:** 2026-02-24
**Domain:** Flutter IPA build, xcrun altool (Xcode 26), Fastlane pilot, App Store Connect .p8 API key management, ora spinner multi-stage progress, execa streaming subprocess
**Confidence:** MEDIUM-HIGH — Core library APIs verified via Context7 (ora, execa). xcrun altool behavior under Xcode 26 is actively changing (fastlane issues #29739/#29743 unresolved as of context date); JSON output format requires empirical verification in live environment.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Build progress and output
- Spinner with phase text that updates per stage (compiling -> signing -> packaging) during `flutter build ipa`
- Each completed stage shows elapsed time (e.g., "compiling ✓ 3:24")
- After successful build: brief summary showing IPA path + file size + total build time
- Flutter warnings (deprecated APIs, etc.) displayed in a separate section after successful build
- Confirmation screen before build starts: shows version + platform + target, user presses Enter to proceed
- After build success, confirmation prompt before upload starts ("proceed to upload?") — since it sends to App Store
- Terminal bell sound (\a) on build/upload completion to alert the user if they switched tabs
- Upload progress: spinner with phases (validating -> uploading -> confirming) plus percentage if the upload tool provides it

#### Upload completion summary
- Full summary after successful upload: version, platform, build time, upload time, IPA size, TestFlight link/status

#### Error handling and recovery
- Build failure: show full Flutter output (not truncated) for complete diagnosis
- Upload failure: show the error and ask user "retry or cancel?" — no automatic retry
- xcrun altool silent failures (exit code 0 but failed): treat as a full error, same error screen as explicit failures
- Error messages include actionable suggestions based on error type (e.g., signing failure -> "check provisioning profile", network -> "check connection")
- On any failure: save complete build/upload output to a log file for later reference

#### Upload method selection
- User chooses upload method each time they upload (xcrun altool or Fastlane pilot)
- Both options always shown regardless of whether Fastlane is installed
- If user picks Fastlane pilot and it's not installed: clear error with installation instructions, stop (no fallback)

#### API key and authentication
- .p8 key resolution: check environment variable first (base64 encoded), then check file path in project config
- If key from env var (base64): decode and save to .flutter-deploy/ folder inside the project
- Temporary .p8 file cleanup: Claude's discretion
- If key not found anywhere: show error with instructions on how to create one from App Store Connect, then prompt user to enter the file path directly
- Validate that the key is usable before starting the build — don't waste build time on invalid credentials
- Support App-Specific Password as an alternative authentication method (in addition to .p8 API Key)

### Claude's Discretion
- Exact spinner library and animation style
- Log file naming convention and location
- .p8 temporary file cleanup strategy (delete after upload or keep)
- Percentage tracking implementation details (depends on what xcrun altool / Fastlane pilot expose)
- App-Specific Password storage and resolution pattern (follow same env var + config precedence as .p8)

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| IOS-01 | CLI builds iOS app with `flutter build ipa --release` | `flutter build ipa --release` produces IPA at `{projectPath}/build/ios/ipa/*.ipa`; execa async iteration for streaming output; ora spinner for stage progress |
| IOS-02 | CLI uploads IPA to TestFlight via xcrun altool with JSON output parsing for error detection | `xcrun altool --upload-package` is current syntax; `--output-format json` for structured output; must parse JSON `tool-errors`/`success-message` fields because exit code 0 can occur on failure; Xcode 26 changed error text format (`ERROR:` not `*** Error:`) |
| IOS-03 | CLI supports Fastlane pilot as alternative iOS uploader (configurable per project) | `fastlane pilot upload --ipa <path>` with `--api_key_path` or `--api_key` for auth; fastlane must be installed separately; detect via process check |
| IOS-04 | CLI handles .p8 API key file bootstrap (base64 decode from env var to disk if needed) | altool searches `./private_keys`, `~/private_keys`, `~/.private_keys`, `~/.appstoreconnect/private_keys` for `AuthKey_<keyId>.p8`; base64 decode pattern: `Buffer.from(b64, 'base64').toString()`; validate with `--list-providers` before build |
| IOS-05 | User can deploy to TestFlight only (ios command) | Requires build + upload sequence with confirmation gates; dry-run mode via `--dry-run` flag printing `[DRY-RUN]` prefix |
</phase_requirements>

---

## Summary

Phase 3 orchestrates two sequential operations — Flutter IPA build and TestFlight upload — with interactive confirmation gates between them. The technical complexity centers on three areas: (1) streaming long-running subprocess output while showing meaningful spinner stage updates; (2) detecting xcrun altool failures that return exit code 0 but embed errors in JSON output; and (3) resolving and validating .p8 API key credentials before the build starts to avoid wasted compile time.

The biggest active risk is xcrun altool behavior under Xcode 26. Apple changed the error output format (`ERROR:` prefix instead of `*** Error:`) and the tool now requires `--upload-package` instead of the deprecated `--upload-app`. The fastlane issues #29739 and #29743 (confirmed fixed in fastlane per merged PR #29740) reveal the specific breaking changes. However, because Xcode 26 is beta-era and tool behavior is still being verified, the JSON output format for altool upload success/failure cannot be fully specified from documentation alone — it must be verified empirically.

The existing codebase already has the correct foundation: `execa` for subprocess execution, `ora` for spinners, `@inquirer/prompts` for confirmations, and the `ProjectConfig` type already includes `iosUploader: 'altool' | 'fastlane'`, `appStoreKeyId`, and `appStoreIssuerId` fields. Phase 3 adds a new `src/commands/ios.ts` command that wires these pieces together.

**Primary recommendation:** Use `xcrun altool --upload-package` (not deprecated `--upload-app`) with `--output-format json`, parse both exit code AND JSON `tool-errors` field for failure detection. Validate credentials with `--list-providers` before starting the build. Treat any non-empty `tool-errors` array as failure regardless of exit code.

---

## Standard Stack

### Core (already in project)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| execa | ^9.6.1 | Subprocess execution with async iteration for streaming | Already installed; async iterator API perfectly fits streaming build output |
| ora | ^9.3.0 | Terminal spinner with stage text updates | Already installed; `.text` setter + `stopAndPersist()` fits multi-stage pattern |
| @inquirer/prompts | ^8.3.0 | `confirm()` for confirmation gates between stages | Already installed; used in Phase 2 |
| chalk | ^5.6.2 | Colorized output strings | Already installed; pinned per pre-Phase 1 decision |
| fs-extra | ^11.3.3 | File stat (IPA size), atomic write for decoded .p8, log file write | Already installed |

### No New Dependencies Required
All libraries needed for Phase 3 are already in `package.json`. No `npm install` step needed.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| execa async iteration | `child_process.spawn` with data events | execa already installed, cleaner API, better error objects |
| ora spinner | listr2 task list | listr2 would be more structured but adds dependency; ora already installed and sufficient |

---

## Architecture Patterns

### Recommended Project Structure for Phase 3
```
src/
├── commands/
│   └── ios.ts              # New: ios command handler (build + upload orchestration)
├── utils/
│   ├── ios-build.ts        # New: flutter build ipa runner, stage detection, log capture
│   ├── ios-upload.ts       # New: xcrun altool + fastlane pilot upload logic
│   └── api-key.ts          # New: .p8 key resolution, base64 decode, --list-providers validation
```

This follows the existing pattern where `commands/` holds the commander action handler and `utils/` holds the implementation logic (same as `commands/version.ts` + `utils/version.ts`).

### Pattern 1: Multi-Stage Spinner with Elapsed Time

Use a single `ora` spinner instance, mutating `.text` at stage transitions. Capture `Date.now()` at each stage start. On stage completion, call `stopAndPersist()` to lock the completed stage line with elapsed time, then start a new spinner for the next stage.

```typescript
// Source: Context7 /sindresorhus/ora
import ora from 'ora';

async function runBuildWithProgress(projectPath: string): Promise<BuildResult> {
  const stages = ['compiling', 'signing', 'packaging'] as const;
  const completedLines: string[] = [];

  let stageStart = Date.now();
  const spinner = ora('compiling...').start();

  // Each completed stage: stopAndPersist, then start fresh spinner for next
  function completeStage(stageName: string) {
    const elapsed = formatElapsed(Date.now() - stageStart);
    spinner.stopAndPersist({
      symbol: theme.success('✓'),
      text: `${stageName}  ${theme.dim(elapsed)}`,
    });
    stageStart = Date.now();
  }

  // Stream flutter output and detect stages
  const subprocess = execa('flutter', ['build', 'ipa', '--release'], {
    cwd: projectPath,
  });

  const allLines: string[] = [];
  const warningLines: string[] = [];

  for await (const line of subprocess) {
    allLines.push(line);
    if (line.includes('warning:') || line.includes('Warning:')) {
      warningLines.push(line);
    }
    // Stage detection heuristics based on flutter output keywords
    if (line.includes('Compiling') && spinner.text.startsWith('compiling')) {
      // already in compiling stage
    } else if (line.includes('Signing') || line.includes('Archive')) {
      if (spinner.text.startsWith('compiling')) {
        completeStage('compiling');
        spinner.start('signing...');
      }
    } else if (line.includes('IPA') || line.includes('build/ios/ipa')) {
      if (spinner.text.startsWith('signing')) {
        completeStage('signing');
        spinner.start('packaging...');
      }
    }
  }

  completeStage(spinner.text.split('...')[0]);
  return { allLines, warningLines };
}
```

**Stage detection note:** Flutter does not emit structured JSON progress events during `flutter build ipa`. Stage transitions must be inferred from line content. Known output patterns:
- `"Running Xcode build..."` → compiling stage started
- `"Build archive"` or `"Signing"` → signing stage
- `"Built build/ios/ipa/..."` → packaging complete (IPA path in this line)

### Pattern 2: xcrun altool JSON Output Parsing for Silent Failures

The critical requirement is IOS-02: xcrun altool can return exit code 0 even when the upload failed. The JSON output must be parsed to detect errors.

```typescript
// Source: altool man page + fastlane issue #29739 analysis
async function uploadWithAltool(params: AltoolUploadParams): Promise<UploadResult> {
  const args = buildAltoolArgs(params); // includes --output-format json

  let rawOutput = '';
  let exitCode: number | undefined;

  try {
    const result = await execa('xcrun', ['altool', ...args]);
    rawOutput = result.stdout;
    exitCode = result.exitCode;
  } catch (error) {
    if (error instanceof ExecaError) {
      rawOutput = error.stdout + error.stderr;
      exitCode = error.exitCode;
    }
    // Non-zero exit: definitely failed, but still parse output for error message
  }

  // Parse JSON regardless of exit code
  let parsed: AltoolJsonResponse | null = null;
  try {
    parsed = JSON.parse(rawOutput);
  } catch {
    // altool sometimes emits non-JSON lines before the JSON block
    const jsonMatch = rawOutput.match(/\{[\s\S]+\}/);
    if (jsonMatch) {
      parsed = JSON.parse(jsonMatch[0]);
    }
  }

  // Silent failure detection: exit 0 but errors in JSON
  const hasJsonErrors = parsed?.['tool-errors'] && parsed['tool-errors'].length > 0;

  if (exitCode !== 0 || hasJsonErrors) {
    const errorMessage = parsed?.['tool-errors']?.[0]?.message
      ?? parsed?.['os-error']
      ?? 'Unknown upload error';
    return { success: false, error: errorMessage, rawOutput };
  }

  return { success: true, rawOutput };
}
```

**Known xcrun altool JSON fields (from altool man page + fastlane source analysis):**
- `tool-version`: altool version string
- `tool-path`: path to altool binary
- `success-message`: present on success (e.g., `"No errors uploading '...'."`)
- `tool-errors`: array of error objects, present on failure (may exist with exit 0 in Xcode 26)
- `os-version`: OS version
- `providers`: array of provider objects (for `--list-providers` command)

**IMPORTANT - Xcode 26 change:** In Xcode 26, altool changed its error text format. Errors now appear as `ERROR: [ContentDelivery.Uploader...] message` in stderr/stdout instead of `*** Error: message`. The JSON `tool-errors` field approach is more robust than regex-matching stderr text.

### Pattern 3: .p8 Key Resolution Chain

```typescript
// Source: altool man page + CI/CD community practice
async function resolveApiKey(config: ProjectConfig, projectPath: string): Promise<KeyResult> {
  const keyId = process.env['APP_STORE_KEY_ID'] ?? config.appStoreKeyId;
  const issuerId = process.env['APP_STORE_ISSUER_ID'] ?? config.appStoreIssuerId;

  if (!keyId || !issuerId) {
    return { found: false, reason: 'missing-credentials' };
  }

  // Step 1: Check env var for base64-encoded .p8 content
  const b64Key = process.env['APP_STORE_CONNECT_PRIVATE_KEY'];
  if (b64Key) {
    const decoded = Buffer.from(b64Key, 'base64').toString('utf8');
    const destDir = path.join(projectPath, '.flutter-deploy');
    await fs.ensureDir(destDir);
    const keyPath = path.join(destDir, `AuthKey_${keyId}.p8`);
    await fs.writeFile(keyPath, decoded, { mode: 0o600 }); // restrict permissions
    return { found: true, keyId, issuerId, keyPath, isTemp: true };
  }

  // Step 2: Check standard altool search directories
  const searchDirs = [
    path.join(projectPath, 'private_keys'),
    path.join(os.homedir(), 'private_keys'),
    path.join(os.homedir(), '.private_keys'),
    path.join(os.homedir(), '.appstoreconnect', 'private_keys'),
  ];

  const keyFilename = `AuthKey_${keyId}.p8`;
  for (const dir of searchDirs) {
    const candidate = path.join(dir, keyFilename);
    if (await fs.pathExists(candidate)) {
      return { found: true, keyId, issuerId, keyPath: candidate, isTemp: false };
    }
  }

  // Step 3: Check project config for explicit path
  if (config.appStoreKeyPath && await fs.pathExists(config.appStoreKeyPath)) {
    return { found: true, keyId, issuerId, keyPath: config.appStoreKeyPath, isTemp: false };
  }

  return { found: false, reason: 'not-found', keyId, issuerId };
}
```

**altool's standard key search directories** (from altool man page, HIGH confidence):
1. `./private_keys` (relative to CWD)
2. `~/private_keys`
3. `~/.private_keys`
4. `~/.appstoreconnect/private_keys`
5. Or: set `$API_PRIVATE_KEYS_DIR` environment variable

The key filename format is always: `AuthKey_{keyId}.p8`

### Pattern 4: Key Validation Before Build (--list-providers)

Use `xcrun altool --list-providers` as a cheap connectivity + credential check. This command makes a network call to App Store Connect using the provided credentials without requiring an IPA. If it fails, the credentials are invalid — abort before the 3-5 minute build starts.

```typescript
// Source: altool man page + Apple Developer Forums recommendation
async function validateCredentials(keyId: string, issuerId: string): Promise<boolean> {
  try {
    const result = await execa('xcrun', [
      'altool', '--list-providers',
      '--apiKey', keyId,
      '--apiIssuer', issuerId,
      '--output-format', 'json',
    ]);
    const parsed = JSON.parse(result.stdout);
    // Success: parsed.providers array exists and no tool-errors
    return !parsed['tool-errors'] || parsed['tool-errors'].length === 0;
  } catch {
    return false;
  }
}
```

### Pattern 5: Fastlane Pilot Upload

Fastlane pilot uses a Fastfile or can be called directly from the command line. The CLI invokes it as a subprocess:

```typescript
// Source: fastlane docs + pilot action documentation
async function uploadWithFastlane(ipaPath: string, keyPath: string, keyId: string, issuerId: string): Promise<UploadResult> {
  // fastlane pilot upload is the CLI entry point for upload_to_testflight
  const apiKeyJson = JSON.stringify({
    key_id: keyId,
    issuer_id: issuerId,
    key_filepath: keyPath,
  });

  const args = [
    'pilot', 'upload',
    '--ipa', ipaPath,
    '--api_key', apiKeyJson,
    '--skip_waiting_for_build_processing', 'true',
  ];

  // Fastlane produces human-readable output, not JSON
  // Detect errors by checking exit code and scanning for "Error" in output
  try {
    const result = await execa('fastlane', args);
    return { success: true, rawOutput: result.stdout };
  } catch (error) {
    if (error instanceof ExecaError) {
      return { success: false, error: error.message, rawOutput: error.stdout + error.stderr };
    }
    throw error;
  }
}
```

**Fastlane pilot vs altool difference:** Fastlane emits human-readable output, not JSON. Error detection relies on non-zero exit code and text scanning. The Xcode 26 regex fix (PR #29740, merged) updated fastlane's `ERROR_REGEX` to handle both old (`*** Error:`) and new (`ERROR:`) formats. After the fix, fastlane is reliable for error detection again.

### Pattern 6: Finding IPA After Build

Flutter places the IPA in `{projectPath}/build/ios/ipa/` with the app name as filename (not a fixed name). Use glob/fs.readdir to find it:

```typescript
async function findBuiltIpa(projectPath: string): Promise<string | null> {
  const ipaDir = path.join(projectPath, 'build', 'ios', 'ipa');
  const exists = await fs.pathExists(ipaDir);
  if (!exists) return null;

  const files = await fs.readdir(ipaDir);
  const ipaFile = files.find(f => f.endsWith('.ipa'));
  return ipaFile ? path.join(ipaDir, ipaFile) : null;
}
```

### Pattern 7: App-Specific Password Authentication

As an alternative to .p8 API key, xcrun altool supports Apple ID + App-Specific Password:

```bash
xcrun altool --upload-package <ipa> \
  --type ios \
  --apple-id <numeric-app-id> \
  --bundle-id <bundle-id> \
  --bundle-version <build-number> \
  --bundle-short-version-string <version> \
  -u <apple-id-email> \
  -p <app-specific-password> \
  --output-format json
```

App-Specific Password resolution pattern (following same env var + config precedence as .p8 per discretion decision):
- Env var: `APPLE_APP_SPECIFIC_PASSWORD`
- Config field: `config.appleAppSpecificPassword` (new field to add to `ProjectConfig`)
- Email: `APPLE_ID` env var or `config.appleId` config field
- If using app-specific password, `--list-providers` validation also works

### Pattern 8: xcrun altool Full Command (--upload-package)

**Current (Xcode 26+) preferred syntax:**
```bash
xcrun altool --upload-package <ipa-path> \
  --type ios \
  --apiKey <key-id> \
  --apiIssuer <issuer-id> \
  --apple-id <numeric-app-id> \
  --bundle-id <bundle-identifier> \
  --bundle-version <build-number> \
  --bundle-short-version-string <version-string> \
  --output-format json
```

**Required fields for `--upload-package`** (MEDIUM confidence — from altool man page + multiple community sources):
- `--type ios` — platform
- `--apiKey` / `--apiIssuer` — authentication
- `--apple-id` — numeric app ID from App Store Connect
- `--bundle-id` — CFBundleIdentifier
- `--bundle-version` — CFBundleVersion (build number)
- `--bundle-short-version-string` — CFBundleShortVersionString (semantic version)

**`ProjectConfig` already has:** `appStoreKeyId`, `appStoreIssuerId`. Missing: `appleId` (numeric), `bundleId`. These need to be added to `ProjectConfig` type and prompted during project setup or `ios` command first run.

### Anti-Patterns to Avoid
- **Relying solely on exit code for altool:** xcrun altool Xcode 26 returns exit 0 on some failures. Always parse JSON output.
- **Using `--upload-app` flag:** Deprecated in favor of `--upload-package`. May silently fail or behave unexpectedly in Xcode 26.
- **Buffering all flutter output before showing spinner:** The build takes 3-5 minutes. Stream output in real-time, update spinner text at stage boundaries.
- **Writing .p8 key to world-readable location:** Use `mode: 0o600` (owner-read-only) when writing decoded keys to disk.
- **Not cleaning up temp .p8 files on error:** Use try/finally to ensure cleanup even on build/upload failure.
- **Running `flutter build ipa` without confirming credentials first:** Build takes 3-5 minutes; validate credentials first with `--list-providers`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Subprocess streaming | Custom EventEmitter on child_process | execa async iteration | Already installed; handles errors, line splitting, encoding |
| Terminal spinner | Custom stdout cursor tricks | ora (already installed) | Handles TTY detection, CI mode, concurrent updates |
| .p8 key validation | Custom JWT verification | xcrun altool --list-providers | Uses Apple's own auth stack; tests real connectivity |
| IPA file discovery | Manual glob patterns | fs.readdir + .ipa filter | Simple, reliable, no extra dep needed |
| Log file write | Custom stream sink | fs-extra.outputFile | Atomic, handles mkdir, already installed |

**Key insight:** The toolchain (flutter, xcrun, fastlane) is the authoritative source. Don't rebuild what Apple and Google have already solved; orchestrate their tools and parse their output.

---

## Common Pitfalls

### Pitfall 1: xcrun altool Silent Failures (Exit Code 0 + Error in JSON)
**What goes wrong:** altool returns exit code 0 and reports "Successfully uploaded package" in stdout, but the JSON `tool-errors` array is non-empty with the actual error.
**Why it happens:** Xcode 26 changed the internal error handling — some upload errors are caught internally and reported in structured output but don't propagate to process exit code. This was the root cause of fastlane issues #29739 and #29743.
**How to avoid:** Always parse `--output-format json` output and check `tool-errors` array. Treat non-empty `tool-errors` as failure regardless of exit code.
**Warning signs:** Upload "succeeds" but build never appears in TestFlight; fastlane logs show "Successfully uploaded package to App Store Connect" but no build appears.

### Pitfall 2: --upload-app vs --upload-package Confusion
**What goes wrong:** Using deprecated `--upload-app` with Xcode 26's altool causes silent failures or wrong-app selection (issue #29743 root cause).
**Why it happens:** `--upload-app` doesn't require explicit `--apple-id` and `--bundle-id`, so altool guesses — sometimes incorrectly when there are multiple apps with similar bundle IDs.
**How to avoid:** Always use `--upload-package` with explicit `--apple-id`, `--bundle-id`, `--bundle-version`, `--bundle-short-version-string`.
**Warning signs:** Upload targets wrong app; "bundle identifier cannot be changed from current value" error.

### Pitfall 3: Flutter Stage Detection Fragility
**What goes wrong:** Flutter's output format for `flutter build ipa` is not documented as a stable API. Line content used for stage detection may change across Flutter versions.
**Why it happens:** Flutter doesn't emit structured progress events; stage detection relies on text pattern matching.
**How to avoid:** Use conservative stage detection — if a line doesn't match any known pattern, stay in current stage rather than advancing. Log all flutter output to file for debugging. Test against actual Flutter output.
**Warning signs:** Spinner shows wrong stage or jumps stages unexpectedly.

### Pitfall 4: .p8 Key Search Directory CWD Sensitivity
**What goes wrong:** altool's `./private_keys` search is relative to the CWD when altool runs, not the project directory. If execa is called without `cwd: projectPath`, altool won't find the key in the project's `private_keys/` folder.
**Why it happens:** altool resolves `./private_keys` relative to its own CWD.
**How to avoid:** Either: (a) always pass `cwd: projectPath` to execa when calling altool, or (b) decode/copy the key to an absolute path and pass `--api-key-path` if supported, or (c) use the standard `~/.appstoreconnect/private_keys/` location which is CWD-independent.
**Warning signs:** "Could not find API key file" errors despite key existing on disk.

### Pitfall 5: Fastlane Not Installed — Error vs Fallback
**What goes wrong:** User selects Fastlane pilot upload method, fastlane is not installed, but the code falls back to altool silently.
**Why it happens:** Temptation to make the UX "just work" by falling back.
**How to avoid:** Per locked decision: if user picks Fastlane and it's not installed, show clear error with `gem install fastlane` instruction and stop. No fallback to altool.
**Warning signs:** Would manifest as silent incorrect behavior — user thinks they're using fastlane but altool ran instead.

### Pitfall 6: IPA Stat Before/After Build
**What goes wrong:** Calling `fs.stat` on the IPA path before the build completes, or not finding the IPA because flutter put it in a different location.
**Why it happens:** The IPA filename is derived from the app name, not a fixed string.
**How to avoid:** Use `findBuiltIpa()` (readdir + .ipa filter) after build completes. Extract IPA path from flutter's stdout line `"Built build/ios/ipa/AppName.ipa"` as the primary source, with directory scan as fallback.
**Warning signs:** "IPA not found" error immediately after "build succeeded" message.

### Pitfall 7: Dry-Run Mode Completeness
**What goes wrong:** `--dry-run` mode runs `flutter build ipa` because that code path is shared.
**Why it happens:** Dry-run flag check forgotten in build code path.
**How to avoid:** Check `isDryRun` flag at the very start of `runBuild()` and `runUpload()` functions and return immediately with printed `[DRY-RUN] flutter build ipa --release` instead.
**Warning signs:** `--dry-run` flag takes 3-5 minutes (actual build ran).

---

## Code Examples

Verified patterns from official sources:

### ora: Multi-Stage Spinner with stopAndPersist
```typescript
// Source: Context7 /sindresorhus/ora (readme.md + code examples)
import ora from 'ora';
import chalk from 'chalk';

const spinner = ora('compiling...').start();
const stageStart = Date.now();

// On stage completion:
spinner.stopAndPersist({
  symbol: chalk.green('✓'),
  text: `compiling  ${chalk.dim('3:24')}`,
});

// Start next stage:
const spinner2 = ora('signing...').start();
```

### ora: Failure
```typescript
// Source: Context7 /sindresorhus/ora
spinner.fail('Build failed');
// Output: ✖ Build failed
```

### execa: Async Iteration for Real-Time Output
```typescript
// Source: Context7 /sindresorhus/execa (lines.md)
import { execa, ExecaError } from 'execa';

const subprocess = execa('flutter', ['build', 'ipa', '--release'], { cwd: projectPath });
const lines: string[] = [];

try {
  for await (const line of subprocess) {
    lines.push(line);
    // update spinner text based on line content
  }
} catch (error) {
  if (error instanceof ExecaError) {
    // error.stdout, error.stderr, error.exitCode available
    // error.stdout contains all output captured before failure
  }
  throw error;
}
```

### execa: Capture All Output on Failure
```typescript
// Source: Context7 /sindresorhus/execa (errors.md)
try {
  await execa('xcrun', ['altool', ...args]);
} catch (error) {
  if (error instanceof ExecaError) {
    console.error(error.exitCode);     // exit code (number | undefined)
    console.error(error.stdout);       // stdout captured before failure
    console.error(error.stderr);       // stderr captured before failure
    console.error(error.shortMessage); // "Command failed with exit code N: ..."
  }
}
```

### xcrun altool: Validate Credentials
```bash
# Source: altool man page (keith.github.io/xcode-man-pages/altool.1.html)
xcrun altool --list-providers \
  --apiKey <KEY_ID> \
  --apiIssuer <ISSUER_ID> \
  --output-format json
```

### xcrun altool: Upload IPA (current syntax)
```bash
# Source: altool man page + fastlane issue #29743 analysis
xcrun altool --upload-package <IPA_PATH> \
  --type ios \
  --apiKey <KEY_ID> \
  --apiIssuer <ISSUER_ID> \
  --apple-id <NUMERIC_APP_ID> \
  --bundle-id <BUNDLE_IDENTIFIER> \
  --bundle-version <BUILD_NUMBER> \
  --bundle-short-version-string <VERSION> \
  --output-format json
```

### fastlane pilot: Upload
```bash
# Source: fastlane docs (docs.fastlane.tools/actions/upload_to_testflight)
fastlane pilot upload \
  --ipa /path/to/App.ipa \
  --api_key '{"key_id":"D83848D23","issuer_id":"227b0bbf-...","key_filepath":"./AuthKey_D83848D23.p8"}' \
  --skip_waiting_for_build_processing true
```

### .p8 Key: Base64 Decode and Write
```typescript
// Source: CI/CD community practice (multiple verified sources)
import * as fs from 'fs-extra';
import * as path from 'path';

const b64 = process.env['APP_STORE_CONNECT_PRIVATE_KEY']!;
const decoded = Buffer.from(b64, 'base64').toString('utf8');
const keyPath = path.join(destDir, `AuthKey_${keyId}.p8`);
await fs.writeFile(keyPath, decoded, { mode: 0o600 });
```

### Log File: Save Full Output on Failure
```typescript
// Source: fs-extra docs + established pattern in codebase
import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';

const logDir = path.join(os.homedir(), '.flutter-deploy', 'logs');
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const logPath = path.join(logDir, `ios-build-${timestamp}.log`);
await fs.outputFile(logPath, fullOutput);
// fs.outputFile creates directories as needed (fs-extra method)
```

### Terminal Bell
```typescript
// Source: ANSI standard, no library needed
process.stdout.write('\a');
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `xcrun altool --upload-app` | `xcrun altool --upload-package` with explicit flags | Xcode 14+ deprecation, actively enforced Xcode 26 | Must use new syntax to avoid silent failures |
| Regex on stderr for error detection | Parse `--output-format json` + `tool-errors` field | Xcode 26 (late 2025) changed error text format | Must parse JSON, not rely on text patterns |
| Fastlane `ERROR_REGEX = /\*\*\* Error:\s+(.+)/` | `ERROR_REGEX = /(?:\*\*\*\s*)?ERROR:\s+(.+)/i` | Xcode 26 (fixed in fastlane PR #29740, merged) | If using fastlane, ensure fastlane is up to date |

**Deprecated/outdated:**
- `xcrun altool --upload-app`: Deprecated, causes silent failures in Xcode 26 especially with multiple similar bundle IDs
- Parsing altool stderr text for `*** Error:`: Broken in Xcode 26; use JSON output format instead

---

## Open Questions

1. **xcrun altool JSON `tool-errors` field exact schema under Xcode 26**
   - What we know: The field name `tool-errors` is documented in altool man page; fastlane's notarize.rb checks `product-errors` (for notarization, not upload); `success-message` field documented
   - What's unclear: Whether the upload JSON uses `tool-errors` or a different field name; whether the structure is `[{message: string, code: number}]` or different
   - Recommendation: On first integration, log the raw JSON output in dev/test mode. Write a test that runs `--list-providers` with valid credentials and inspect the actual JSON structure before finalizing the parser.

2. **flutter build ipa output lines for stage detection**
   - What we know: Flutter outputs human-readable progress; `"Built build/ios/ipa/..."` is the completion line
   - What's unclear: Exact intermediate stage markers differ between Flutter versions
   - Recommendation: Run `flutter build ipa --release` against a real project, capture full output, and build the stage detector from empirical evidence. Make stage detection best-effort — if uncertain, stay in current stage.

3. **ProjectConfig missing fields: appleId (numeric) and bundleId**
   - What we know: `--upload-package` requires `--apple-id` (numeric app ID) and `--bundle-id`; these are not in current `ProjectConfig`
   - What's unclear: Where to prompt for them — during `ios` command first run or during project setup
   - Recommendation: Prompt for them at the start of the `ios` command on first use (when missing from config), save to `ProjectConfig`, and reuse on subsequent runs. This avoids polluting the project setup wizard with iOS-specific fields before the user needs them.

4. **Temp .p8 file cleanup strategy (Claude's Discretion)**
   - What we know: Key decoded to `{projectPath}/.flutter-deploy/AuthKey_{keyId}.p8`; fs.writeFile with `mode: 0o600`
   - Recommendation: Delete after upload completes (success or failure) using try/finally. If the user runs the CLI frequently in CI with the env var approach, recreating the file each time is fine since it's cheap. Add `{projectPath}/.flutter-deploy/` to `.gitignore` instructions in error output if key file was created there.

5. **Upload percentage progress**
   - What we know: The locked decision says "percentage if the upload tool provides it"; altool's `--show-progress` flag exists but is documented as showing a progress indicator, not necessarily a percentage
   - What's unclear: Whether `--show-progress` emits parseable percentage values
   - Recommendation: Implement spinner phases (validating → uploading → confirming) without percentage as the baseline. Add percentage tracking only if `--show-progress` output parsing is feasible after empirical testing.

---

## Sources

### Primary (HIGH confidence)
- Context7 `/sindresorhus/ora` — spinner API: `.text`, `.stopAndPersist()`, `.succeed()`, `.fail()`, instance properties
- Context7 `/sindresorhus/execa` — async iteration, ExecaError properties (exitCode, stdout, stderr), error handling
- `https://keith.github.io/xcode-man-pages/altool.1.html` — altool command syntax, authentication options, `--list-providers`, `--output-format json`, standard .p8 search directories
- `https://docs.flutter.dev/deployment/ios` — `flutter build ipa --release` command, output paths (`build/ios/ipa/`, `build/ios/archive/`)
- `https://docs.fastlane.tools/actions/upload_to_testflight/` — `fastlane pilot upload` syntax, `--ipa`, `--api_key` parameters

### Secondary (MEDIUM confidence)
- `https://github.com/fastlane/fastlane/issues/29739` — Xcode 26 altool error format change (`ERROR:` vs `*** Error:`), fix merged in PR #29740
- `https://github.com/fastlane/fastlane/issues/29743` — Xcode 26 `--upload-app` silent failure with similar bundle IDs; `--upload-package` with `--apple-id` as fix
- `https://github.com/fastlane/fastlane/blob/master/fastlane/lib/fastlane/actions/notarize.rb` — fastlane's XML parsing approach for `product-errors` field (notarize, not upload — pattern applicable)
- `https://blog.xojo.com/2025/01/14/uploading-macos-builds-to-app-store-connect/` — `--upload-package` command structure with all required flags (Jan 2025)

### Tertiary (LOW confidence — needs empirical verification)
- xcrun altool JSON upload response field names (`tool-errors`, `success-message`) — inferred from man page + `--list-providers` field documentation, not directly observed from upload command
- Flutter build IPA stage detection line patterns — inferred from general Flutter build output descriptions, not from structured documentation

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already installed, APIs verified via Context7
- Architecture: HIGH — follows established codebase pattern (commands/ + utils/), all patterns are standard Node.js/TypeScript
- xcrun altool behavior: MEDIUM — command syntax from man page (HIGH), but Xcode 26 JSON field names and silent failure specifics need empirical verification (MEDIUM)
- Fastlane pilot: MEDIUM — CLI syntax verified from docs; Xcode 26 compatibility issue documented as fixed in PR #29740
- .p8 key resolution: HIGH — search directories from man page, base64 decode is standard Node.js

**Research date:** 2026-02-24
**Valid until:** 2026-03-24 (30 days for Xcode 26 stable patterns; sooner if Xcode 26 ships GA with further altool changes)

**Critical prerequisite:** Before finalizing the altool JSON parser, run `xcrun altool --list-providers --output-format json` against a real App Store Connect account on Xcode 26 and inspect the actual JSON structure. This 2-minute test will answer Open Question #1 definitively.
