import { execa, ExecaError } from 'execa';
import ora, { type Ora } from 'ora';
import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { theme } from '../ui/theme.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AndroidBuildResult {
  success: true;
  aabPath: string;
  aabSizeBytes: number;
  aabSizeFormatted: string;
  durationMs: number;
  durationFormatted: string;
  allOutput: string[];
  warnings: string[];
}

export interface AndroidBuildFailure {
  success: false;
  error: string;
  allOutput: string[];
  logPath: string;
  durationMs: number;
}

export type AndroidBuildOutcome = AndroidBuildResult | AndroidBuildFailure;

export type AndroidBuildStage = 'compiling' | 'bundling' | 'packaging';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Format elapsed milliseconds as "M:SS" or "Xs" for < 60s.
 * Duplicated from ios-build.ts to avoid circular dependencies.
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
 * Duplicated from ios-build.ts to avoid circular dependencies.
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
  const logDir = path.join(os.homedir(), '.flutter-deploy', 'logs');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const logPath = path.join(logDir, `${prefix}-${timestamp}.log`);
  await fs.outputFile(logPath, lines.join('\n'));
  return logPath;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Discover the built AAB file at the fixed Flutter appbundle output path.
 * Unlike iOS where IPA name varies, the AAB path is always fixed.
 * Returns the full path if the file exists, or null.
 */
export async function findBuiltAab(projectPath: string): Promise<string | null> {
  const aabPath = path.join(
    projectPath,
    'build',
    'app',
    'outputs',
    'bundle',
    'release',
    'app.aab',
  );
  const exists = await fs.pathExists(aabPath);
  return exists ? aabPath : null;
}

/**
 * Run `flutter build appbundle --release` with a multi-stage spinner.
 *
 * Streams output via execa async iteration. Detects stage transitions
 * (compiling -> bundling -> packaging) from line content and persists
 * each completed stage with elapsed time via ora stopAndPersist.
 *
 * Stage detection is conservative: stays in current stage if uncertain.
 * Known transition patterns:
 * - compiling -> bundling: "Running Gradle task 'bundleRelease'" or "bundling"
 * - bundling -> packaging: "Built build/app/outputs/bundle/release/app.aab"
 *
 * Returns AndroidBuildResult on success, AndroidBuildFailure on error.
 */
export async function runAndroidBuild(projectPath: string): Promise<AndroidBuildOutcome> {
  const buildStart = Date.now();
  let currentStage: AndroidBuildStage = 'compiling';
  let stageStart = Date.now();

  const spinner = ora('compiling...').start();

  const allOutput: string[] = [];
  const warnings: string[] = [];

  try {
    const subprocess = execa('flutter', ['build', 'appbundle', '--release'], {
      cwd: projectPath,
    });

    for await (const line of subprocess) {
      allOutput.push(line);

      // Collect warnings: Gradle/Flutter warnings (deprecated APIs, lint)
      if (/warning:|deprecat/i.test(line)) {
        warnings.push(line);
      }

      // Stage transitions (conservative — stay in current stage if uncertain)
      if (currentStage === 'compiling') {
        if (/Running Gradle task.*bundleRelease|bundling/i.test(line)) {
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
      // 'packaging' stage has no further transition — it runs until build ends
    }

    // Complete the final active stage
    completeStage(spinner, currentStage, stageStart);

    // Discover AAB at fixed path
    const aabPath = await findBuiltAab(projectPath);
    if (aabPath == null) {
      // Build completed but AAB not found — treat as failure (unexpected)
      const durationMs = Date.now() - buildStart;
      const logPath = await saveFailureLog('android-build', allOutput);
      return {
        success: false,
        error: 'Build completed but AAB file not found at build/app/outputs/bundle/release/app.aab',
        allOutput,
        logPath,
        durationMs,
      };
    }

    const stat = await fs.stat(aabPath);
    const aabSizeBytes = stat.size;
    const durationMs = Date.now() - buildStart;

    return {
      success: true,
      aabPath,
      aabSizeBytes,
      aabSizeFormatted: formatFileSize(aabSizeBytes),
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

    if (err instanceof ExecaError) {
      errorMessage = err.shortMessage ?? err.message;
      // Capture any output emitted before the error
      const stdout = err.stdout as unknown;
      const stderr = err.stderr as unknown;
      if (typeof stdout === 'string' && stdout.length > 0) {
        const stdoutLines = stdout.split('\n');
        for (const line of stdoutLines) {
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

    const logPath = await saveFailureLog('android-build', allOutput);

    return {
      success: false,
      error: errorMessage,
      allOutput,
      logPath,
      durationMs,
    };
  }
}
