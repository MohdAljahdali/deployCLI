# Phase 4: Android Build and Upload - Research

**Researched:** 2026-02-24
**Domain:** Flutter AAB build, Google Play Developer API (edits workflow), fastlane supply, Service Account JSON key management, versionCode cross-track validation, ora spinner multi-stage progress, execa streaming subprocess
**Confidence:** MEDIUM-HIGH — Core library APIs verified via Context7 (ora, execa) and official Google Play API docs. fastlane supply CLI parameters verified via fastlane docs. googleapis Node.js client workflow verified via official docs + community examples. Android-specific Flutter output line patterns for stage detection are LOW confidence (no stable API).

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Build progress and output
- Same pattern as iOS: multi-stage spinner (compiling → bundling → packaging) with elapsed time per stage and ✓ on completion
- After successful build: brief summary showing AAB path + file size + total build time
- Gradle/Flutter warnings (deprecated APIs, lint) displayed in a separate section after successful build
- Confirmation screen before build starts: shows version + platform + target track, user presses Enter to proceed
- After build success, confirmation prompt before upload starts ("proceed to upload?") — uploading is irreversible
- Terminal bell sound (\a) on build/upload completion
- Upload progress: spinner with phases plus percentage if the upload tool provides it
- Full upload completion summary: version, versionCode, track, build time, upload time, AAB size

#### Error handling and recovery
- Same pattern as iOS throughout
- Build failure: show full Flutter/Gradle output (not truncated) for complete diagnosis
- Upload failure: show the error and ask user "retry or cancel?" — no automatic retry
- Error messages include actionable suggestions based on error type (e.g., signing failure → "check keystore", network → "check connection", auth → "check Service Account permissions")
- On any failure: save complete build/upload output to a log file for later reference

#### versionCode cross-track validation
- Check BEFORE build — don't waste build time on an invalid versionCode
- Query max versionCode across ALL Google Play tracks (internal, alpha, beta, production)
- If current versionCode ≤ max across tracks: show warning with the conflict details, suggest the correct number (max + 1), user accepts or cancels
- Claude's discretion on showing per-track breakdown vs just the max
- If Google Play API is unreachable for versionCode check: BLOCK and stop — no upload without verification

#### Upload track selection
- Support all tracks: internal, alpha, beta, production
- Default track when running `android` directly (no beta/release context): internal
- Context-driven: beta → internal, release → production (Phase 5 provides context)
- Optional `--track` flag overrides context default
- Upload method selection prompt each time (fastlane supply or Google Play API direct)
- If user picks fastlane supply and it's not installed: clear error with installation instructions, stop (no fallback)

#### First-time upload guidance
- When Play API returns 404 (app not yet on Google Play): show detailed step-by-step instructions for uploading first AAB manually via Play Console web interface
- Include actionable steps, not just a generic message

#### Authentication and Google Play setup
- Service Account JSON key resolution: env var (auto-detect path vs base64) → config path → error with instructions + prompt for path
- Env var auto-detection: if value starts with `/` or `.` it's a path; otherwise treat as base64 content
- Base64 decoded JSON saved to {projectPath}/.flutter-deploy/ with mode 0o600
- Temp JSON file deleted after upload (same as iOS .p8 cleanup)
- Validate credentials before build — don't waste build time on invalid auth
- If key not found anywhere: show error with instructions on how to create a Service Account in Google Play Console, then prompt user to enter the file path
- Save JSON key path to project config after first manual entry
- Env var name: Claude's discretion (choose the most conventional name)

### Claude's Discretion
- Exact env var name for Service Account JSON
- Per-track versionCode breakdown display format (table vs single max line)
- Exact spinner library and animation style
- Log file naming convention and location
- Percentage tracking implementation details (depends on what fastlane supply / Google Play API expose)
- Google Play API direct upload implementation approach (googleapis npm package or raw HTTP)

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| AND-01 | CLI builds Android app with `flutter build appbundle --release` | Command verified in Flutter docs; AAB output at `{projectPath}/build/app/outputs/bundle/release/app.aab`; execa async iteration for streaming; ora spinner for stage progress; same pattern as ios-build.ts |
| AND-02 | CLI uploads AAB to Google Play internal track via fastlane supply | `fastlane supply --aab <path> --track internal --package_name <pkg> --json_key <path>` verified via fastlane docs; applicationNotFound error is the first-time upload signal |
| AND-03 | CLI uploads AAB to Google Play production track for release command | Same fastlane supply command with `--track production`; or `googleapis` edits workflow with `track: 'production'`; track selection via `--track` flag |
| AND-04 | CLI detects first-time upload scenario and shows clear guidance | Error `applicationNotFound` (404 from API) = app not yet on Play Console; must show step-by-step manual upload instructions |
| AND-05 | CLI validates versionCode is greater than max across all Google Play tracks | Use Google Play API edits.tracks.list to get all tracks; parse releases[].versionCodes[] (string array) across all tracks; compare against current pubspec buildNumber |
| AND-06 | User can deploy to Google Play only (android command) | New `src/commands/android.ts` command mirroring ios.ts structure; registered in index.ts; --dry-run flag required |
</phase_requirements>

---

## Summary

Phase 4 mirrors Phase 3's iOS pattern almost exactly, with three key differences replacing the iOS-specific concerns: (1) the upload target is Google Play instead of App Store Connect, using either fastlane supply or the Google Play Developer API's edit-commit workflow; (2) versionCode validation requires querying across all Google Play tracks BEFORE the build starts, since Google Play enforces global versionCode uniqueness and provides poor error messages on duplicates; and (3) Service Account JSON key management replaces .p8 API key management, using a similar env-var-to-disk pattern but with auto-detection of path vs base64 content.

