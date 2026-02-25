import { select, input, confirm } from '@inquirer/prompts';
import fs from 'fs-extra';
import { getL } from '../i18n/loader.js';
import { theme } from '../ui/theme.js';
import { readPubspecVersion, writePubspecVersion } from './pubspec.js';
import { checkSyncState, type SyncCheckResult } from './sync-check.js';
import { saveProjectConfig } from './config.js';
import {
  resolvePlayKey,
  validatePlayCredentials,
  checkVersionCodeAcrossTracks,
  cleanupTempPlayKey,
  type PlayKeyResult,
} from './play-key.js';
import { runAndroidBuild, type AndroidBuildResult } from './android-build.js';
import {
  uploadWithGooglePlayApi,
  uploadWithFastlaneSupply,
  checkFastlaneInstalled,
  type PlayTrack,
  type AndroidUploadOutcome,
} from './android-upload.js';
import ora from 'ora';
import type { ProjectConfig } from '../types/config.js';

// ---------------------------------------------------------------------------
// Android deploy interfaces
// ---------------------------------------------------------------------------

export interface AndroidDeployOptions {
  projectConfig: ProjectConfig;
  dryRun: boolean;
  track: PlayTrack;
  /** When called from combined deploy, skip interactive prompts that the orchestrator already handled */
  skipConfirmation?: boolean;
  /** When called from combined deploy, skip credential prompts — orchestrator pre-validated */
  skipCredentialPrompt?: boolean;
}

export interface AndroidDeployFlowResult {
  platform: 'android';
  buildStatus: 'success' | 'failed' | 'skipped';
  uploadStatus: 'success' | 'failed' | 'skipped' | 'not_reached' | 'cancelled';
  buildDurationMs: number;
  uploadDurationMs: number;
  error?: string;
  /** Set to true if user cancelled at any confirmation gate */
  userCancelled?: boolean;
}

// ---------------------------------------------------------------------------
// Main flow function
// ---------------------------------------------------------------------------

