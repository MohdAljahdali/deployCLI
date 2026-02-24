import { google } from 'googleapis';
import { execa, ExecaError } from 'execa';
import { createReadStream } from 'fs';
import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PlayTrack = 'internal' | 'alpha' | 'beta' | 'production';

export interface GooglePlayApiUploadParams {
  aabPath: string;
  packageName: string;
  keyPath: string;
  track: PlayTrack;
  versionCode: number;
}

export interface FastlaneSupplyUploadParams {
  aabPath: string;
  packageName: string;
  keyPath: string;
  track: PlayTrack;
}

export interface AndroidUploadResult {
  success: true;
  durationMs: number;
  durationFormatted: string;
  rawOutput?: string;
}

export interface AndroidUploadFailure {
  success: false;
  error: string;
  rawOutput: string;
  logPath: string;
  durationMs: number;
  errorType: 'keystore' | 'network' | 'auth' | 'version' | 'generic';
  isFirstUpload?: boolean;
}

export type AndroidUploadOutcome = AndroidUploadResult | AndroidUploadFailure;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Format elapsed milliseconds as "M:SS" or "Xs" for < 60s.
 * Duplicated from ios-upload.ts to avoid circular dependencies.
 */
function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Classify an Android error string into a specific error type for actionable suggestions.
 * - keystore -> "Check your Android keystore configuration in android/key.properties"
 * - network -> "Check your internet connection and try again"
 * - auth -> "Check your Service Account JSON key file and Play Console permissions"
 * - version -> "Check versionCode — Google Play requires unique codes across all tracks"
 * - generic -> "See the log file above for details"
 */