The biggest architectural decision is the upload implementation: fastlane supply is simpler to invoke as a subprocess (like fastlane pilot), but the Google Play Developer API's `googleapis` Node.js client offers more control and doesn't require a Ruby/fastlane installation. The decision is left to Claude's discretion — this research recommends `googleapis` (the `@googleapis/androidpublisher` package) for the direct API path, because it enables versionCode pre-validation without a separate API client, provides precise error detection, and doesn't add a Ruby toolchain dependency. However, fastlane supply remains as the alternative method (same "choose each time" pattern as iOS).

The existing codebase already has all required libraries installed (execa, ora, @inquirer/prompts, chalk, fs-extra). The only new dependency is `googleapis` (or the focused `@googleapis/androidpublisher` package) if the direct API upload path is chosen. The `ProjectConfig` type already has `googlePlayKeyPath` and `lastPublishedAndroidBuildNumber` fields from prior phases; it needs `androidPackageName` added for the upload step.

**Primary recommendation:** Use `@googleapis/androidpublisher` for both versionCode validation (edits.tracks.list) and direct upload (edits.insert → edits.bundles.upload → edits.tracks.update → edits.commit). Use fastlane supply as the alternative method. Mirror the ios-build.ts / ios-upload.ts / api-key.ts / ios.ts file structure exactly.

---

## Standard Stack

### Core (already in project)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| execa | ^9.6.1 | Subprocess execution with async iteration for streaming flutter build output | Already installed; same pattern as ios-build.ts |
| ora | ^9.3.0 | Terminal spinner with stage text updates | Already installed; same pattern as ios-build.ts |
| @inquirer/prompts | ^8.3.0 | `confirm()`, `select()`, `input()` for interactive flow | Already installed; same pattern as ios.ts |
| chalk | ^5.6.2 | Colorized output strings | Already installed |
| fs-extra | ^11.3.3 | File stat (AAB size), atomic write for decoded JSON key, log file write | Already installed |

### New Dependency Required
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| googleapis | ^171.4.0 | Google Play Developer API (androidpublisher v3): edits workflow, tracks list, bundles upload | Official Google client; same package used by all major CI/CD tools; includes TypeScript types |

**Alternative:** Use `@googleapis/androidpublisher` (^35.3.0) — same API, smaller focused package. Either works. `googleapis` is preferred since the project may use other Google APIs in the future.

**For fastlane supply path:** No new dependencies needed — fastlane is invoked as a subprocess (same as fastlane pilot in iOS).

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| googleapis client | Raw HTTP requests to androidpublisher API | googleapis already handles auth, retries, TypeScript types — no reason to hand-roll HTTP |
| googleapis client | fastlane supply only (no direct API) | fastlane supply requires Ruby+fastlane installed, harder to detect 404 applicationNotFound precisely |
| @googleapis/androidpublisher | googleapis (full package) | @googleapis/androidpublisher is 90% smaller; use if bundle size matters; googleapis is fine for a CLI |

**Installation:**
```bash
npm install googleapis
```

---

## Architecture Patterns

### Recommended Project Structure for Phase 4
```
src/
├── commands/
│   └── android.ts              # New: android command handler (build + upload orchestration)
├── utils/
│   ├── android-build.ts        # New: flutter build appbundle runner, stage detection, log capture
│   ├── android-upload.ts       # New: fastlane supply + googleapis direct upload logic
│   └── play-key.ts             # New: Service Account JSON key resolution, base64 decode, credential validation
```

This mirrors the iOS structure exactly:
- `commands/android.ts` → `commands/ios.ts`
- `utils/android-build.ts` → `utils/ios-build.ts`
- `utils/android-upload.ts` → `utils/ios-upload.ts`
- `utils/play-key.ts` → `utils/api-key.ts`

### Pattern 1: Multi-Stage Spinner — Same as iOS (HIGH confidence)

The exact same `completeStage` / `stopAndPersist` pattern from `ios-build.ts` applies. Stages for Android are: `compiling → bundling → packaging`.

```typescript
// Source: mirrors ios-build.ts pattern exactly
import ora, { type Ora } from 'ora';
import { theme } from '../ui/theme.js';

export type AndroidBuildStage = 'compiling' | 'bundling' | 'packaging';

function completeStage(spinner: Ora, stageName: string, stageStartMs: number): void {
  const elapsed = formatElapsed(Date.now() - stageStartMs);
  spinner.stopAndPersist({
    symbol: theme.success('✓'),
    text: `${stageName}  ${theme.dim(elapsed)}`,
  });
}
```

**Stage detection heuristics for `flutter build appbundle`** (MEDIUM confidence — inferred from Flutter CLI behavior, not stable API):
- Initial → `compiling`: build starts; Flutter emits Gradle initialization lines
- `compiling` → `bundling`: line contains `Running Gradle task 'bundleRelease'` or `Bundling`
- `bundling` → `packaging`: line contains `Built build/app/outputs/bundle/release/app.aab`

**Known Flutter appbundle output lines:**
- `"Running Gradle task 'bundleRelease'..."` — Gradle task start
- `"Built build/app/outputs/bundle/release/app.aab"` — build completion + AAB path in this line
- Warning lines match `/warning:/i` or `/deprecat/i` patterns

### Pattern 2: Finding the Built AAB

Unlike iOS where the IPA name varies, Flutter appbundle output is fixed:

```typescript
// Source: Flutter docs (docs.flutter.dev/deployment/android) — HIGH confidence
export async function findBuiltAab(projectPath: string): Promise<string | null> {
  const aabPath = path.join(
    projectPath,
    'build', 'app', 'outputs', 'bundle', 'release', 'app.aab'
  );
  const exists = await fs.pathExists(aabPath);
  return exists ? aabPath : null;
}
```

**Key difference from iOS:** The AAB path is fixed (`build/app/outputs/bundle/release/app.aab`), not discovered via readdir. No need for a dynamic file search. Extract path from the Flutter output line `"Built build/app/outputs/bundle/release/app.aab"` as primary source, with direct path check as fallback.

### Pattern 3: Service Account JSON Key Resolution

Mirrors the `.p8` key resolution chain from `api-key.ts` with one key difference: auto-detection of path vs base64 from the env var value.

