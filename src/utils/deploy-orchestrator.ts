import { select, confirm } from '@inquirer/prompts';
import { execa } from 'execa';
import semver from 'semver';
import type { ProjectConfig } from '../types/config.js';
import type { DeployMode, PlatformDeployResult } from './deploy-shared.js';
import { runIosDeployFlow } from './deploy-ios.js';
import { runAndroidDeployFlow } from './deploy-android.js';
import {
  showDeployConfirmation,
  showReleaseConfirmation,
  renderDeploySummary,
} from '../ui/deploy-confirm.js';
import { readPubspecVersion, writePubspecVersion } from './pubspec.js';
import { computeBumpResult, type BumpType } from './version.js';
import { saveProjectConfig } from './config.js';
import { analyzeCommits } from './git.js';
import { generateAndWriteChangelog } from './changelog.js';
import { getL } from '../i18n/loader.js';
import { theme } from '../ui/theme.js';

// ---------------------------------------------------------------------------
// Orchestrator interface
// ---------------------------------------------------------------------------

export interface CombinedDeployOptions {
  projectConfig: ProjectConfig;
  mode: DeployMode;                        // 'beta' | 'release'
  dryRun: boolean;
  /** Target platforms. Default: ['ios', 'android'] (both) */
  platforms: ('ios' | 'android')[];
  /** Version bump type from CLI flag. 'keep' means prompt interactively. */
  versionBump: 'patch' | 'minor' | 'major' | 'keep' | string;
}

// ---------------------------------------------------------------------------
// Main orchestration function
// ---------------------------------------------------------------------------