function classifyAndroidError(
  errorText: string,
): 'keystore' | 'network' | 'auth' | 'version' | 'generic' {
  const lower = errorText.toLowerCase();
  if (/keystore|signing|certificate/.test(lower)) return 'keystore';
  if (/network|connection|timeout/.test(lower)) return 'network';
  if (/auth|credential|service.account|permission|403|401/.test(lower)) return 'auth';
  if (/versioncode|version.code|duplicate/.test(lower)) return 'version';
  return 'generic';
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Save failure output to a timestamped log file in ~/.flutter-deploy/logs/.
 * Returns the log file path.
 * Exported so the command handler can reuse it if needed.
 */
export async function saveFailureLog(prefix: string, lines: string[]): Promise<string> {
  const logDir = path.join(os.homedir(), '.flutter-deploy', 'logs');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const logPath = path.join(logDir, `${prefix}-${timestamp}.log`);
  await fs.outputFile(logPath, lines.join('\n'));
  return logPath;
}

/**
 * Upload an AAB to Google Play using the googleapis direct API (edit workflow).
 *
 * Follows the transactional edit model:
 *   edits.insert -> edits.bundles.upload -> edits.tracks.update -> edits.commit
 *
 * On failure, the uncommitted edit is deleted to avoid dangling edits.
 * Detects first-time upload (applicationNotFound) and classifies error types.
 * Supports all four tracks: internal, alpha, beta, production.
 */
export async function uploadWithGooglePlayApi(
  params: GooglePlayApiUploadParams,
): Promise<AndroidUploadOutcome> {
  const uploadStart = Date.now();

  const keyContent = (await fs.readJson(params.keyPath)) as object;
  const auth = new google.auth.GoogleAuth({
    credentials: keyContent,
    scopes: ['https://www.googleapis.com/auth/androidpublisher'],
  });
  const androidpublisher = google.androidpublisher({ version: 'v3', auth });
  const packageName = params.packageName;

  // Step 1: Insert edit
  let editId: string;
  try {
    const editResponse = await androidpublisher.edits.insert({
      packageName,
      requestBody: {},
    });
    editId = editResponse.data.id!;
  } catch (err: unknown) {
    const durationMs = Date.now() - uploadStart;
    const apiError = err as { code?: number; message?: string; errors?: Array<{ reason?: string }> };
    const isFirstUpload =
      apiError.code === 404 || apiError.errors?.[0]?.reason === 'applicationNotFound';
    const rawOutput = apiError.message ?? 'Unknown error during edit creation';
    const errorType = classifyAndroidError(rawOutput);
    const logPath = await saveFailureLog('android-upload-api', rawOutput.split('\n'));
    return {
      success: false,
      error: rawOutput,
      rawOutput,
      logPath,
      durationMs,
      errorType,
      ...(isFirstUpload ? { isFirstUpload: true } : {}),
    };
  }

  try {
    // Step 2: Upload AAB
    const bundleResponse = await androidpublisher.edits.bundles.upload({
      packageName,
      editId,
      media: {
        mimeType: 'application/octet-stream',
        body: createReadStream(params.aabPath),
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
        releases: [
          {
            status: 'completed',
            versionCodes: [String(uploadedVersionCode)],
          },
        ],
      },
    });

    // Step 4: Commit
    await androidpublisher.edits.commit({ packageName, editId });

    const durationMs = Date.now() - uploadStart;
    return {
      success: true,
      durationMs,
      durationFormatted: formatElapsed(durationMs),
    };
  } catch (err: unknown) {
    // Rollback: delete uncommitted edit to avoid dangling edits
    try {
      await androidpublisher.edits.delete({ packageName, editId });
    } catch {
      // Ignore cleanup errors — edit expires automatically
    }

    const durationMs = Date.now() - uploadStart;
    const apiError = err as { code?: number; message?: string; errors?: Array<{ reason?: string }> };
    const isFirstUpload =
      apiError.code === 404 || apiError.errors?.[0]?.reason === 'applicationNotFound';
    const rawOutput = apiError.message ?? 'Unknown error during upload';
    const errorType = classifyAndroidError(rawOutput);
    const logPath = await saveFailureLog('android-upload-api', rawOutput.split('\n'));
    return {
      success: false,
      error: rawOutput,
      rawOutput,
      logPath,
      durationMs,
      errorType,
      ...(isFirstUpload ? { isFirstUpload: true } : {}),
    };
  }
}

/**
 * Upload an AAB to Google Play using fastlane supply.
 *
 * Invokes fastlane supply as a subprocess with all required flags.
 * Includes all --skip_upload_* flags to avoid metadata upload failures
 * when no fastlane/ directory exists in the project.
 *
 * Supports all four tracks: internal, alpha, beta, production.
 * Detects first-time upload (applicationNotFound) from error output.
 */
export async function uploadWithFastlaneSupply(
  params: FastlaneSupplyUploadParams,
): Promise<AndroidUploadOutcome> {
  const uploadStart = Date.now();

  const args = [
    'supply',
    '--aab',
    params.aabPath,
    '--package_name',
    params.packageName,
    '--json_key',
    params.keyPath,
    '--track',
    params.track,
    '--skip_upload_metadata',
    'true',
    '--skip_upload_screenshots',
    'true',
    '--skip_upload_images',
    'true',
    '--skip_upload_changelogs',
    'true',
  ];

  try {
    const result = await execa('fastlane', args);
    const stdout = result.stdout as unknown;
    const durationMs = Date.now() - uploadStart;
    return {
      success: true,
      durationMs,
      durationFormatted: formatElapsed(durationMs),
      rawOutput: typeof stdout === 'string' ? stdout : '',
    };
  } catch (err) {
    if (err instanceof ExecaError) {
      const stdout = err.stdout as unknown;
      const stderr = err.stderr as unknown;
      const rawOutput =
        (typeof stdout === 'string' ? stdout : '') +
        (typeof stderr === 'string' ? stderr : '');
      const durationMs = Date.now() - uploadStart;
      const errorMessage = err.shortMessage ?? err.message;
      const isFirstUpload =
        rawOutput.includes('applicationNotFound') || rawOutput.includes('404');
      const errorType = classifyAndroidError(errorMessage + ' ' + rawOutput);
      const logPath = await saveFailureLog('android-upload-supply', rawOutput.split('\n'));
      return {
        success: false,
        error: errorMessage,
        rawOutput,
        logPath,
        durationMs,
        errorType,
        ...(isFirstUpload ? { isFirstUpload: true } : {}),
      };
    }
    throw err;
  }
}

/**
 * Check whether Fastlane is installed and available in PATH.
 * Duplicated from ios-upload.ts so android-upload.ts is independently usable.
 */
export async function checkFastlaneInstalled(): Promise<boolean> {
  try {
    const result = await execa('which', ['fastlane']);
    return result.exitCode === 0;
  } catch {
    return false;
  }
}
