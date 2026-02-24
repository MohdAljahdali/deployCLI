import { execa, ExecaError } from 'execa';
import ora, { type Ora } from 'ora';
import * as fs from 'fs-extra';
import * as path from 'path';
import { theme } from '../ui/theme.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BuildResult {
  success: true;
  ipaPath: string;
  ipaSizeBytes: number;
  ipaSizeFormatted: string;
  durationMs: number;
  durationFormatted: string;
  allOutput: string[];
  warnings: string[];
}

export interface BuildFailure {
  success: false;
  error: string;
  allOutput: string[];
  logPath: string;
  durationMs: number;
}

export type IosBuildResult = BuildResult | BuildFailure;

export type BuildStage = 'compiling' | 'signing' | 'packaging';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Format elapsed milliseconds as "M:SS" or "Xs" for < 60s.
 * Examples: 204000 -> "3:24", 45000 -> "45s"
 */
export function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Format a byte count as a human-readable size string.
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

/**
 * Complete the current spinner stage: stop-and-persist with a checkmark and elapsed time.
 * Updates stageStart in-place (passed as a ref object to allow mutation).
 */
function completeStage(
  spinner: Ora,
  stageName: string,
  stageStartMs: number,
): void {
  const elapsed = formatElapsed(Date.now() - stageStartMs);
  spinner.stopAndPersist({
    symbol: theme.success('✓'),
    text: `${stageName}  ${theme.dim(elapsed)}`,
  });
}

/**
 * Save failure output to a timestamped log file in ~/.flutter-deploy/logs/.
 * Returns the log file path.
 */
async function saveFailureLog(prefix: string, lines: string[]): Promise<string> {
  const logDir = path.join(
    (await import('os')).default.homedir(),
    '.flutter-deploy',
    'logs',
  );
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const logPath = path.join(logDir, `${prefix}-${timestamp}.log`);
  await fs.outputFile(logPath, lines.join('\n'));
  return logPath;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Discover the built IPA file in {projectPath}/build/ios/ipa/.
 * Returns the full path to the first .ipa found, or null.
 */
export async function findBuiltIpa(projectPath: string): Promise<string | null> {
  const ipaDir = path.join(projectPath, 'build', 'ios', 'ipa');
  const exists = await fs.pathExists(ipaDir);
  if (!exists) return null;

  const files = await fs.readdir(ipaDir);
  const ipaFile = files.find((f) => f.endsWith('.ipa'));
  return ipaFile != null ? path.join(ipaDir, ipaFile) : null;
}

/**
 * Run `flutter build ipa --release` with a multi-stage spinner.
 *
 * Streams output via execa async iteration. Detects stage transitions
 * (compiling -> signing -> packaging) from line content and persists
 * each completed stage with elapsed time via ora stopAndPersist.
 *
 * Returns BuildResult on success, BuildFailure on error.
 */
export async function runIosBuild(projectPath: string): Promise<IosBuildResult> {
  const buildStart = Date.now();
  let currentStage: BuildStage = 'compiling';
  let stageStart = Date.now();

  const spinner = ora('compiling...').start();

  const allOutput: string[] = [];
  const warnings: string[] = [];

  try {
    const subprocess = execa('flutter', ['build', 'ipa', '--release'], {
      cwd: projectPath,
    });

    for await (const line of subprocess) {
      allOutput.push(line);

      // Collect warnings (case-insensitive)
      if (/warning:/i.test(line)) {
        warnings.push(line);
      }

      // Stage transitions (conservative — stay in current stage if uncertain)
      if (currentStage === 'compiling') {
        if (/signing|archive/i.test(line)) {
          completeStage(spinner, 'compiling', stageStart);
          stageStart = Date.now();
          currentStage = 'signing';
          spinner.start('signing...');
        }
      } else if (currentStage === 'signing') {
        if (/export|\.ipa|build\/ios\/ipa/i.test(line)) {
          completeStage(spinner, 'signing', stageStart);
          stageStart = Date.now();
          currentStage = 'packaging';
          spinner.start('packaging...');
        }
      }
      // 'packaging' stage has no further transition — it runs until build ends
    }

    // Complete the final active stage
    completeStage(spinner, currentStage, stageStart);

    // Discover IPA
    const ipaPath = await findBuiltIpa(projectPath);
    if (ipaPath == null) {
      // Build completed but IPA not found — treat as failure
      const durationMs = Date.now() - buildStart;
      const logPath = await saveFailureLog('ios-build', allOutput);
      return {
        success: false,
        error: 'Build completed but IPA file not found in build/ios/ipa/',
        allOutput,
        logPath,
        durationMs,
      };
    }

    const stat = await fs.stat(ipaPath);
    const ipaSizeBytes = stat.size;
    const durationMs = Date.now() - buildStart;

    return {
      success: true,
      ipaPath,
      ipaSizeBytes,
      ipaSizeFormatted: formatFileSize(ipaSizeBytes),
      durationMs,
      durationFormatted: formatElapsed(durationMs),
      allOutput,
      warnings,
    };
  } catch (err) {
    const durationMs = Date.now() - buildStart;

    // Stop spinner with failure
    spinner.fail('Build failed');

    let errorMessage = 'Build failed with unknown error';
    let extraOutput: string[] = [];

    if (err instanceof ExecaError) {
      errorMessage = err.shortMessage ?? err.message;
      // Capture any output emitted before the error
      const stdout = err.stdout as unknown;
      const stderr = err.stderr as unknown;
      if (typeof stdout === 'string' && stdout.length > 0) {
        extraOutput = stdout.split('\n');
        for (const line of extraOutput) {
          if (!allOutput.includes(line)) {
            allOutput.push(line);
          }
        }
      }
      if (typeof stderr === 'string' && stderr.length > 0) {
        const stderrLines = stderr.split('\n');
        for (const line of stderrLines) {
          allOutput.push(line);
        }
      }
    } else if (err instanceof Error) {
      errorMessage = err.message;
    }

    const logPath = await saveFailureLog('ios-build', allOutput);

    return {
      success: false,
      error: errorMessage,
      allOutput,
      logPath,
      durationMs,
    };
  }
}
