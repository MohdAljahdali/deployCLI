import fs from 'fs-extra';
import * as path from 'path';
import { google } from 'googleapis';
import type { ProjectConfig } from '../types/config.js';

// ─── Result Types ─────────────────────────────────────────────────────────────

export interface PlayKeyResult {
  found: true;
  keyPath: string;
  /** true if decoded from base64 env var (needs cleanup via cleanupTempPlayKey) */
  isTemp: boolean;
}

export interface PlayKeyNotFound {
  found: false;
  reason: 'not-found' | 'env-path-not-found';
}

export type PlayKeyResolutionResult = PlayKeyResult | PlayKeyNotFound;

export interface PlayCredentialValidation {
  valid: boolean;
  error?: string;
  /** true if applicationNotFound (404) — credentials valid but app not yet on Play */
  isFirstUpload?: boolean;
}

export interface VersionCodeCheckResult {
  valid: boolean;
  currentVersionCode: number;
  maxVersionCode: number;
  /** which track had the max versionCode */
  maxTrack?: string;
  /** maxVersionCode + 1 */
  suggestedVersionCode: number;
}

// ─── resolvePlayKey ───────────────────────────────────────────────────────────

/**
 * Resolves the Service Account JSON key through the full credential chain:
 * 1. env var GOOGLE_PLAY_SERVICE_ACCOUNT_KEY
 *    - If value starts with '/' or '.': treat as file path
 *    - Otherwise: treat as base64-encoded JSON, decode and write temp file
 * 2. config.googlePlayKeyPath — if set and file exists
 * 3. Return not-found
 */
export async function resolvePlayKey(
  config: ProjectConfig,
  projectPath: string,
): Promise<PlayKeyResolutionResult> {
  // FIX-04: Accept both env var names — GOOGLE_PLAY_SERVICE_ACCOUNT_KEY checked first
  // (preserves existing behavior), GOOGLE_PLAY_KEY_PATH checked as fallback.
  // GOOGLE_PLAY_KEY_PATH is treated as file path only (no base64 support for that var).
  const envValue = process.env['GOOGLE_PLAY_SERVICE_ACCOUNT_KEY']
    ?? process.env['GOOGLE_PLAY_KEY_PATH'];

  if (envValue) {
    // Path-like value
    if (envValue.startsWith('/') || envValue.startsWith('.')) {
      if (await fs.pathExists(envValue)) {
        return { found: true, keyPath: envValue, isTemp: false };
      } else {
        return { found: false, reason: 'env-path-not-found' };
      }
    }

    // Base64-encoded JSON content
    const keyContent = Buffer.from(envValue, 'base64').toString('utf8');
    const destDir = path.join(projectPath, '.flutter-deploy');
    await fs.ensureDir(destDir);
    const keyPath = path.join(destDir, 'play-service-account.json');
    await fs.writeFile(keyPath, keyContent, { mode: 0o600 });
    return { found: true, keyPath, isTemp: true };
  }

  // Check config.googlePlayKeyPath
  if (config.googlePlayKeyPath && (await fs.pathExists(config.googlePlayKeyPath))) {
    return { found: true, keyPath: config.googlePlayKeyPath, isTemp: false };
  }

  return { found: false, reason: 'not-found' };
}

// ─── validatePlayCredentials ──────────────────────────────────────────────────

/**
 * Validates Google Play Service Account credentials by inserting and immediately
 * deleting a temporary edit via the googleapis androidpublisher API.
 *
 * On success: returns { valid: true }
 * On applicationNotFound (404): returns { valid: true, isFirstUpload: true }
 * On other error: returns { valid: false, error }
 */
export async function validatePlayCredentials(
  keyPath: string,
  packageName: string,
): Promise<PlayCredentialValidation> {
  try {
    const keyContent = (await fs.readJson(keyPath)) as object;

    const auth = new google.auth.GoogleAuth({
      credentials: keyContent,
      scopes: ['https://www.googleapis.com/auth/androidpublisher'],
    });

    const androidpublisher = google.androidpublisher({ version: 'v3', auth });

    const editResponse = await androidpublisher.edits.insert({
      packageName,
      requestBody: {},
    });

    // Delete the temporary edit immediately
    await androidpublisher.edits.delete({
      packageName,
      editId: editResponse.data.id!,
    });

    return { valid: true };
  } catch (err: unknown) {
    const apiError = err as { code?: number; message?: string; errors?: Array<{ reason?: string }> };

    // 404 or applicationNotFound means credentials are valid but app not yet on Play
    if (
      apiError.code === 404 ||
      (apiError.errors && apiError.errors.some((e) => e.reason === 'applicationNotFound'))
    ) {
      return { valid: true, isFirstUpload: true };
    }

    return { valid: false, error: apiError.message ?? 'Unknown error' };
  }
}

// ─── checkVersionCodeAcrossTracks ─────────────────────────────────────────────

/**
 * Queries ALL Google Play tracks and finds the global max versionCode.
 * Compares against currentVersionCode and returns conflict details if needed.
 *
 * CRITICAL: versionCodes from the API are string[] in int64 format.
 * Always parseInt(vcStr, 10) before comparing.
 *
 * If the API call itself fails (network error, not 404): throws the error.
 * Caller must handle this as a blocking failure — no upload without verification.
 */
export async function checkVersionCodeAcrossTracks(
  keyPath: string,
  packageName: string,
  currentVersionCode: number,
): Promise<VersionCodeCheckResult> {
  const keyContent = (await fs.readJson(keyPath)) as object;

  const auth = new google.auth.GoogleAuth({
    credentials: keyContent,
    scopes: ['https://www.googleapis.com/auth/androidpublisher'],
  });

  const androidpublisher = google.androidpublisher({ version: 'v3', auth });

  const editResponse = await androidpublisher.edits.insert({
    packageName,
    requestBody: {},
  });

  const editId = editResponse.data.id!;

  let maxVersionCode = 0;
  let maxTrack: string | undefined;

  try {
    const tracksResponse = await androidpublisher.edits.tracks.list({
      packageName,
      editId,
    });

    const tracks = tracksResponse.data.tracks ?? [];

    for (const track of tracks) {
      const trackName = track.track ?? 'unknown';
      const releases = track.releases ?? [];

      for (const release of releases) {
        const versionCodes = release.versionCodes ?? [];

        for (const vcStr of versionCodes) {
          const vc = parseInt(vcStr, 10);
          if (!isNaN(vc) && vc > maxVersionCode) {
            maxVersionCode = vc;
            maxTrack = trackName;
          }
        }
      }
    }
  } finally {
    // Always delete the temporary edit, ignore cleanup errors
    try {
      await androidpublisher.edits.delete({ packageName, editId });
    } catch {
      // Silently ignore cleanup errors
    }
  }

  return {
    valid: currentVersionCode > maxVersionCode,
    currentVersionCode,
    maxVersionCode,
    maxTrack,
    suggestedVersionCode: maxVersionCode + 1,
  };
}

// ─── cleanupTempPlayKey ───────────────────────────────────────────────────────

/**
 * Deletes a temp Service Account JSON key written by resolvePlayKey when isTemp === true.
 * Called in a finally block after upload completes. Silently ignores missing files.
 */
export async function cleanupTempPlayKey(keyPath: string): Promise<void> {
  try {
    await fs.remove(keyPath);
  } catch {
    // Silently ignore — file may not exist or already removed
  }
}
