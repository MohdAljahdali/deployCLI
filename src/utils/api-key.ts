import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { execa } from 'execa';
import type { ProjectConfig } from '../types/config.js';

// ─── Result Types ─────────────────────────────────────────────────────────────

export interface ApiKeyResult {
  found: true;
  keyId: string;
  issuerId: string;
  keyPath: string;
  /** true if decoded from env var (needs cleanup via cleanupTempKey) */
  isTemp: boolean;
}

export interface ApiKeyNotFound {
  found: false;
  reason: 'missing-credentials' | 'not-found';
  keyId?: string;
  issuerId?: string;
}

export type KeyResolutionResult = ApiKeyResult | ApiKeyNotFound;

export interface AppPasswordResult {
  found: true;
  email: string;
  password: string;
}

export interface AppPasswordNotFound {
  found: false;
  reason: 'missing-email' | 'missing-password';
}

export type AppPasswordResolutionResult = AppPasswordResult | AppPasswordNotFound;

// ─── JSON types for xcrun altool output ──────────────────────────────────────

interface AltoolOutput {
  'tool-errors'?: Array<{ message?: string }>;
  [key: string]: unknown;
}

// ─── resolveApiKey ────────────────────────────────────────────────────────────

/**
 * Resolves the .p8 API key through the full credential chain:
 * 1. env base64 (APP_STORE_CONNECT_PRIVATE_KEY) → decode and write temp file
 * 2. standard altool search directories
 * 3. explicit config.appStoreKeyPath
 *
 * Returns ApiKeyNotFound with reason 'missing-credentials' when keyId or
 * issuerId cannot be resolved (before any file search is attempted).
 */
export async function resolveApiKey(
  config: ProjectConfig,
  projectPath: string,
): Promise<KeyResolutionResult> {
  const keyId = process.env['APP_STORE_KEY_ID'] ?? config.appStoreKeyId;
  const issuerId = process.env['APP_STORE_ISSUER_ID'] ?? config.appStoreIssuerId;

  if (!keyId || !issuerId) {
    return { found: false, reason: 'missing-credentials' };
  }

  // 1. Check for base64-encoded key in env var
  const b64 = process.env['APP_STORE_CONNECT_PRIVATE_KEY'];
  if (b64) {
    const keyContent = Buffer.from(b64, 'base64').toString('utf8');
    const destDir = path.join(projectPath, '.flutter-deploy');
    await fs.ensureDir(destDir);
    const keyPath = path.join(destDir, `AuthKey_${keyId}.p8`);
    await fs.writeFile(keyPath, keyContent, { mode: 0o600 });
    return { found: true, keyId, issuerId, keyPath, isTemp: true };
  }

  // 2. Search standard altool directories
  const filename = `AuthKey_${keyId}.p8`;
  const standardDirs = [
    path.join(projectPath, 'private_keys'),
    path.join(os.homedir(), 'private_keys'),
    path.join(os.homedir(), '.private_keys'),
    path.join(os.homedir(), '.appstoreconnect', 'private_keys'),
  ];

  for (const dir of standardDirs) {
    const candidate = path.join(dir, filename);
    if (await fs.pathExists(candidate)) {
      return { found: true, keyId, issuerId, keyPath: candidate, isTemp: false };
    }
  }

  // 3. Check explicit config.appStoreKeyPath
  if (config.appStoreKeyPath && (await fs.pathExists(config.appStoreKeyPath))) {
    return { found: true, keyId, issuerId, keyPath: config.appStoreKeyPath, isTemp: false };
  }

  return { found: false, reason: 'not-found', keyId, issuerId };
}

// ─── validateCredentials ──────────────────────────────────────────────────────

/**
 * Validates API key credentials by running:
 *   xcrun altool --list-providers --apiKey {keyId} --apiIssuer {issuerId} --output-format json
 *
 * Returns { valid: false, error } on tool-errors or non-zero exit, { valid: true } on success.
 */
export async function validateCredentials(
  keyId: string,
  issuerId: string,
): Promise<{ valid: boolean; error?: string }> {
  try {
    const result = await execa('xcrun', [
      'altool',
      '--list-providers',
      '--apiKey',
      keyId,
      '--apiIssuer',
      issuerId,
      '--output-format',
      'json',
    ]);

    let parsed: AltoolOutput;
    try {
      parsed = JSON.parse(result.stdout) as AltoolOutput;
    } catch {
      // If output is not valid JSON, treat as success (some Xcode versions omit JSON on success)
      return { valid: true };
    }

    const toolErrors = parsed['tool-errors'];
    if (toolErrors && toolErrors.length > 0) {
      const message = toolErrors[0]?.message ?? 'Unknown error';
      return { valid: false, error: message };
    }

    return { valid: true };
  } catch (err: unknown) {
    const execaErr = err as { stderr?: string; shortMessage?: string };
    const error = execaErr.stderr || execaErr.shortMessage || 'Unknown error';
    return { valid: false, error };
  }
}

// ─── validateAppPassword ──────────────────────────────────────────────────────

/**
 * Validates App-Specific Password credentials by running:
 *   xcrun altool --list-providers -u {email} -p {password} --output-format json
 *
 * Returns { valid: false, error } on tool-errors or non-zero exit, { valid: true } on success.
 */
export async function validateAppPassword(
  email: string,
  password: string,
): Promise<{ valid: boolean; error?: string }> {
  try {
    const result = await execa('xcrun', [
      'altool',
      '--list-providers',
      '-u',
      email,
      '-p',
      password,
      '--output-format',
      'json',
    ]);

    let parsed: AltoolOutput;
    try {
      parsed = JSON.parse(result.stdout) as AltoolOutput;
    } catch {
      return { valid: true };
    }

    const toolErrors = parsed['tool-errors'];
    if (toolErrors && toolErrors.length > 0) {
      const message = toolErrors[0]?.message ?? 'Unknown error';
      return { valid: false, error: message };
    }

    return { valid: true };
  } catch (err: unknown) {
    const execaErr = err as { stderr?: string; shortMessage?: string };
    const error = execaErr.stderr || execaErr.shortMessage || 'Unknown error';
    return { valid: false, error };
  }
}

// ─── resolveAppSpecificPassword ───────────────────────────────────────────────

/**
 * Resolves App-Specific Password credentials:
 * - email from APPLE_ID_EMAIL env var ?? config.appleIdEmail
 * - password from APPLE_APP_SPECIFIC_PASSWORD env var ?? config.appleAppSpecificPassword
 */
export function resolveAppSpecificPassword(config: ProjectConfig): AppPasswordResolutionResult {
  const email = process.env['APPLE_ID_EMAIL'] ?? config.appleIdEmail;
  if (!email) {
    return { found: false, reason: 'missing-email' };
  }

  const password = process.env['APPLE_APP_SPECIFIC_PASSWORD'] ?? config.appleAppSpecificPassword;
  if (!password) {
    return { found: false, reason: 'missing-password' };
  }

  return { found: true, email, password };
}

// ─── cleanupTempKey ───────────────────────────────────────────────────────────

/**
 * Deletes a temp .p8 key file written by resolveApiKey when isTemp === true.
 * Called in a finally block after upload completes. Silently ignores missing files.
 */
export async function cleanupTempKey(keyPath: string): Promise<void> {
  try {
    await fs.remove(keyPath);
  } catch {
    // Silently ignore — file may not exist or already removed
  }
}
