import { Command } from 'commander';
import { select, input, confirm } from '@inquirer/prompts';
import * as fs from 'fs-extra';
import { getStartupContext } from '../startup.js';
import { getL } from '../i18n/loader.js';
import { theme } from '../ui/theme.js';
import { readPubspecVersion } from '../utils/pubspec.js';
import { saveProjectConfig } from '../utils/config.js';
import {
  resolvePlayKey,
  validatePlayCredentials,
  checkVersionCodeAcrossTracks,
  cleanupTempPlayKey,
  type PlayKeyResult,
} from '../utils/play-key.js';
import { runAndroidBuild, type AndroidBuildResult } from '../utils/android-build.js';
import {
  uploadWithGooglePlayApi,
  uploadWithFastlaneSupply,
  checkFastlaneInstalled,
  type PlayTrack,
  type AndroidUploadOutcome,
} from '../utils/android-upload.js';
import ora from 'ora';

export function makeAndroidCommand(): Command {
  const cmd = new Command('android');
  cmd.description('Build and upload Android app to Google Play');
  cmd.option('--dry-run', 'Print commands without executing');
  cmd.option('--track <track>', 'Upload track: internal|alpha|beta|production', 'internal');
  cmd.action(async (options: { dryRun?: boolean; track?: string }) => {
    // Step 0: Get context
    const L = getL();
    const { projectConfig } = getStartupContext();

    if (!projectConfig) {
      console.error(theme.error('No project selected.'));
      process.exit(1);
    }

    // Validate track option
    const validTracks: PlayTrack[] = ['internal', 'alpha', 'beta', 'production'];
    const track: PlayTrack = validTracks.includes(options.track as PlayTrack)
      ? (options.track as PlayTrack)
      : 'internal';

    // Step 1: Prompt for missing Android config
    if (!projectConfig.androidPackageName) {
      const packageName = await input({
        message: String(L.android.promptPackageName()),
      });
      projectConfig.androidPackageName = packageName;
      await saveProjectConfig(projectConfig);
    }

    // Step 2: Resolve and validate Service Account JSON key (BEFORE build — per locked decision)
    let keyResult = await resolvePlayKey(projectConfig, projectConfig.path);

    if (!keyResult.found) {
      if (keyResult.reason === 'env-path-not-found') {
        console.error(
          theme.error(
            'GOOGLE_PLAY_SERVICE_ACCOUNT_KEY points to a path that does not exist.',
          ),
        );
        process.exit(1);
      }

      // reason === 'not-found': show instructions and prompt for path
      console.log(theme.warning(String(L.android.credentialMissing())));
      console.log(theme.hint(String(L.android.credentialInstructions())));

      const jsonKeyPathRaw = await input({
        message: String(L.android.credentialPromptPath()),
        validate: async (v) => {
          const exists = await fs.pathExists(v.trim());
          return exists || 'File not found. Enter a valid path to your Service Account JSON key.';
        },
      });

      const jsonKeyPath = jsonKeyPathRaw.trim();
      projectConfig.googlePlayKeyPath = jsonKeyPath;
      await saveProjectConfig(projectConfig);

      // Re-run resolution with updated config
      keyResult = await resolvePlayKey(projectConfig, projectConfig.path);
    }

    if (!keyResult.found) {
      console.error(
        theme.error('Could not resolve Service Account JSON key. Please check your configuration.'),
      );
      process.exit(1);
    }

    const resolvedKey: PlayKeyResult = keyResult;

    // Validate credentials
    if (options.dryRun) {
      console.log(String(L.android.dryRunValidate()));
    } else {
      const validation = await validatePlayCredentials(
        resolvedKey.keyPath,
        projectConfig.androidPackageName!,
      );

      if (validation.isFirstUpload) {
        console.log();
        console.log(theme.warning(String(L.android.firstUploadTitle())));
        console.log(String(L.android.firstUploadMessage()));
        console.log(String(L.android.firstUploadSteps()));
        console.log();
        console.log(String(L.android.firstUploadServiceAccount()));
        // Cannot proceed without a first manual upload
        if (resolvedKey.isTemp) {
          await cleanupTempPlayKey(resolvedKey.keyPath);
        }
        return;
      }

      if (!validation.valid) {
        console.error(
          theme.error(
            String(L.android.credentialInvalid({ error: validation.error ?? 'unknown' })),
          ),
        );
        if (resolvedKey.isTemp) {
          await cleanupTempPlayKey(resolvedKey.keyPath);
        }
        process.exit(1);
      }

      console.log(theme.success(String(L.android.credentialValid())));
    }

    // Step 3: Read version info (needed for both versionCode check and pre-build confirmation)
    const versionInfo = await readPubspecVersion(projectConfig.path);
    if (!versionInfo) {
      console.error(theme.error('Could not read version from pubspec.yaml.'));
      if (resolvedKey.isTemp) {
        await cleanupTempPlayKey(resolvedKey.keyPath);
      }
      process.exit(1);
    }

    const currentVersionCode = parseInt(versionInfo.buildNumber, 10);

    // Step 3: versionCode cross-track validation (BEFORE build — per locked decision)
    if (options.dryRun) {
      console.log(String(L.android.dryRunVersionCode()));
    } else {
      let check;
      try {
        check = await checkVersionCodeAcrossTracks(
          resolvedKey.keyPath,
          projectConfig.androidPackageName!,
          currentVersionCode,
        );
      } catch {
        // API unreachable: blocked — no upload without verification
        console.error(theme.error(String(L.android.versionCodeBlocked())));
        if (resolvedKey.isTemp) {
          await cleanupTempPlayKey(resolvedKey.keyPath);
        }
        process.exit(1);
      }

      if (!check.valid) {
        // currentVersionCode <= max: show conflict and suggested fix
        console.log(
          theme.warning(
            String(
              L.android.versionCodeConflict({
                current: String(check.currentVersionCode),
                max: String(check.maxVersionCode),
                track: check.maxTrack ?? 'unknown',
              }),
            ),
          ),
        );
        console.log(
          theme.hint(
            String(L.android.versionCodeSuggested({ suggested: String(check.suggestedVersionCode) })),
          ),
        );

        const acceptConflict = await confirm({
          message: String(
            L.android.versionCodeAccept({ code: String(check.suggestedVersionCode) }),
          ),
          default: false,
        });

        if (!acceptConflict) {
          if (resolvedKey.isTemp) {
            await cleanupTempPlayKey(resolvedKey.keyPath);
          }
          return;
        }
      }
    }

    // Step 4: Pre-build confirmation (per locked decision)
    console.log();
    console.log(`  ${String(L.android.confirmBuildTitle())}`);
    console.log(`  ${String(L.android.confirmVersion({ version: versionInfo.fullVersion }))}`);
    console.log(`  ${String(L.android.confirmPlatform())}`);
    console.log(`  ${String(L.android.confirmTrack({ track }))}`);
    console.log();

    const doProceed = await confirm({
      message: String(L.android.confirmProceed()),
      default: true,
    });

    if (!doProceed) {
      if (resolvedKey.isTemp) {
        await cleanupTempPlayKey(resolvedKey.keyPath);
      }
      return;
    }

    // Step 5: Build AAB
    let buildResult: AndroidBuildResult;

    if (options.dryRun) {
      console.log(String(L.android.dryRunBuild()));
      // Mock build result for dry-run display
      buildResult = {
        success: true,
        aabPath: 'build/app/outputs/bundle/release/app.aab',
        aabSizeBytes: 0,
        aabSizeFormatted: '—',
        durationMs: 0,
        durationFormatted: '—',
        allOutput: [],
        warnings: [],
      };
    } else {
      const result = await runAndroidBuild(projectConfig.path);

      if (!result.success) {
        // Show full output (not truncated — per locked decision)
        console.log(result.allOutput.join('\n'));
        console.error(theme.error(String(L.android.buildFailed())));
        console.log(theme.dim(String(L.android.logSaved({ path: result.logPath }))));
        process.stdout.write('\a'); // terminal bell
        if (resolvedKey.isTemp) {
          await cleanupTempPlayKey(resolvedKey.keyPath);
        }
        process.exit(1);
      }

      buildResult = result;
      process.stdout.write('\a'); // terminal bell on build success

      // Show build summary
      console.log();
      console.log(`  ${theme.success('✓')} ${String(L.android.buildSuccess())}`);
      console.log(`  ${String(L.android.aabPath({ path: buildResult.aabPath }))}`);
      console.log(`  ${String(L.android.aabSize({ size: buildResult.aabSizeFormatted }))}`);
      console.log(`  ${String(L.android.buildTime({ time: buildResult.durationFormatted }))}`);

      // Show warnings in separate section if any (per locked decision)
      if (buildResult.warnings.length > 0) {
        console.log();
        console.log(`  ${theme.warning(String(L.android.warningsTitle()))}`);
        for (const warning of buildResult.warnings) {
          console.log(`    ${theme.dim(warning)}`);
        }
      }
      console.log();
    }

    // Step 6: Upload confirmation gate (per locked decision — uploading is irreversible)
    const doUpload = await confirm({
      message: String(L.android.confirmUpload()),
      default: true,
    });
    if (!doUpload) {
      if (resolvedKey.isTemp) {
        await cleanupTempPlayKey(resolvedKey.keyPath);
      }
      return;
    }

    // Step 7: Select upload method (per locked decision — user chooses each time)
    const uploadMethod = await select({
      message: String(L.android.uploadMethodTitle()),
      choices: [
        { name: String(L.android.uploadMethodApi()), value: 'api' as const },
        { name: String(L.android.uploadMethodSupply()), value: 'supply' as const },
      ],
    });

    // Step 8: Fastlane installation check (per locked decision — no fallback)
    if (uploadMethod === 'supply') {
      if (!options.dryRun) {
        const fastlaneInstalled = await checkFastlaneInstalled();
        if (!fastlaneInstalled) {
          console.error(theme.error(String(L.android.fastlaneNotInstalled())));
          console.log(theme.hint(String(L.android.fastlaneInstallInstructions())));
          if (resolvedKey.isTemp) {
            await cleanupTempPlayKey(resolvedKey.keyPath);
          }
          process.exit(1);
        }
      }
    }

    // Step 9: Run upload (with retry/cancel loop per locked decision)
    let uploadDone = false;
    while (!uploadDone) {
      // dry-run handling
      if (options.dryRun) {
        if (uploadMethod === 'api') {
          console.log(String(L.android.dryRunUploadApi({ track })));
        } else {
          console.log(
            String(L.android.dryRunUploadSupply({ path: buildResult.aabPath, track })),
          );
        }
        uploadDone = true;
        break;
      }

      // Start upload spinner
      const uploadSpinner = ora(String(L.android.stageValidating()) + '...').start();

      let uploadResult: AndroidUploadOutcome;

      if (uploadMethod === 'api') {
        uploadResult = await uploadWithGooglePlayApi({
          aabPath: buildResult.aabPath,
          packageName: projectConfig.androidPackageName!,
          keyPath: resolvedKey.keyPath,
          track,
          versionCode: currentVersionCode,
        });
      } else {
        uploadResult = await uploadWithFastlaneSupply({
          aabPath: buildResult.aabPath,
          packageName: projectConfig.androidPackageName!,
          keyPath: resolvedKey.keyPath,
          track,
        });
      }

      if (!uploadResult.success) {
        uploadSpinner.fail(String(L.android.uploadFailed()));
        console.log(theme.error(uploadResult.error));

        // Check for first-time upload (show guidance instead of generic error)
        if (uploadResult.isFirstUpload) {
          console.log();
          console.log(theme.warning(String(L.android.firstUploadTitle())));
          console.log(String(L.android.firstUploadMessage()));
          console.log(String(L.android.firstUploadSteps()));
          console.log();
          console.log(String(L.android.firstUploadServiceAccount()));
          process.stdout.write('\a');
          if (resolvedKey.isTemp) {
            await cleanupTempPlayKey(resolvedKey.keyPath);
          }
          return;
        }

        // Actionable suggestion based on error type
        const errorTypeKey = uploadResult.errorType;
        let suggestion: string;
        if (errorTypeKey === 'keystore') {
          suggestion = String(L.android.errorKeystore());
        } else if (errorTypeKey === 'network') {
          suggestion = String(L.android.errorNetwork());
        } else if (errorTypeKey === 'auth') {
          suggestion = String(L.android.errorAuth());
        } else if (errorTypeKey === 'version') {
          suggestion = String(L.android.errorVersion());
        } else {
          suggestion = String(L.android.errorGeneric());
        }
        console.log(theme.hint(suggestion));
        console.log(theme.dim(String(L.android.logSaved({ path: uploadResult.logPath }))));

        // Retry or cancel (per locked decision)
        const retryChoice = await select({
          message: String(L.android.retryOrCancel()),
          choices: [
            { name: String(L.android.retryChoice()), value: 'retry' as const },
            { name: String(L.android.cancelChoice()), value: 'cancel' as const },
          ],
        });

        if (retryChoice === 'cancel') {
          process.stdout.write('\a');
          if (resolvedKey.isTemp) {
            await cleanupTempPlayKey(resolvedKey.keyPath);
          }
          return;
        }
        // retry: loop continues
      } else {
        uploadSpinner.stopAndPersist({
          symbol: theme.success('✓'),
          text: String(L.android.uploadSuccess()),
        });
        uploadDone = true;

        // Step 10: Full upload success summary (per locked decision)
        console.log();
        console.log(`  ${String(L.android.uploadVersion({ version: versionInfo.fullVersion }))}`);
        console.log(`  ${String(L.android.uploadVersionCode({ code: String(currentVersionCode) }))}`);
        console.log(`  ${String(L.android.uploadTrack({ track }))}`);
        console.log(`  ${String(L.android.uploadPlatform())}`);
        console.log(`  ${String(L.android.uploadBuildTime({ time: buildResult.durationFormatted }))}`);
        console.log(`  ${String(L.android.uploadUploadTime({ time: uploadResult.durationFormatted }))}`);
        console.log(`  ${String(L.android.uploadAabSize({ size: buildResult.aabSizeFormatted }))}`);
        console.log();

        // Terminal bell (per locked decision)
        process.stdout.write('\a');
      }
    }

    // Step 11: Cleanup temp Service Account JSON key (per locked decision — same as iOS .p8 cleanup)
    if (resolvedKey.isTemp) {
      try {
        await cleanupTempPlayKey(resolvedKey.keyPath);
      } catch {
        // Silently ignore cleanup errors
      }
    }
  });

  return cmd;
}