export async function runAndroidDeployFlow(options: AndroidDeployOptions): Promise<AndroidDeployFlowResult> {
  const { projectConfig, dryRun, track, skipConfirmation, skipCredentialPrompt } = options;
  const L = getL();

  // Step 1: Prompt for missing Android config (skip if skipCredentialPrompt)
  if (!skipCredentialPrompt) {
    if (!projectConfig.androidPackageName) {
      const packageName = await input({
        message: String(L.android.promptPackageName()),
      });
      projectConfig.androidPackageName = packageName;
      await saveProjectConfig(projectConfig);
    }
  } else {
    if (!projectConfig.androidPackageName) {
      return {
        platform: 'android',
        buildStatus: 'failed',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        error: 'Missing required Android config: androidPackageName must be set before combined deploy.',
      };
    }
  }

  // Step 2: Resolve and validate Service Account JSON key (BEFORE build — per locked decision)
  let keyResult = await resolvePlayKey(projectConfig, projectConfig.path);

  if (!keyResult.found) {
    if (keyResult.reason === 'env-path-not-found') {
      return {
        platform: 'android',
        buildStatus: 'failed',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        error: 'GOOGLE_PLAY_SERVICE_ACCOUNT_KEY points to a path that does not exist.',
      };
    }

    // reason === 'not-found': show instructions and prompt for path (skip if skipCredentialPrompt)
    if (skipCredentialPrompt) {
      return {
        platform: 'android',
        buildStatus: 'failed',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        error: 'Google Play Service Account JSON key not found. Configure googlePlayKeyPath or set GOOGLE_PLAY_SERVICE_ACCOUNT_KEY environment variable before running combined deploy.',
      };
    }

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
    return {
      platform: 'android',
      buildStatus: 'failed',
      uploadStatus: 'not_reached',
      buildDurationMs: 0,
      uploadDurationMs: 0,
      error: 'Could not resolve Service Account JSON key. Please check your configuration.',
    };
  }

  const resolvedKey: PlayKeyResult = keyResult;

  // Validate credentials
  if (dryRun) {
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
      return {
        platform: 'android',
        buildStatus: 'skipped',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        error: 'First upload required — must be done manually through Play Console.',
        userCancelled: true,
      };
    }

    if (!validation.valid) {
      const errMsg = String(L.android.credentialInvalid({ error: validation.error ?? 'unknown' }));
      if (resolvedKey.isTemp) {
        await cleanupTempPlayKey(resolvedKey.keyPath);
      }
      return {
        platform: 'android',
        buildStatus: 'failed',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        error: errMsg,
      };
    }

    console.log(theme.success(String(L.android.credentialValid())));
  }

  // Step 3: Read version info (needed for both versionCode check and pre-build confirmation)
  let versionInfo = await readPubspecVersion(projectConfig.path);
  if (!versionInfo) {
    if (resolvedKey.isTemp) {
      await cleanupTempPlayKey(resolvedKey.keyPath);
    }
    return {
      platform: 'android',
      buildStatus: 'failed',
      uploadStatus: 'not_reached',
      buildDurationMs: 0,
      uploadDurationMs: 0,
      error: 'Could not read version from pubspec.yaml.',
    };
  }

  // Sync check: compare this platform's last deploy against the other platform's
  let isSyncedDeploy = true;
  const syncResult: SyncCheckResult = checkSyncState(projectConfig.sync, 'android');

  if (syncResult.kind === 'partial-data') {
    // Only one platform has been deployed before — informational notice, require confirmation
    const knownLabel = syncResult.knownPlatform === 'ios' ? 'iOS' : 'Android';
    const currentLabel = 'Android';
    console.log(theme.dim(String(L.sync.partialDataNotice({
      current: currentLabel,
      known: knownLabel,
      version: syncResult.knownVersion,
    }))));
    if (!skipConfirmation) {
      const proceed = await confirm({ message: String(L.sync.partialDataConfirm()), default: true });
      if (!proceed) {
        if (resolvedKey.isTemp) { await cleanupTempPlayKey(resolvedKey.keyPath); }
        return { platform: 'android', buildStatus: 'skipped', uploadStatus: 'not_reached', buildDurationMs: 0, uploadDurationMs: 0, userCancelled: true };
      }
    }
  } else if (syncResult.kind === 'versions-differ') {
    // Both platforms deployed with different versions — show notice and prompt for choice
    console.log();
    console.log(String(L.sync.versionsDifferNotice({
      android: syncResult.androidVersion,
      ios: syncResult.iosVersion,
      suggested: syncResult.suggestedVersion,
    })));
    console.log();

    if (skipConfirmation) {
      // Auto-apply the higher version without prompting (orchestrator mode)
      await writePubspecVersion(projectConfig.path, syncResult.suggestedVersion);
      versionInfo = await readPubspecVersion(projectConfig.path);
      if (!versionInfo) {
        if (resolvedKey.isTemp) { await cleanupTempPlayKey(resolvedKey.keyPath); }
        return { platform: 'android', buildStatus: 'failed', uploadStatus: 'not_reached', buildDurationMs: 0, uploadDurationMs: 0, error: 'Could not re-read version after sync.' };
      }
    } else {
      const choice = await select({
        message: String(L.sync.syncPrompt()),
        choices: [
          { name: `${syncResult.suggestedVersion} (موصى به / recommended)`, value: 'suggested' as const },
          { name: `iOS: ${syncResult.iosVersion}`, value: 'ios' as const },
          { name: `Android: ${syncResult.androidVersion}`, value: 'android' as const },
          { name: String(L.sync.manualEntry()), value: 'manual' as const },
        ],
      });

      if (choice === 'manual') {
        // Manual entry — the only case where sync write is suppressed (Decision #9)
        isSyncedDeploy = false;
        // versionInfo already reflects pubspec — flow continues with current pubspec version
      } else {
        const chosenVersion =
          choice === 'suggested' ? syncResult.suggestedVersion :
          choice === 'ios'       ? syncResult.iosVersion :
                                   syncResult.androidVersion;
        if (chosenVersion !== syncResult.suggestedVersion) {
          // Show a warning but still write sync state — ready-made options are valid sync selections (Decision #4)
          console.log(theme.warning(String(L.sync.differentVersionWarning())));
        }
        await writePubspecVersion(projectConfig.path, chosenVersion);
        versionInfo = await readPubspecVersion(projectConfig.path);
        if (!versionInfo) {
          if (resolvedKey.isTemp) { await cleanupTempPlayKey(resolvedKey.keyPath); }
          return { platform: 'android', buildStatus: 'failed', uploadStatus: 'not_reached', buildDurationMs: 0, uploadDurationMs: 0, error: 'Could not re-read version after sync.' };
        }
      }
    }
  }
  // no-sync-data and versions-match: proceed silently

  // Re-derive currentVersionCode from (possibly updated) versionInfo
  const currentVersionCode = parseInt(versionInfo.buildNumber, 10);

  // Step 3: versionCode cross-track validation (BEFORE build — per locked decision)
  if (dryRun) {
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
      const errMsg = String(L.android.versionCodeBlocked());
      if (resolvedKey.isTemp) {
        await cleanupTempPlayKey(resolvedKey.keyPath);
      }
      return {
        platform: 'android',
        buildStatus: 'failed',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        error: errMsg,
      };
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
        return {
          platform: 'android',
          buildStatus: 'skipped',
          uploadStatus: 'not_reached',
          buildDurationMs: 0,
          uploadDurationMs: 0,
          userCancelled: true,
        };
      }
    }
  }

  // Step 4: Pre-build confirmation (skip if skipConfirmation is true)
  if (!skipConfirmation) {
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
      return {
        platform: 'android',
        buildStatus: 'skipped',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        userCancelled: true,
      };
    }
  }

  // Step 5: Build AAB
  let buildResult: AndroidBuildResult;
  const buildStart = Date.now();

  if (dryRun) {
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
      return {
        platform: 'android',
        buildStatus: 'failed',
        uploadStatus: 'not_reached',
        buildDurationMs: Date.now() - buildStart,
        uploadDurationMs: 0,
        error: String(L.android.buildFailed()),
      };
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

  const buildDurationMs = dryRun ? 0 : (Date.now() - buildStart);

  // Step 6: Upload confirmation gate (skip if skipConfirmation is true)
  if (!skipConfirmation) {
    const doUpload = await confirm({
      message: String(L.android.confirmUpload()),
      default: true,
    });
    if (!doUpload) {
      if (resolvedKey.isTemp) {
        await cleanupTempPlayKey(resolvedKey.keyPath);
      }
      return {
        platform: 'android',
        buildStatus: 'success',
        uploadStatus: 'cancelled',
        buildDurationMs,
        uploadDurationMs: 0,
        userCancelled: true,
      };
    }
  }

  // Step 7: Select upload method (skip if skipConfirmation — use api default)
  let uploadMethod: 'api' | 'supply';
  if (skipConfirmation) {
    uploadMethod = 'api';
  } else {
    uploadMethod = await select({
      message: String(L.android.uploadMethodTitle()),
      choices: [
        { name: String(L.android.uploadMethodApi()), value: 'api' as const },
        { name: String(L.android.uploadMethodSupply()), value: 'supply' as const },
      ],
    });
  }

  // Step 8: Fastlane installation check (per locked decision — no fallback)
  if (uploadMethod === 'supply') {
    if (!dryRun) {
      const fastlaneInstalled = await checkFastlaneInstalled();
      if (!fastlaneInstalled) {
        console.error(theme.error(String(L.android.fastlaneNotInstalled())));
        console.log(theme.hint(String(L.android.fastlaneInstallInstructions())));
        if (resolvedKey.isTemp) {
          await cleanupTempPlayKey(resolvedKey.keyPath);
        }
        return {
          platform: 'android',
          buildStatus: 'success',
          uploadStatus: 'failed',
          buildDurationMs,
          uploadDurationMs: 0,
          error: String(L.android.fastlaneNotInstalled()),
        };
      }
    }
  }

  // Step 9: Run upload (with retry/cancel loop per locked decision)
  let uploadDone = false;
  const uploadStart = Date.now();
  let uploadDurationMs = 0;
  let finalUploadStatus: 'success' | 'failed' | 'cancelled' = 'failed';
  let uploadError: string | undefined;

  while (!uploadDone) {
    // dry-run handling
    if (dryRun) {
      if (uploadMethod === 'api') {
        console.log(String(L.android.dryRunUploadApi({ track })));
      } else {
        console.log(
          String(L.android.dryRunUploadSupply({ path: buildResult.aabPath, track })),
        );
      }
      uploadDone = true;
      finalUploadStatus = 'success';
      uploadDurationMs = 0;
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
        return {
          platform: 'android',
          buildStatus: 'success',
          uploadStatus: 'failed',
          buildDurationMs,
          uploadDurationMs: Date.now() - uploadStart,
          error: 'First upload required — must be done manually through Play Console.',
          userCancelled: true,
        };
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
        uploadDurationMs = Date.now() - uploadStart;
        finalUploadStatus = 'cancelled';
        uploadError = uploadResult.error;
        uploadDone = true;
        break;
      }
      // retry: loop continues
    } else {
      uploadSpinner.stopAndPersist({
        symbol: theme.success('✓'),
        text: String(L.android.uploadSuccess()),
      });
      uploadDone = true;
      uploadDurationMs = Date.now() - uploadStart;
      finalUploadStatus = 'success';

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

      // Write sync state after successful standalone deploy (SYNC-02 prerequisite)
      if (isSyncedDeploy && !dryRun) {
        if (!projectConfig.sync) projectConfig.sync = {};
        projectConfig.sync.android = versionInfo.fullVersion;
        await saveProjectConfig(projectConfig);
      }

      // Terminal bell (per locked decision)
      process.stdout.write('\a');
    }
  }

  // Step 11: Cleanup temp Service Account JSON key (per locked decision)
  if (resolvedKey.isTemp) {
    try {
      await cleanupTempPlayKey(resolvedKey.keyPath);
    } catch {
      // Silently ignore cleanup errors
    }
  }

  return {
    platform: 'android',
    buildStatus: 'success',
    uploadStatus: finalUploadStatus,
    buildDurationMs,
    uploadDurationMs,
    error: uploadError,
  };
}
