import { execa, ExecaError } from 'execa';
import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AltoolUploadParams {
  ipaPath: string;
  keyId: string;
  issuerId: string;
  appleId: string;        // numeric app ID from App Store Connect
  bundleId: string;
  bundleVersion: string;  // build number (CFBundleVersion)
  bundleShortVersion: string; // semantic version (CFBundleShortVersionString)
}

export interface AppPasswordUploadParams {
  ipaPath: string;
  email: string;
  password: string;
  appleId: string;        // numeric app ID
  bundleId: string;
  bundleVersion: string;
  bundleShortVersion: string;
}

export interface FastlaneUploadParams {
  ipaPath: string;
  keyId: string;
  issuerId: string;
  keyPath: string;
}

export interface UploadResult {
  success: true;
  durationMs: number;
  durationFormatted: string;
  rawOutput: string;
}

export interface UploadFailure {
  success: false;
  error: string;
  rawOutput: string;
  logPath: string;
  durationMs: number;
  errorType: 'signing' | 'network' | 'auth' | 'generic';
}

export type IosUploadResult = UploadResult | UploadFailure;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Format elapsed milliseconds as "M:SS" or "Xs" for < 60s.
 * Duplicated from ios-build.ts to avoid circular dependencies.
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
 * Classify an error string into a specific error type for actionable suggestions.
 */
function classifyError(errorText: string): 'signing' | 'network' | 'auth' | 'generic' {
  const lower = errorText.toLowerCase();
  if (/provisioning|signing|certificate/.test(lower)) {
    return 'signing';
  }
  if (/network|connection|timeout|timed out/.test(lower)) {
    return 'network';
  }
  if (/auth|key|credential|issuer/.test(lower)) {
    return 'auth';
  }
  return 'generic';
}

/**
 * Parse xcrun altool JSON output. Returns null if parsing fails entirely.
 * Handles the case where altool emits non-JSON lines before the JSON block.
 */