```typescript
// Source: Context decision (CONTEXT.md) + mirrors api-key.ts pattern
export async function resolvePlayKey(
  config: ProjectConfig,
  projectPath: string,
): Promise<PlayKeyResolutionResult> {
  // 1. Check env var (GOOGLE_PLAY_SERVICE_ACCOUNT_KEY — see Claude's Discretion)
  const envValue = process.env['GOOGLE_PLAY_SERVICE_ACCOUNT_KEY'];
  if (envValue) {
    // Auto-detect path vs base64: if starts with '/' or '.', it's a path
    if (envValue.startsWith('/') || envValue.startsWith('.')) {
      // It's a file path
      if (await fs.pathExists(envValue)) {
        return { found: true, keyPath: envValue, isTemp: false };
      }
      return { found: false, reason: 'env-path-not-found' };
    } else {
      // Treat as base64 JSON content
      const decoded = Buffer.from(envValue, 'base64').toString('utf8');
      const destDir = path.join(projectPath, '.flutter-deploy');
      await fs.ensureDir(destDir);
      const keyPath = path.join(destDir, 'play-service-account.json');
      await fs.writeFile(keyPath, decoded, { mode: 0o600 });
      return { found: true, keyPath, isTemp: true };
    }
  }

  // 2. Check config.googlePlayKeyPath
  if (config.googlePlayKeyPath && await fs.pathExists(config.googlePlayKeyPath)) {
    return { found: true, keyPath: config.googlePlayKeyPath, isTemp: false };
  }

  return { found: false, reason: 'not-found' };
}
```

