import boxen from 'boxen';
import { input } from '@inquirer/prompts';
import { theme } from './theme.js';
import { getL } from '../i18n/loader.js';
import type { DeployMode, PlatformDeployResult } from '../utils/deploy-shared.js';
import { formatElapsed, formatDeployDate } from '../utils/deploy-shared.js';

// ---------------------------------------------------------------------------
// Confirmation screen
// ---------------------------------------------------------------------------

interface ShowDeployConfirmationParams {
  appName: string;
  version: string;
  platforms: string[];
  iosTrack: string;
  androidTrack: string;
  lastDeployedAt?: string;
  mode: DeployMode;
}

/**
 * Render and print a boxed confirmation card for a deploy operation.
 * Uses yellow border for release, cyan for beta.
 */
export function showDeployConfirmation(params: ShowDeployConfirmationParams): void {
  const {
    appName,
    version,
    platforms,
    iosTrack,
    androidTrack,
    lastDeployedAt,
    mode,
  } = params;

  const L = getL().deploy;

  const borderColor = mode === 'release' ? 'yellow' : 'cyan';
  const titleText = mode === 'release'
    ? ` ${String(L.releaseTitle())} `
    : ` ${String(L.betaTitle())} `;

  const lastDeployValue = lastDeployedAt
    ? formatDeployDate(lastDeployedAt)
    : String(L.confirmNever());

  const lines = [
    `${theme.dim(String(L.confirmAppName()))} ${theme.value(appName)}`,
    `${theme.dim(String(L.confirmVersion()))} ${theme.value(version)}`,
    `${theme.dim(String(L.confirmPlatforms()))} ${theme.value(platforms.join(', '))}`,
    `${theme.dim(String(L.confirmTrackIos()))} ${theme.value(iosTrack)}`,
    `${theme.dim(String(L.confirmTrackAndroid()))} ${theme.value(androidTrack)}`,
    `${theme.dim(String(L.confirmLastDeploy()))} ${theme.dim(lastDeployValue)}`,
  ];

  const box = boxen(lines.join('\n'), {
    padding: 1,
    borderStyle: 'round',
    borderColor,
    title: titleText,
    titleAlignment: 'center',
  });

  console.log(box);
}

// ---------------------------------------------------------------------------
// Release typed-name confirmation
// ---------------------------------------------------------------------------

/**
 * Prompt the user to type the app name exactly to confirm a release deploy.
 * Returns true if the name matches, false if the user cancels (Ctrl+C handled
 * by inquirer — propagates as rejection; callers should catch).
 */
export async function showReleaseConfirmation(appName: string): Promise<boolean> {
  const L = getL().deploy;

  const promptMessage = String(L.releaseConfirmPrompt({ appName }));
  const errorMessage = String(L.releaseConfirmError({ appName }));

  const answer = await input({
    message: promptMessage,
    validate: (value: string) => {
      if (value === appName) return true;
      return errorMessage;
    },
  });

  return answer === appName;
}

// ---------------------------------------------------------------------------
// Deploy summary box
// ---------------------------------------------------------------------------

/**
 * Render a boxed deploy summary showing build/upload status per platform.
 * Status symbols: ✓ success, ✗ failed, – skipped, ○ not_reached.
 */
export function renderDeploySummary(results: PlatformDeployResult[]): string {
  const L = getL().deploy;

  const statusSymbol = (
    status: 'success' | 'failed' | 'skipped' | 'not_reached',
  ): string => {
    switch (status) {
      case 'success':
        return theme.success('✓');
      case 'failed':
        return theme.error('✗');
      case 'skipped':
        return theme.warning('–');
      case 'not_reached':
        return theme.dim('○');
    }
  };

  const buildLabel = String(L.summaryBuild());
  const uploadLabel = String(L.summaryUpload());

  let totalMs = 0;
  const rows: string[] = [];

  for (const result of results) {
    const platformName = result.platform === 'ios' ? 'iOS' : 'Android';
    const buildSym = statusSymbol(result.buildStatus);
    const uploadSym = statusSymbol(result.uploadStatus);
    const buildTime = formatElapsed(result.buildDurationMs);
    const uploadTime = formatElapsed(result.uploadDurationMs);

    totalMs += result.buildDurationMs + result.uploadDurationMs;

    const row = [
      theme.bold(platformName.padEnd(8)),
      `${buildSym} ${theme.dim(buildLabel)} ${theme.dim(buildTime)}`,
      `  ${uploadSym} ${theme.dim(uploadLabel)} ${theme.dim(uploadTime)}`,
    ].join('');

    rows.push(row);

    if (result.error != null) {
      rows.push(`  ${theme.error(result.error)}`);
    }
  }

  rows.push('');
  rows.push(`${theme.dim(String(L.summaryTotal()))} ${theme.value(formatElapsed(totalMs))}`);

  return boxen(rows.join('\n'), {
    padding: 1,
    borderStyle: 'round',
    borderColor: 'cyan',
    title: ` ${String(L.summaryTitle())} `,
    titleAlignment: 'center',
  });
}