function parseAltoolJson(rawOutput: string): Record<string, unknown> | null {
  // Try direct parse first
  try {
    const parsed = JSON.parse(rawOutput) as unknown;
    if (parsed !== null && typeof parsed === 'object') {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fallback: extract the largest JSON object from output
    const jsonMatch = rawOutput.match(/\{[\s\S]+\}/);
    if (jsonMatch != null) {
      try {
        const parsed = JSON.parse(jsonMatch[0]) as unknown;
        if (parsed !== null && typeof parsed === 'object') {
          return parsed as Record<string, unknown>;
        }
      } catch {
        // Still failed — return null
      }
    }
  }
  return null;
}

/**
 * Detect a silent failure in altool JSON output.
 * Returns the error message if there is a failure, or null if success.
 */
function detectAltoolFailure(
  parsed: Record<string, unknown> | null,
): string | null {
  if (parsed == null) return null;

  const toolErrors = parsed['tool-errors'];
  if (Array.isArray(toolErrors) && toolErrors.length > 0) {
    // tool-errors is an array of error objects — extract message from first entry
    const firstError = toolErrors[0] as unknown;
    if (firstError !== null && typeof firstError === 'object') {
      const err = firstError as Record<string, unknown>;
      if (typeof err['message'] === 'string') {
        return err['message'];
      }
      if (typeof err['userInfo'] === 'object' && err['userInfo'] !== null) {
        const userInfo = err['userInfo'] as Record<string, unknown>;
        if (typeof userInfo['NSLocalizedDescription'] === 'string') {
          return userInfo['NSLocalizedDescription'];
        }
      }
    }
    // Fallback: stringify the first error entry
    return JSON.stringify(firstError);
  }

  // Check for os-error field
  if (typeof parsed['os-error'] === 'string') {
    return parsed['os-error'];
  }

  return null;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Save failure output to a timestamped log file in ~/.flutter-deploy/logs/.
 * Returns the log file path.
 */
export async function saveFailureLog(prefix: string, lines: string[]): Promise<string> {
  const logDir = path.join(os.homedir(), '.flutter-deploy', 'logs');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const logPath = path.join(logDir, `${prefix}-${timestamp}.log`);
  await fs.outputFile(logPath, lines.join('\n'));
  return logPath;
}

/**
 * Upload an IPA to TestFlight using xcrun altool with API key authentication.
 *
 * Parses --output-format json to detect silent failures (exit 0 + tool-errors).
 */
export async function uploadWithAltool(
  params: AltoolUploadParams,
): Promise<IosUploadResult> {
  const uploadStart = Date.now();

  const args = [
    'altool',
    '--upload-package', params.ipaPath,
    '--type', 'ios',
    '--apiKey', params.keyId,
    '--apiIssuer', params.issuerId,
    '--apple-id', params.appleId,
    '--bundle-id', params.bundleId,
    '--bundle-version', params.bundleVersion,
    '--bundle-short-version-string', params.bundleShortVersion,
    '--output-format', 'json',
  ];

  let rawOutput = '';
  let exitCode: number | undefined;

  try {
    const result = await execa('xcrun', args);
    rawOutput = typeof result.stdout === 'string' ? result.stdout : '';
    exitCode = result.exitCode;
  } catch (err) {
    if (err instanceof ExecaError) {
      const stdout = err.stdout as unknown;
      const stderr = err.stderr as unknown;
      rawOutput =
        (typeof stdout === 'string' ? stdout : '') +
        (typeof stderr === 'string' ? stderr : '');
      exitCode = err.exitCode;
    } else {
      throw err;
    }
  }

  // Parse JSON output and check for silent failures
  const parsed = parseAltoolJson(rawOutput);
  const jsonError = detectAltoolFailure(parsed);
  const durationMs = Date.now() - uploadStart;

  if (exitCode !== 0 || jsonError != null) {
    const errorMessage = jsonError ?? `Upload failed with exit code ${exitCode ?? 'unknown'}`;
    const errorType = classifyError(errorMessage + ' ' + rawOutput);
    const logPath = await saveFailureLog('ios-upload-altool', rawOutput.split('\n'));
    return {
      success: false,
      error: errorMessage,
      rawOutput,
      logPath,
      durationMs,
      errorType,
    };
  }

  return {
    success: true,
    durationMs,
    durationFormatted: formatElapsed(durationMs),
    rawOutput,
  };
}

/**
 * Upload an IPA to TestFlight using xcrun altool with Apple ID + App-Specific Password.
 *
 * Same JSON parsing and error detection as uploadWithAltool.
 */
export async function uploadWithAltoolAppPassword(
  params: AppPasswordUploadParams,
): Promise<IosUploadResult> {
  const uploadStart = Date.now();

  const args = [
    'altool',
    '--upload-package', params.ipaPath,
    '--type', 'ios',
    '-u', params.email,
    '-p', params.password,
    '--apple-id', params.appleId,
    '--bundle-id', params.bundleId,
    '--bundle-version', params.bundleVersion,
    '--bundle-short-version-string', params.bundleShortVersion,
    '--output-format', 'json',
  ];

  let rawOutput = '';
  let exitCode: number | undefined;

  try {
    const result = await execa('xcrun', args);
    rawOutput = typeof result.stdout === 'string' ? result.stdout : '';
    exitCode = result.exitCode;
  } catch (err) {
    if (err instanceof ExecaError) {
      const stdout = err.stdout as unknown;
      const stderr = err.stderr as unknown;
      rawOutput =
        (typeof stdout === 'string' ? stdout : '') +
        (typeof stderr === 'string' ? stderr : '');
      exitCode = err.exitCode;
    } else {
      throw err;
    }
  }

  const parsed = parseAltoolJson(rawOutput);
  const jsonError = detectAltoolFailure(parsed);
  const durationMs = Date.now() - uploadStart;

  if (exitCode !== 0 || jsonError != null) {
    const errorMessage = jsonError ?? `Upload failed with exit code ${exitCode ?? 'unknown'}`;
    const errorType = classifyError(errorMessage + ' ' + rawOutput);
    const logPath = await saveFailureLog('ios-upload-altool', rawOutput.split('\n'));
    return {
      success: false,
      error: errorMessage,
      rawOutput,
      logPath,
      durationMs,
      errorType,
    };
  }

  return {
    success: true,
    durationMs,
    durationFormatted: formatElapsed(durationMs),
    rawOutput,
  };
}

/**
 * Upload an IPA to TestFlight using Fastlane pilot.
 *
 * Assumes Fastlane is installed (caller must check with checkFastlaneInstalled first).
 * Uses non-zero exit code for error detection (Fastlane uses exit codes reliably
 * after the Xcode 26 regex fix in PR #29740).
 */
export async function uploadWithFastlane(
  params: FastlaneUploadParams,
): Promise<IosUploadResult> {
  const uploadStart = Date.now();

  const apiKeyJson = JSON.stringify({
    key_id: params.keyId,
    issuer_id: params.issuerId,
    key_filepath: params.keyPath,
  });

  const args = [
    'pilot', 'upload',
    '--ipa', params.ipaPath,
    '--api_key', apiKeyJson,
    '--skip_waiting_for_build_processing', 'true',
  ];

  let rawOutput = '';
  const durationMs = Date.now() - uploadStart;

  try {
    const result = await execa('fastlane', args);
    const stdout = result.stdout as unknown;
    rawOutput = typeof stdout === 'string' ? stdout : '';
    return {
      success: true,
      durationMs: Date.now() - uploadStart,
      durationFormatted: formatElapsed(Date.now() - uploadStart),
      rawOutput,
    };
  } catch (err) {
    if (err instanceof ExecaError) {
      const stdout = err.stdout as unknown;
      const stderr = err.stderr as unknown;
      rawOutput =
        (typeof stdout === 'string' ? stdout : '') +
        (typeof stderr === 'string' ? stderr : '');
      const errorMessage = err.shortMessage ?? err.message;
      const errorType = classifyError(errorMessage + ' ' + rawOutput);
      const logPath = await saveFailureLog('ios-upload-fastlane', rawOutput.split('\n'));
      return {
        success: false,
        error: errorMessage,
        rawOutput,
        logPath,
        durationMs: Date.now() - uploadStart,
        errorType,
      };
    }
    throw err;
  }
}

/**
 * Check whether Fastlane is installed and available in PATH.
 */
export async function checkFastlaneInstalled(): Promise<boolean> {
  try {
    const result = await execa('which', ['fastlane']);
    return result.exitCode === 0;
  } catch {
    return false;
  }
}