**Env var name recommendation (Claude's Discretion):** `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY`
This follows the pattern of `APP_STORE_CONNECT_PRIVATE_KEY` used for iOS. Alternative: `GOOGLE_PLAY_JSON_KEY` (fastlane's convention is `SUPPLY_JSON_KEY`). `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` is the most descriptive and conventional for server-to-server auth.

**Cleanup:** Same `cleanupTempKey` pattern — delete after upload using try/finally.

### Pattern 4: Service Account JSON Credential Validation

Use the googleapis client to validate credentials before the build starts. The cheapest validation is listing the app's tracks (requires a valid edit session) or attempting to insert an edit.

```typescript
// Source: googleapis.dev/nodejs/googleapis + Google Play Developer API docs
import { google } from 'googleapis';
import * as fs from 'fs-extra';

export async function validatePlayCredentials(
  keyPath: string,
  packageName: string,
): Promise<{ valid: boolean; error?: string; isFirstUpload?: boolean }> {
  try {
    const keyContent = await fs.readJson(keyPath) as object;
    const auth = new google.auth.GoogleAuth({
      credentials: keyContent,
      scopes: ['https://www.googleapis.com/auth/androidpublisher'],
    });

    const androidpublisher = google.androidpublisher({ version: 'v3', auth });

    // Insert a temporary edit to validate credentials
    const editResponse = await androidpublisher.edits.insert({
      packageName,
      requestBody: {},
    });

    const editId = editResponse.data.id!;

    // Delete the edit immediately (don't commit it)
    await androidpublisher.edits.delete({ packageName, editId });

    return { valid: true };
  } catch (err: unknown) {
    const apiError = err as { code?: number; message?: string; errors?: Array<{ reason?: string }> };

    // 404 applicationNotFound = app not yet on Google Play
    if (apiError.code === 404 ||
        apiError.errors?.[0]?.reason === 'applicationNotFound') {
      return { valid: true, isFirstUpload: true };
    }

    // 401/403 = invalid credentials
    const error = apiError.message ?? 'Unknown error';
    return { valid: false, error };
  }
}
```

**Note:** The validation call inserts and immediately deletes an edit. This is cheap (no uploads) and tests real connectivity + auth. The `delete` call is optional if desired — uncommitted edits expire automatically. However, deleting is cleaner.

**First-upload detection during validation:** If `edits.insert` returns 404 with `applicationNotFound`, the credentials are valid but the app hasn't been published yet. This should show the first-time guidance immediately during validation, before wasting build time.

### Pattern 5: versionCode Cross-Track Validation (Critical)

```typescript
// Source: Google Play Developer API docs (developers.google.com/android-publisher/api-ref/rest/v3/edits.tracks/list)
// + Track schema (versionCodes is string[] in int64 format)

export interface VersionCodeCheckResult {
  valid: boolean;
  currentVersionCode: number;
  maxVersionCode: number;
  maxTrack?: string;        // which track had the max (for display)
  suggestedVersionCode: number;  // maxVersionCode + 1
}

export async function checkVersionCodeAcrossTracks(
  keyPath: string,
  packageName: string,
  currentVersionCode: number,
): Promise<VersionCodeCheckResult> {
  const keyContent = await fs.readJson(keyPath) as object;
  const auth = new google.auth.GoogleAuth({
    credentials: keyContent,
    scopes: ['https://www.googleapis.com/auth/androidpublisher'],
  });
  const androidpublisher = google.androidpublisher({ version: 'v3', auth });

  // Insert a temporary edit to query tracks
  const editResponse = await androidpublisher.edits.insert({
    packageName,
    requestBody: {},
  });
  const editId = editResponse.data.id!;

  try {
    const tracksResponse = await androidpublisher.edits.tracks.list({
      packageName,
      editId,
    });

    const tracks = tracksResponse.data.tracks ?? [];
    let maxVersionCode = 0;
    let maxTrack = '';

    for (const track of tracks) {
      for (const release of track.releases ?? []) {
        for (const vcStr of release.versionCodes ?? []) {
          const vc = parseInt(vcStr, 10);
          if (!isNaN(vc) && vc > maxVersionCode) {
            maxVersionCode = vc;
            maxTrack = track.track ?? '';
          }
        }
      }
    }

    return {
      valid: currentVersionCode > maxVersionCode,
      currentVersionCode,
      maxVersionCode,
      maxTrack,
      suggestedVersionCode: maxVersionCode + 1,
    };
  } finally {
    // Clean up: delete the temporary edit
    try {
      await androidpublisher.edits.delete({ packageName, editId });
    } catch {
      // Ignore cleanup errors — edit expires automatically
    }
  }
}
```

**CRITICAL details:**
1. `versionCodes` is `string[]` in the API (int64 format), not `number[]`. Parse with `parseInt(vcStr, 10)`.
2. Query ALL tracks — internal, alpha, beta, production, plus any custom tracks.
3. A track with no releases has `releases: []` — iterate safely with `?? []`.
4. If any release has status `'draft'` it may not have `versionCodes` set — handle gracefully.
5. Per locked decision: if API is unreachable (non-404 network error), BLOCK and stop.

**Display format (Claude's Discretion):** Show single max versionCode line:
```
  versionCode conflict: current 5 ≤ max across tracks 7 (in production)
  Suggested: 8
  Continue with versionCode 8? (Y/n)
```
This is simpler and more actionable than a per-track table.

### Pattern 6: Direct Upload via googleapis (Google Play API)

```typescript
// Source: studiolacosanostra.github.io/2020/01/06/How-to-publish-an-Android-App-Bundle...
// + Google Play Developer API docs
// + @googleapis/androidpublisher npm package
import * as fs from 'fs-extra';
import { google } from 'googleapis';

export async function uploadWithGooglePlayApi(params: {
  aabPath: string;
  packageName: string;
  keyPath: string;
  track: 'internal' | 'alpha' | 'beta' | 'production';
  versionCode: number;
}): Promise<AndroidUploadResult> {
  const uploadStart = Date.now();

  const keyContent = await fs.readJson(params.keyPath) as object;
  const auth = new google.auth.GoogleAuth({
    credentials: keyContent,
    scopes: ['https://www.googleapis.com/auth/androidpublisher'],
  });
  const androidpublisher = google.androidpublisher({ version: 'v3', auth });
  const packageName = params.packageName;

  // Step 1: Insert edit
  const editResponse = await androidpublisher.edits.insert({
    packageName,
    requestBody: {},
  });
  const editId = editResponse.data.id!;

  try {
    // Step 2: Upload AAB
    const aabStream = fs.createReadStream(params.aabPath);
    const bundleResponse = await androidpublisher.edits.bundles.upload({
      packageName,
      editId,
      media: {
        mimeType: 'application/octet-stream',
        body: aabStream,
      },
    });

    const uploadedVersionCode = bundleResponse.data.versionCode;

    // Step 3: Update track
    await androidpublisher.edits.tracks.update({
      packageName,
      editId,
      track: params.track,
      requestBody: {
        track: params.track,
        releases: [{
          status: 'completed',
          versionCodes: [String(uploadedVersionCode)],
        }],
      },
    });

    // Step 4: Commit
    await androidpublisher.edits.commit({ packageName, editId });

    return {
      success: true,
      durationMs: Date.now() - uploadStart,
      durationFormatted: formatElapsed(Date.now() - uploadStart),
    };
  } catch (err: unknown) {
    // Rollback: delete uncommitted edit to avoid leaving dangling edits
    try {
      await androidpublisher.edits.delete({ packageName, editId });
    } catch {
      // Ignore rollback errors
    }
    throw err;  // Re-throw for caller to handle
  }
}
```

**Key notes:**
- The `media.body` must be a `Readable` stream, not a file path string
- `mimeType` must be `'application/octet-stream'` for AAB upload
- `edits.bundles.upload` returns a `Bundle` object with `versionCode` (the one assigned by Play)
- If upload fails mid-way, the edit is NOT committed — delete it to clean up
- **Timeout:** Google recommends a 2-minute timeout for bundle uploads; the default axios timeout may be too short for large AABs

### Pattern 7: fastlane supply Upload (Alternative Method)

```typescript
// Source: fastlane docs (docs.fastlane.tools/actions/supply/) — HIGH confidence
export async function uploadWithFastlaneSupply(params: {
  aabPath: string;
  packageName: string;
  keyPath: string;
  track: 'internal' | 'alpha' | 'beta' | 'production';
}): Promise<AndroidUploadResult> {
  const uploadStart = Date.now();

  // fastlane supply called directly as CLI tool
  const args = [
    'supply',
    '--aab', params.aabPath,
    '--package_name', params.packageName,
    '--json_key', params.keyPath,
    '--track', params.track,
    '--skip_upload_metadata', 'true',
    '--skip_upload_screenshots', 'true',
    '--skip_upload_images', 'true',
    '--skip_upload_changelogs', 'true',
  ];

  try {
    const result = await execa('fastlane', args);
    const stdout = result.stdout as unknown;
    return {
      success: true,
      durationMs: Date.now() - uploadStart,
      durationFormatted: formatElapsed(Date.now() - uploadStart),
      rawOutput: typeof stdout === 'string' ? stdout : '',
    };
  } catch (err) {
    if (err instanceof ExecaError) {
      const stdout = err.stdout as unknown;
      const stderr = err.stderr as unknown;
      const rawOutput =
        (typeof stdout === 'string' ? stdout : '') +
        (typeof stderr === 'string' ? stderr : '');
      const errorMessage = err.shortMessage ?? err.message;
      // Check for applicationNotFound (first-time upload)
      const isFirstUpload = rawOutput.includes('applicationNotFound') ||
                             rawOutput.includes('404');
      return {
        success: false,
        error: errorMessage,
        rawOutput,
        isFirstUpload,
        errorType: classifyAndroidError(errorMessage + ' ' + rawOutput),
        durationMs: Date.now() - uploadStart,
        logPath: await saveFailureLog('android-upload-supply', rawOutput.split('\n')),
      };
    }
    throw err;
  }
}
```

**fastlane supply error detection:** Unlike xcrun altool, fastlane supply reliably uses exit codes. Non-zero exit = failure. Parse the text output for `applicationNotFound` to detect first-time upload.

**fastlane supply installation check:** Same `checkFastlaneInstalled()` pattern from `ios-upload.ts` (check `which fastlane`).

### Pattern 8: PackageName in ProjectConfig

The Android package name (e.g., `com.example.app`) is needed for both upload methods. It is NOT in the current `ProjectConfig` type. It must be added:

```typescript
// Source: types/config.ts — needs addition
export interface ProjectConfig {
  // ... existing fields ...
  googlePlayKeyPath?: string;          // already exists
  /** Android package name (e.g., com.example.app) — required for Google Play upload */
  androidPackageName?: string;         // NEW — prompt on first android command run
}
```

Prompt for it on first `android` command run (same pattern as `appleId`/`bundleId` in ios.ts).

### Pattern 9: Error Classification for Android

```typescript
// Source: mirrors classifyError() from ios-upload.ts
function classifyAndroidError(errorText: string): 'keystore' | 'network' | 'auth' | 'version' | 'generic' {
  const lower = errorText.toLowerCase();
  if (/keystore|signing|certificate/.test(lower)) {
    return 'keystore';
  }
  if (/network|connection|timeout/.test(lower)) {
    return 'network';
  }
  if (/auth|credential|service.account|permission|403|401/.test(lower)) {
    return 'auth';
  }
  if (/versioncode|version.code|duplicate/.test(lower)) {
    return 'version';
  }
  return 'generic';
}
```

**Actionable suggestions per error type:**
- `keystore` → "Check your Android keystore configuration in android/key.properties"
- `network` → "Check your internet connection and try again"
- `auth` → "Check your Service Account JSON key file and Play Console permissions"
- `version` → "Check versionCode — Google Play requires unique codes across all tracks"
- `generic` → "See the log file above for details"

### Pattern 10: android.ts Command Handler Flow

The command handler mirrors `ios.ts` exactly with these Android-specific changes:

**11-step flow:**
1. Get project context (getStartupContext)
2. Prompt for missing Android config: `androidPackageName` (if not in config)
3. Resolve and validate Service Account JSON key (BEFORE build — per locked decision)
4. **versionCode validation** (NEW — before build, no iOS equivalent)
5. Pre-build confirmation screen (version + platform + target track)
6. Build AAB (`runAndroidBuild`)
7. Build success summary (AAB path, size, time; warnings section)
8. Upload confirmation gate ("proceed to upload?")
9. Select upload method (fastlane supply or Google Play API direct)
10. Fastlane installation check if fastlane selected (no fallback)
11. Upload with retry/cancel loop → success summary → terminal bell

**Track handling:**
```typescript
// --track flag overrides context default
cmd.option('--track <track>', 'Upload track: internal|alpha|beta|production', 'internal');
cmd.option('--dry-run', 'Print commands without executing');

// Default: internal
// Context-driven overrides come from Phase 5 (not needed for Phase 4)
```

### Anti-Patterns to Avoid

- **Building before versionCode check:** AAB builds take 2-5 minutes. A versionCode conflict will cause the upload to fail with a confusing error. Always validate versionCode first.
- **Using `number` for versionCode in API calls:** The Google Play API's `versionCodes` field is `string[]` (int64 format). Passing a JavaScript number works for small values but risks precision loss for large versionCodes. Always convert: `String(versionCode)`.
- **Not deleting uncommitted edits on failure:** If the upload fails after `edits.insert` but before `edits.commit`, the edit sits open. Google Play allows up to 100 concurrent uncommitted edits. Clean up with `edits.delete` in a catch/finally block.
- **Hardcoding the AAB path:** Flutter uses `build/app/outputs/bundle/release/app.aab` for default builds without flavors. Builds with `--flavor` use different paths. For Phase 4 (no flavor support), the path is fixed, but add a safety check with `findBuiltAab()`.
- **Not skipping metadata upload in fastlane supply:** By default, fastlane supply tries to upload metadata, screenshots, and changelogs from a local `fastlane/` directory. These don't exist in this project. Always pass `--skip_upload_metadata true --skip_upload_screenshots true --skip_upload_images true --skip_upload_changelogs true`.
- **Formatting versionCode as integer in log displays:** Show the versionCode as a plain number in UI (e.g., `versionCode: 8`), not as the string used in API payloads.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Google Play API auth + requests | Custom JWT + raw HTTP | `googleapis` Node.js client | Handles OAuth2 token refresh, retries, TypeScript types, all API versions |
| versionCode uniqueness check | Parse Play Console HTML | `androidpublisher.edits.tracks.list` | Official API, reliable, handles all track types including custom tracks |
| AAB streaming upload | Custom chunked HTTP upload | `androidpublisher.edits.bundles.upload` with `fs.createReadStream` | Handles resumable uploads, progress, retries internally |
| Base64 decode + write | Custom file write | `Buffer.from(b64, 'base64').toString()` + `fs.writeFile` with `mode: 0o600` | Standard Node.js, same as iOS pattern |
| Subprocess streaming | Custom EventEmitter on child_process | execa async iteration | Already installed; clean API |
| Terminal spinner | Custom cursor tricks | ora (already installed) | Handles TTY detection, CI mode |
| fastlane installation check | Custom PATH search | `execa('which', ['fastlane'])` | Same pattern as `checkFastlaneInstalled()` in ios-upload.ts |

**Key insight:** The Google Play Developer API edit workflow (insert → upload → update track → commit) is the authoritative pattern. It's not just about uploading bytes; the transactional edit model means partial failures don't corrupt the live app. Don't bypass it with raw HTTP.

---

## Common Pitfalls

### Pitfall 1: versionCode Global Uniqueness Enforcement
**What goes wrong:** Upload fails with `APK Versions must use version codes greater than or equal to...` or similar. The error from Google Play can be confusing — it sometimes references the wrong track.
**Why it happens:** Google Play enforces versionCode uniqueness across ALL tracks, not just the target track. A versionCode used in internal testing cannot be reused for alpha.
**How to avoid:** Validate versionCode against ALL tracks before build via `edits.tracks.list`. Per locked decision: if current ≤ max, block with warning and suggested fix.
**Warning signs:** Upload succeeds but build doesn't appear in any track; or explicit error about version codes.

### Pitfall 2: First-Time Upload (applicationNotFound)
**What goes wrong:** `androidpublisher.edits.insert` (or fastlane supply) returns 404 with `applicationNotFound: No application was found for the given package name`.
**Why it happens:** The Google Play Developer API cannot create a new app listing — only update existing ones. The first AAB must be uploaded manually via Play Console web interface.
**How to avoid:** Detect `applicationNotFound` error during credential validation (or during actual upload if missed). Per locked decision: show detailed step-by-step manual upload guidance.
**First-time guidance to show:**
```
This app hasn't been published to Google Play yet.
The first upload must be done manually through the Play Console:

1. Go to https://play.google.com/console
2. Click "Create app" and fill in the app details
3. Navigate to: Release → Testing → Internal testing
4. Click "Create new release"
5. Upload your AAB file manually (build it first with: flutter build appbundle --release)
   The AAB is at: build/app/outputs/bundle/release/app.aab
6. Complete the release and submit
7. After your first upload is approved, re-run this command to upload future versions

Note: Your Service Account must be granted access in Play Console:
   Users and permissions → Invite new users → [service-account-email]
   Permissions: Release to production, releases to testing
```

### Pitfall 3: Service Account Missing Play Console Access
**What goes wrong:** Authentication succeeds (credentials are valid) but API calls return 403 Forbidden with `The caller does not have permission`.
**Why it happens:** Creating a Service Account in Google Cloud Console and downloading the JSON key is only half the setup. The service account must also be invited as a user in Play Console with appropriate permissions.
**How to avoid:** Include the Play Console invitation step in the setup instructions shown when credentials are not found. Detect 403 separately from 401 in error classification.
**Warning signs:** Credential validation passes (edit insert succeeds) but track listing or upload fails with 403.

### Pitfall 4: Flutter appbundle Stage Detection Fragility
**What goes wrong:** Spinner shows wrong stage or skips stages on some Flutter versions.
**Why it happens:** Flutter's Gradle output format is not a stable API. Stage markers differ across Flutter versions and Gradle versions.
**How to avoid:** Conservative detection — only advance stage if a known pattern matches. Stay in current stage if uncertain. The key signal is `"Built build/app/outputs/bundle/release/app.aab"` for build completion (HIGH confidence — this is Flutter's final output line).
**Warning signs:** Spinner shows "compiling" throughout, or jumps directly to "packaging" without "bundling".

### Pitfall 5: versionCodes as Strings in API
**What goes wrong:** TypeScript type error or incorrect comparison when treating `versionCodes` as numbers.
**Why it happens:** The Google Play API spec defines `versionCodes` as `string` in int64 format (to avoid JavaScript number precision issues for very large values).
**How to avoid:** Always `parseInt(vcStr, 10)` when reading from the API. Always `String(versionCode)` when writing to the API.
**Warning signs:** TypeScript compilation errors on `.versionCodes[0] > currentVersionCode` comparisons.

### Pitfall 6: Uncommitted Edit Accumulation
**What goes wrong:** Multiple runs with failures before commit leave open edits in Google Play. After ~100 open edits, the API starts rejecting new edit insertions.
**Why it happens:** `edits.insert` succeeds but the edit is never committed or deleted on error.
**How to avoid:** Use try/finally in `uploadWithGooglePlayApi` to call `edits.delete` on any failure path before re-throwing the error. Also delete the temporary edit used for versionCode validation.
**Warning signs:** `editCountExceeded` error from the API.

### Pitfall 7: Large AAB Upload Timeout
**What goes wrong:** AAB upload times out for large apps (>50MB) with `ETIMEDOUT` or similar.
**Why it happens:** The default HTTP timeout in the googleapis client may be too short for large file uploads over slow connections.
**How to avoid:** Per Google's docs, use a 2-minute timeout for bundle uploads. The `googleapis` client accepts `timeout` in request options. Alternatively, use the `--timeout 300` fastlane supply option.
**Warning signs:** Upload fails with network/timeout error for large apps but not small ones.

### Pitfall 8: Dry-Run Missing versionCode Check
**What goes wrong:** `--dry-run` flag runs the actual Google Play API call to check versionCodes because that code path is shared.
**Why it happens:** Dry-run check forgotten in validation code path.
**How to avoid:** In `android.ts`, check `options.dryRun` before calling `checkVersionCodeAcrossTracks`. Print `[DRY-RUN] Querying Google Play tracks for versionCode validation` and use a mock result.
**Warning signs:** `--dry-run` takes 5+ seconds before printing (actual API call ran).

---

## Code Examples

Verified patterns from official sources:

### googleapis: Android Publisher Setup and Edit Workflow
```typescript
// Source: studiolacosanostra.github.io/2020/01/06/... + googleapis.dev/nodejs/googleapis
import { google } from 'googleapis';

const keyContent = await fs.readJson(keyPath) as object;
const auth = new google.auth.GoogleAuth({
  credentials: keyContent,
  scopes: ['https://www.googleapis.com/auth/androidpublisher'],
});
const androidpublisher = google.androidpublisher({ version: 'v3', auth });

// Insert edit
const { data: edit } = await androidpublisher.edits.insert({
  packageName: 'com.example.app',
  requestBody: {},
});
const editId = edit.id!;

// Upload AAB
const { data: bundle } = await androidpublisher.edits.bundles.upload({
  packageName: 'com.example.app',
  editId,
  media: {
    mimeType: 'application/octet-stream',
    body: fs.createReadStream('/path/to/app.aab'),
  },
});

// Update track
await androidpublisher.edits.tracks.update({
  packageName: 'com.example.app',
  editId,
  track: 'internal',
  requestBody: {
    track: 'internal',
    releases: [{
      status: 'completed',
      versionCodes: [String(bundle.versionCode)],
    }],
  },
});

// Commit
await androidpublisher.edits.commit({ packageName: 'com.example.app', editId });
```

### Google Play API: List All Tracks for versionCode Check
```typescript
// Source: Google Play Developer API docs (developers.google.com/android-publisher/api-ref/rest/v3/edits.tracks/list)
const { data } = await androidpublisher.edits.tracks.list({
  packageName: 'com.example.app',
  editId,
});

let maxVersionCode = 0;
for (const track of data.tracks ?? []) {
  for (const release of track.releases ?? []) {
    for (const vcStr of release.versionCodes ?? []) {
      const vc = parseInt(vcStr, 10);
      if (!isNaN(vc) && vc > maxVersionCode) {
        maxVersionCode = vc;
      }
    }
  }
}
```

### fastlane supply: Upload AAB
```bash
# Source: fastlane docs (docs.fastlane.tools/actions/supply/) — HIGH confidence
fastlane supply \
  --aab path/to/app.aab \
  --package_name com.example.app \
  --json_key path/to/service-account.json \
  --track internal \
  --skip_upload_metadata true \
  --skip_upload_screenshots true \
  --skip_upload_images true \
  --skip_upload_changelogs true
```

### Service Account JSON: Base64 Decode
```typescript
// Source: mirrors ios api-key.ts pattern; Node.js standard
const b64 = process.env['GOOGLE_PLAY_SERVICE_ACCOUNT_KEY']!;
const decoded = Buffer.from(b64, 'base64').toString('utf8');
const keyPath = path.join(projectPath, '.flutter-deploy', 'play-service-account.json');
await fs.writeFile(keyPath, decoded, { mode: 0o600 });
```

### execa: Run flutter build appbundle with Streaming
```typescript
// Source: mirrors ios-build.ts pattern exactly
import { execa, ExecaError } from 'execa';

const subprocess = execa('flutter', ['build', 'appbundle', '--release'], {
  cwd: projectPath,
});

const allOutput: string[] = [];
const warnings: string[] = [];

try {
  for await (const line of subprocess) {
    allOutput.push(line);
    if (/warning:|deprecat/i.test(line)) {
      warnings.push(line);
    }
    // Stage detection heuristics
    if (currentStage === 'compiling') {
      if (/bundleRelease|bundling/i.test(line)) {
        completeStage(spinner, 'compiling', stageStart);
        stageStart = Date.now();
        currentStage = 'bundling';
        spinner.start('bundling...');
      }
    } else if (currentStage === 'bundling') {
      if (/Built build\/app\/outputs\/bundle\/release\/app\.aab/i.test(line)) {
        completeStage(spinner, 'bundling', stageStart);
        stageStart = Date.now();
        currentStage = 'packaging';
        spinner.start('packaging...');
      }
    }
  }
} catch (err) {
  if (err instanceof ExecaError) {
    const stdout = err.stdout as unknown;
    const stderr = err.stderr as unknown;
    // ... handle failure same as ios-build.ts
  }
}
```

### i18n: android namespace pattern
```typescript
// Source: src/i18n/en/index.ts — follows existing pattern for ios namespace
// Add android namespace to BaseTranslation in en/index.ts:
android: {
  confirmBuildTitle: 'Android Build',
  confirmVersion: 'Version: {version:string}',
  confirmPlatform: 'Platform: Android (Google Play)',
  confirmTrack: 'Track: {track:string}',
  confirmProceed: 'Start build?',
  buildStarting: 'Building Android app...',
  stageCompiling: 'compiling',
  stageBundling: 'bundling',
  stagePackaging: 'packaging',
  buildSuccess: 'Build complete',
  aabPath: 'AAB: {path:string}',
  aabSize: 'Size: {size:string}',
  buildTime: 'Time: {time:string}',
  warningsTitle: 'Warnings:',
  uploadMethodTitle: 'Select upload method:',
  uploadMethodSupply: 'fastlane supply',
  uploadMethodApi: 'Google Play API (direct)',
  confirmUpload: 'Proceed to upload? (sends to Google Play)',
  uploadSuccess: 'Upload complete',
  uploadVersion: 'Version: {version:string}',
  uploadVersionCode: 'versionCode: {code:number}',
  uploadPlatform: 'Platform: Android',
  uploadTrack: 'Track: {track:string}',
  uploadBuildTime: 'Build time: {time:string}',
  uploadUploadTime: 'Upload time: {time:string}',
  uploadAabSize: 'AAB size: {size:string}',
  // ... error messages, credential prompts, etc.
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `--check_superseded_tracks` flag in fastlane supply | Google Play handles this automatically | Deprecated (fastlane docs) | Don't pass this flag — it's a no-op that generates warnings |
| `--deactivate_on_promote` flag in fastlane supply | Google Play handles this automatically | Deprecated (fastlane docs) | Don't pass this flag |
| `p12` key file for authentication | Service Account JSON key | Several years ago | Use JSON, not p12. JSON is the current standard. |
| `apks.upload` for APK | `bundles.upload` for AAB | Google required AAB for new apps Aug 2021 | Always use AAB (bundles.upload), not APK |
| fastlane supply as the only upload option | Direct googleapis client available | Node.js googleapis has been stable for years | Both options valid; direct API avoids Ruby dependency |

**Deprecated/outdated:**
- `supply --check_superseded_tracks`: Deprecated, no-op. Don't include.
- `supply --deactivate_on_promote`: Deprecated, no-op. Don't include.
- P12 key files: Google deprecated P12; JSON Service Account keys are standard.
- APK upload via `edits.apks.upload`: Still works but Google Play requires AAB for new apps. Use `edits.bundles.upload`.

---

## New ProjectConfig Fields Needed

The current `ProjectConfig` is missing one Android-specific field needed for Phase 4:

```typescript
/** Android package name (e.g., com.example.app) — required for Google Play upload */
androidPackageName?: string;
```

Fields already present that Phase 4 will use:
- `googlePlayKeyPath?: string` — Service Account JSON path (already in config.ts loadProjectConfig with env var override)
- `lastPublishedAndroidBuildNumber?: number` — already exists for build number tracking

**config.ts already handles** `GOOGLE_PLAY_KEY_PATH` env var as override for `googlePlayKeyPath`. The new `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` env var (for base64 content or path auto-detection) is handled in `play-key.ts` directly, not via config loading.

---

## Open Questions

1. **`flutter build appbundle` stage detection line patterns**
   - What we know: `"Built build/app/outputs/bundle/release/app.aab"` is the final completion line (HIGH confidence from Flutter docs). `"Running Gradle task 'bundleRelease'"` marks the bundling stage start (MEDIUM confidence).
   - What's unclear: Exact intermediate markers between compiling and bundling may vary across Flutter/Gradle versions.
   - Recommendation: Implement conservative detection (stay in current stage if uncertain). Log all output. Test empirically against a real Flutter Android project.

2. **googleapis upload timeout for large AABs**
   - What we know: Google recommends 2-minute timeout for bundle uploads; default axios timeout is shorter.
   - What's unclear: Whether the `googleapis` Node.js client respects the timeout recommendation automatically or needs explicit configuration.
   - Recommendation: Set explicit `timeout: 120000` (2 minutes) on the `edits.bundles.upload` call. For very large apps, make this configurable.

3. **fastlane supply percentage progress output**
   - What we know: fastlane supply emits human-readable text; upload phases are mentioned but no structured percentage output was found.
   - What's unclear: Whether `--verbose` mode or any flag exposes parseable percentage output.
   - Recommendation: Implement spinner phases (validating → uploading → processing) without percentage for fastlane supply baseline. Percentage is only feasible with the direct googleapis approach (upload stream events).

4. **Google Play API `edits.insert` vs validation endpoint**
   - What we know: There's no dedicated "validate credentials" endpoint in the Android Publisher API (unlike altool's `--list-providers`).
   - What's unclear: Whether the edit insert + delete approach is the right pre-build validation strategy or if there's a lighter endpoint.
   - Recommendation: Use `edits.insert` + immediately `edits.delete` for validation. It's cheap, tests real connectivity, and detects both auth issues and applicationNotFound in one call.

5. **versionCode display: per-track table vs single max line**
   - What we know: Both approaches work; the conflict warning should suggest max+1.
   - Claude's discretion: Single max line is simpler; per-track table provides more context.
   - Recommendation: Show single max line with the track name: `"versionCode conflict: current 5 ≤ max 7 (in production)"`. This is actionable without being overwhelming.

---

## Sources

### Primary (HIGH confidence)
- Context7 `/sindresorhus/ora` — spinner API: `.text`, `.stopAndPersist()`, `.succeed()`, `.fail()`
- Context7 `/sindresorhus/execa` — async iteration, ExecaError properties (exitCode, stdout, stderr)
- Context7 `/fastlane/docs` — `fastlane supply` action parameters: `--aab`, `--track`, `--json_key`, `--json_key_data`, `--package_name`, `--skip_upload_*`
- `https://developers.google.com/android-publisher/api-ref/rest/v3/edits.bundles/upload` — bundles.upload endpoint, mimeType, edit workflow
- `https://developers.google.com/android-publisher/api-ref/rest/v3/edits.tracks#Track` — Track schema: `track` (string), `releases[]`, `versionCodes[]` (string/int64), Status enum
- `https://docs.flutter.dev/deployment/android` — `flutter build appbundle --release`, AAB output path `build/app/outputs/bundle/release/app.aab`, versionCode from pubspec.yaml
- `https://googleapis.dev/nodejs/googleapis/latest/index` — GoogleAuth with `credentials` param, service account scopes
- `https://docs.fastlane.tools/actions/supply/` — complete supply CLI parameter reference

### Secondary (MEDIUM confidence)
- `https://studiolacosanostra.github.io/2020/01/06/How-to-publish-an-Android-App-Bundle-to-Google-Play-Console/` — complete Node.js androidpublisher edit workflow (insert → upload → track update → commit)
- `https://github.com/fastlane/fastlane/issues/14686` — `applicationNotFound` error text and root cause (app not yet on Play Console)
- `https://developers.google.com/android-publisher/getting_started` — Service Account setup steps for Google Play API
- `https://developers.google.com/android-publisher/api-ref/rest/v3/edits.tracks/list` — response structure for tracks.list
- npm version check: `googleapis@171.4.0`, `@googleapis/androidpublisher@35.3.0`

### Tertiary (LOW confidence — needs empirical verification)
- Flutter `flutter build appbundle` stage detection line patterns — inferred from general Flutter/Gradle output descriptions, not documented as stable API
- fastlane supply percentage progress output availability
- googleapis Node.js client default upload timeout behavior

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries verified; only new dep is `googleapis` (npm verified)
- Architecture: HIGH — mirrors existing ios-build.ts / ios-upload.ts / api-key.ts pattern exactly
- Google Play API workflow: HIGH — official docs, multiple verified sources
- fastlane supply: HIGH — fastlane docs verified parameters
- versionCodes type (string[] not number[]): HIGH — confirmed from Track schema docs
- applicationNotFound first-time upload: HIGH — confirmed from multiple fastlane issues
- Flutter build stage detection: LOW-MEDIUM — no stable API, empirical verification required
- Service Account setup complexity: MEDIUM — multi-step Play Console setup requires user action

**Research date:** 2026-02-24
**Valid until:** 2026-03-24 (30 days; faster-moving items: fastlane supply if major release; googleapis if v4 API launches)

**Critical prerequisite:** Before finalizing stage detection, run `flutter build appbundle --release` against a real Flutter project and capture the exact output lines. The key markers to verify: (1) what line announces the Gradle bundleRelease task start, and (2) what the exact `Built ...` completion line looks like.