export async function runCombinedDeployFlow(
  options: CombinedDeployOptions,
): Promise<PlatformDeployResult[]> {
  const { projectConfig, mode, dryRun, platforms, versionBump } = options;
  const L = getL();
  const Ld = L.deploy;

  // Capture the SHA BEFORE Step 5 mutates projectConfig.lastDeployedCommitSha
  // This ensures the changelog covers commits from the PREVIOUS deploy to THIS deploy.
  const previousDeployedSha = projectConfig.lastDeployedCommitSha;

  // -------------------------------------------------------------------------
  // Step 1: Version bump
  // -------------------------------------------------------------------------

  const versionInfoBefore = await readPubspecVersion(projectConfig.path);
  if (!versionInfoBefore) {
    console.error(theme.error('Could not read version from pubspec.yaml.'));
    return [];
  }

  const currentFullVersion = versionInfoBefore.fullVersion;
  const currentBuild = parseInt(versionInfoBefore.buildNumber, 10);
  const maxPublished = Math.max(
    projectConfig.lastPublishedIosBuildNumber ?? 0,
    projectConfig.lastPublishedAndroidBuildNumber ?? 0,
  );

  // Show current version
  console.log();
  console.log(theme.dim(String(Ld.versionBumpCurrent({ version: currentFullVersion }))));

  const bumpTypes = ['patch', 'minor', 'major'] as const;
  type SupportedBumpType = typeof bumpTypes[number];

  function isSupportedBumpType(v: string): v is SupportedBumpType {
    return bumpTypes.includes(v as SupportedBumpType);
  }

  if (isSupportedBumpType(versionBump)) {
    // Explicit bump type: apply directly
    const newVersion = computeBumpResult(currentFullVersion, versionBump as BumpType, maxPublished);
    if (dryRun) {
      console.log(`[DRY-RUN] Would bump ${currentFullVersion} → ${newVersion}`);
    } else {
      await writePubspecVersion(projectConfig.path, newVersion);
      console.log(theme.success(`Version bumped: ${currentFullVersion} → ${newVersion}`));
    }
  } else if (versionBump !== 'keep' && versionBump !== '') {
    // Literal semver string: validate and write directly
    const validated = semver.valid(versionBump);
    if (!validated) {
      console.error(theme.error(`Invalid version string: "${versionBump}". Must be a valid semver (e.g., 2.1.0).`));
      return [];
    }
    const newBuild = Math.max(currentBuild, maxPublished) + 1;
    const newVersion = `${validated}+${newBuild}`;
    if (dryRun) {
      console.log(`[DRY-RUN] Would bump ${currentFullVersion} → ${newVersion}`);
    } else {
      await writePubspecVersion(projectConfig.path, newVersion);
      console.log(theme.success(`Version bumped: ${currentFullVersion} → ${newVersion}`));
    }
  } else {
    // 'keep': ask interactively
    if (dryRun) {
      // In dry-run: skip the prompt and just print current version
      console.log(`[DRY-RUN] Version: ${currentFullVersion} (no bump in dry-run)`);
    } else {
      const doBump = await confirm({
        message: String(Ld.versionBumpPrompt()),
        default: true,
      });

      if (doBump) {
        // Analyze commits for smart warning (VER-11)
        const analysis = await analyzeCommits(
          projectConfig.path,
          projectConfig.lastDeployedCommitSha,
        );

        // Build selection choices (same UI as version.ts Step 8)
        const lastUsedLabel = projectConfig.lastBumpPreference
          ? ` (last used)`
          : '';
        const suggestedLabel = ` <- suggested`;

        const makeLabel = (type: BumpType): string => {
          const result = computeBumpResult(currentFullVersion, type, maxPublished);
          let label = `${type.padEnd(7)} ${currentFullVersion} → ${result}`;
          if (projectConfig.lastBumpPreference === type) {
            label += lastUsedLabel;
          }
          if (analysis.suggested === type) {
            label += suggestedLabel;
          }
          return label;
        };

        const selectedBumpType = await select<BumpType>({
          message: String(L.version.bumpTitle()),
          default: (projectConfig.lastBumpPreference as BumpType) ?? 'patch',
          choices: [
            { name: makeLabel('patch'), value: 'patch' },
            { name: makeLabel('minor'), value: 'minor' },
            { name: makeLabel('major'), value: 'major' },
          ],
        });

        // Show smart warning if selected level is lower than suggested (VER-11 / DEP-03)
        if (analysis.suggested) {
          const bumpOrder: BumpType[] = ['build', 'patch', 'minor', 'major'];
          const selectedIdx = bumpOrder.indexOf(selectedBumpType);
          const suggestedIdx = bumpOrder.indexOf(analysis.suggested);
          if (selectedIdx < suggestedIdx) {
            console.log(
              theme.warning(
                String(L.version.warningLower({ suggested: analysis.suggested })),
              ),
            );
          }
        }

        const newVersion = computeBumpResult(currentFullVersion, selectedBumpType, maxPublished);
        await writePubspecVersion(projectConfig.path, newVersion);
        console.log(theme.success(`Version bumped: ${currentFullVersion} → ${newVersion}`));
      }
      // else: proceed with current version (no bump)
    }
  }

  // Re-read version info after any bump
  const versionInfo = await readPubspecVersion(projectConfig.path);
  if (!versionInfo) {
    console.error(theme.error('Could not read version from pubspec.yaml after bump.'));
    return [];
  }

  // -------------------------------------------------------------------------
  // Step 2: Confirmation screen
  // -------------------------------------------------------------------------

  const iosTrack = mode === 'beta' ? 'TestFlight' : 'App Store';
  const androidTrack = mode === 'beta' ? 'internal' : 'production';

  showDeployConfirmation({
    appName: projectConfig.displayName,
    version: versionInfo.fullVersion,
    platforms,
    iosTrack,
    androidTrack,
    lastDeployedAt: projectConfig.lastDeployedAt,
    mode,
  });

  if (mode === 'release') {
    // Typed-name confirmation guard
    const confirmed = await showReleaseConfirmation(projectConfig.displayName);
    if (!confirmed) {
      console.log(theme.dim('Release cancelled.'));
      return [];
    }
  } else {
    // Beta: Y/n confirm
    const platformsLabel = platforms.join(' + ');
    const betaConfirm = await confirm({
      message: String(Ld.betaConfirmPrompt({ platforms: platformsLabel })),
      default: true,
    });
    if (!betaConfirm) {
      console.log(theme.dim('Beta deploy cancelled.'));
      return [];
    }
  }

  // -------------------------------------------------------------------------
  // Step 3: Platform order selection (only when both platforms)
  // -------------------------------------------------------------------------

  let orderedPlatforms = [...platforms];

  if (platforms.length === 2 && platforms.includes('ios') && platforms.includes('android')) {
    const orderChoice = await select({
      message: String(Ld.platformOrderPrompt()),
      choices: [
        { name: String(Ld.iosFirst()), value: 'ios-first' as const },
        { name: String(Ld.androidFirst()), value: 'android-first' as const },
      ],
    });
    orderedPlatforms = orderChoice === 'ios-first' ? ['ios', 'android'] : ['android', 'ios'];
  }

  // -------------------------------------------------------------------------
  // Step 4: Sequential deploy with error recovery
  // -------------------------------------------------------------------------

  const results: PlatformDeployResult[] = [];

  for (let i = 0; i < orderedPlatforms.length; i++) {
    const platform = orderedPlatforms[i];
    const isLastPlatform = i === orderedPlatforms.length - 1;
    const nextPlatform = !isLastPlatform ? orderedPlatforms[i + 1] : null;

    let platformResult: PlatformDeployResult;
    let retryBuild = false;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      if (platform === 'ios') {
        const iosResult = await runIosDeployFlow({
          projectConfig,
          dryRun,
          skipConfirmation: true,
          skipCredentialPrompt: false,
        });
        platformResult = {
          platform: 'ios',
          buildStatus: iosResult.buildStatus,
          uploadStatus: iosResult.uploadStatus,
          buildDurationMs: iosResult.buildDurationMs,
          uploadDurationMs: iosResult.uploadDurationMs,
          error: iosResult.error,
        };
      } else {
        const androidResult = await runAndroidDeployFlow({
          projectConfig,
          dryRun,
          track: mode === 'beta' ? 'internal' : 'production',
          skipConfirmation: true,
          skipCredentialPrompt: false,
        });
        platformResult = {
          platform: 'android',
          buildStatus: androidResult.buildStatus,
          uploadStatus: androidResult.uploadStatus,
          buildDurationMs: androidResult.buildDurationMs,
          uploadDurationMs: androidResult.uploadDurationMs,
          error: androidResult.error,
        };
      }

      // Check for failures
      const hasFailed =
        platformResult.buildStatus === 'failed' || platformResult.uploadStatus === 'failed';

      if (!hasFailed) {
        results.push(platformResult);
        break; // success — move to next platform
      }

      // Determine recovery options
      const buildFailed = platformResult.buildStatus === 'failed';
      const uploadFailed =
        platformResult.uploadStatus === 'failed' && platformResult.buildStatus === 'success';

      let recoveryChoice: string;

      if (uploadFailed && !retryBuild) {
        // Upload failed but build succeeded: offer upload-only retry
        const uploadRecoveryChoices = [
          { name: String(Ld.retryUploadOnly()), value: 'retry-upload' as const },
          { name: String(Ld.rebuildAndRetry()), value: 'rebuild' as const },
          { name: String(Ld.cancel()), value: 'cancel' as const },
        ];
        recoveryChoice = await select({
          message: String(Ld.uploadFailedRetry()),
          choices: uploadRecoveryChoices,
        });
      } else if (!isLastPlatform && nextPlatform != null) {
        // There is a next platform: continue/retry/cancel options
        const recoveryChoices = [
          {
            name: String(Ld.continueToNext({ platform: nextPlatform })),
            value: 'continue' as const,
          },
          {
            name: String(Ld.retryFailed({ platform })),
            value: 'retry' as const,
          },
          { name: String(Ld.cancelAll()), value: 'cancel' as const },
        ];
        const stepName = buildFailed ? 'build' : 'upload';
        console.log(
          theme.warning(String(Ld.platformFailed({ platform, step: stepName }))),
        );
        recoveryChoice = await select({
          message: String(Ld.platformFailed({ platform, step: stepName })),
          choices: recoveryChoices,
        });
      } else {
        // Last platform: retry or cancel
        const stepName = buildFailed ? 'build' : 'upload';
        console.log(
          theme.warning(String(Ld.platformFailed({ platform, step: stepName }))),
        );
        const lastRecoveryChoices = [
          {
            name: String(Ld.retryFailed({ platform })),
            value: 'retry' as const,
          },
          { name: String(Ld.cancelAll()), value: 'cancel' as const },
        ];
        recoveryChoice = await select({
          message: String(Ld.platformFailed({ platform, step: stepName })),
          choices: lastRecoveryChoices,
        });
      }

      if (recoveryChoice === 'cancel') {
        results.push(platformResult);
        // Return early — cancel all remaining platforms
        return results;
      } else if (recoveryChoice === 'continue') {
        results.push(platformResult);
        break; // move to next platform
      } else if (recoveryChoice === 'retry' || recoveryChoice === 'rebuild') {
        retryBuild = recoveryChoice === 'rebuild';
        // Loop continues — re-run the platform deploy
      } else if (recoveryChoice === 'retry-upload') {
        // retry-upload: mark build as succeeded but try upload again
        // The loop will re-run the full flow, which internally handles the case
        // We use a retry loop here — the next iteration will re-run deploy which includes upload
        retryBuild = false;
        // Loop continues
      }
    }
  }

  // -------------------------------------------------------------------------
  // Step 5: Config auto-save
  // -------------------------------------------------------------------------

  const successfulResults = results.filter((r) => r.uploadStatus === 'success');
  const hasAnySuccess = successfulResults.length > 0;

  if (!dryRun && hasAnySuccess) {
    // Update per-platform build numbers for succeeded uploads
    const versionAfter = await readPubspecVersion(projectConfig.path);
    if (versionAfter) {
      const buildNum = parseInt(versionAfter.buildNumber, 10);

      if (!projectConfig.sync) {
        projectConfig.sync = {};
      }

      for (const result of successfulResults) {
        if (result.platform === 'ios') {
          projectConfig.lastPublishedIosBuildNumber = buildNum;
          projectConfig.sync.ios = versionAfter.fullVersion;
        } else if (result.platform === 'android') {
          projectConfig.lastPublishedAndroidBuildNumber = buildNum;
          projectConfig.sync.android = versionAfter.fullVersion;
        }
      }

      projectConfig.lastPublishedVersion = versionAfter.fullVersion;
      projectConfig.lastDeployedAt = new Date().toISOString();

      // Get current commit SHA
      try {
        const shaResult = await execa('git', ['rev-parse', 'HEAD'], {
          cwd: projectConfig.path,
          reject: false,
        });
        if (shaResult.exitCode === 0) {
          projectConfig.lastDeployedCommitSha = shaResult.stdout.trim();
        }
      } catch {
        // Ignore git errors — don't block save
      }

      await saveProjectConfig(projectConfig);
      console.log(
        theme.success(
          String(
            Ld.configSaveSuccess({
              version: versionAfter.fullVersion,
              sha: projectConfig.lastDeployedCommitSha ?? 'unknown',
            }),
          ),
        ),
      );
    }
  } else if (dryRun) {
    console.log(theme.dim(String(Ld.dryRunSaveSkip())));
    console.log(theme.dim('[DRY-RUN] Would generate changelog (no file written, no clipboard copy).'));
  }

  // -------------------------------------------------------------------------
  // Step 6: Changelog generation (after successful upload — non-fatal)
  // -------------------------------------------------------------------------

  if (!dryRun && hasAnySuccess) {
    try {
      const changelogResult = await generateAndWriteChangelog({
        projectPath: projectConfig.path,
        appName: projectConfig.displayName,
        version: versionInfo.version,
        sinceSha: previousDeployedSha,
      });
      const totalEntries =
        changelogResult.sections.breaking.length +
        changelogResult.sections.added.length +
        changelogResult.sections.fixed.length +
        changelogResult.sections.changed.length +
        changelogResult.sections.other.length;
      if (totalEntries > 0) {
        console.log(
          theme.success(
            String(Ld.changelogGenerated?.({ summary: changelogResult.summary }) ?? `Changelog: ${changelogResult.summary}`)
          )
        );
        if (changelogResult.clipboardCopied) {
          console.log(
            theme.dim(String(Ld.changelogCopied?.() ?? 'Changelog copied to clipboard.'))
          );
        }
      }
    } catch {
      // Changelog failure is non-fatal — deploy already succeeded
      console.log(theme.dim('Changelog generation skipped (error).'));
    }
  }

  // -------------------------------------------------------------------------
  // Step 7: Deploy summary and store URLs
  // -------------------------------------------------------------------------

  const summary = renderDeploySummary(results);
  console.log(summary);
  process.stdout.write('\a'); // terminal bell

  // Show store URLs for succeeded platforms if configured
  const iosSucceeded = successfulResults.some((r) => r.platform === 'ios');
  const androidSucceeded = successfulResults.some((r) => r.platform === 'android');

  const hasStoreUrl =
    (iosSucceeded && !!projectConfig.appStoreUrl) ||
    (androidSucceeded && !!projectConfig.playConsoleUrl);

  if (hasStoreUrl) {
    console.log();
    console.log(theme.dim(String(Ld.storeUrlsTitle())));
    if (iosSucceeded && projectConfig.appStoreUrl) {
      console.log(`  ${theme.dim(String(Ld.appStoreUrlLabel()))} ${theme.hint(projectConfig.appStoreUrl)}`);
    }
    if (androidSucceeded && projectConfig.playConsoleUrl) {
      console.log(`  ${theme.dim(String(Ld.playConsoleUrlLabel()))} ${theme.hint(projectConfig.playConsoleUrl)}`);
    }
  }

  return results;
}
