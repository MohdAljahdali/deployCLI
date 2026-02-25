import { select, input, confirm } from '@inquirer/prompts';
import fs from 'fs-extra';
import { getL } from '../i18n/loader.js';
import { theme } from '../ui/theme.js';
import { readPubspecVersion, writePubspecVersion } from './pubspec.js';
import { checkSyncState, type SyncCheckResult } from './sync-check.js';
import { saveProjectConfig } from './config.js';
import {
  resolveApiKey,
  validateCredentials,
  validateAppPassword,
  resolveAppSpecificPassword,
  cleanupTempKey,
  type ApiKeyResult,
  type AppPasswordResult,
} from './api-key.js';
import { runIosBuild, type BuildResult } from './ios-build.js';
import {
  uploadWithAltool,
  uploadWithAltoolAppPassword,
  uploadWithFastlane,
  checkFastlaneInstalled,
} from './ios-upload.js';
import ora from 'ora';
import type { ProjectConfig } from '../types/config.js';

// ---------------------------------------------------------------------------
// iOS deploy interfaces
// ---------------------------------------------------------------------------

export interface IosDeployOptions {
  projectConfig: ProjectConfig;
  dryRun: boolean;
  /** When called from combined deploy, skip interactive prompts that the orchestrator already handled */
  skipConfirmation?: boolean;
  /** When called from combined deploy, skip credential prompts — orchestrator pre-validated */
  skipCredentialPrompt?: boolean;
}

export interface IosDeployFlowResult {
  platform: 'ios';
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

export async function runIosDeployFlow(options: IosDeployOptions): Promise<IosDeployFlowResult> {
  const { projectConfig, dryRun, skipConfirmation, skipCredentialPrompt } = options;
  const L = getL();

  // Step 1: Prompt for missing iOS config fields (only if not skipping credential prompt)
  if (!skipCredentialPrompt) {
    let configChanged = false;

    if (!projectConfig.appleId) {
      const appleId = await input({
        message: String(L.ios.promptAppleId()),
      });
      projectConfig.appleId = appleId;
      configChanged = true;
    }

    if (!projectConfig.bundleId) {
      const bundleId = await input({
        message: String(L.ios.promptBundleId()),
      });
      projectConfig.bundleId = bundleId;
      configChanged = true;
    }

    if (configChanged) {
      await saveProjectConfig(projectConfig);
    }
  } else {
    // Even when skipping prompts, verify required fields are present
    if (!projectConfig.appleId || !projectConfig.bundleId) {
      return {
        platform: 'ios',
        buildStatus: 'failed',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        error: 'Missing required iOS config: appleId and bundleId must be set before combined deploy.',
      };
    }
  }

  // Step 2: Select authentication method (skip if skipCredentialPrompt)
  let authMethod: 'api-key' | 'app-password';
  if (skipCredentialPrompt) {
    // For combined deploy, default to api-key and resolve automatically
    authMethod = 'api-key';
  } else {
    authMethod = await select({
      message: String(L.ios.authMethodTitle()),
      choices: [
        { name: String(L.ios.authMethodApiKey()), value: 'api-key' as const },
        { name: String(L.ios.authMethodAppPassword()), value: 'app-password' as const },
      ],
    });
  }

  // Step 3: Resolve and validate credentials (BEFORE build — per locked decision)
  let keyResult: ApiKeyResult | null = null;
  let appPasswordResult: AppPasswordResult | null = null;

  if (authMethod === 'api-key') {
    let resolution = await resolveApiKey(projectConfig, projectConfig.path);

    if (!resolution.found) {
      if (resolution.reason === 'missing-credentials') {
        return {
          platform: 'ios',
          buildStatus: 'failed',
          uploadStatus: 'not_reached',
          buildDurationMs: 0,
          uploadDurationMs: 0,
          error: 'API key credentials not configured. Set APP_STORE_KEY_ID and APP_STORE_ISSUER_ID environment variables, or configure them in project settings.',
        };
      }

      // reason === 'not-found': prompt for .p8 path (only if not skipCredentialPrompt)
      if (skipCredentialPrompt) {
        return {
          platform: 'ios',
          buildStatus: 'failed',
          uploadStatus: 'not_reached',
          buildDurationMs: 0,
          uploadDurationMs: 0,
          error: 'iOS API key (.p8 file) not found. Configure appStoreKeyPath or set APPLE_API_KEY environment variable before running combined deploy.',
        };
      }

      console.log(theme.warning(String(L.ios.credentialMissing())));
      console.log(theme.hint(String(L.ios.credentialInstructions())));

      const p8PathRaw = await input({
        message: String(L.ios.credentialPromptPath()),
        validate: async (v) => {
          const exists = await fs.pathExists(v.trim());
          return exists || 'File not found. Enter a valid path to your .p8 file.';
        },
      });

      const p8Path = p8PathRaw.trim();
      projectConfig.appStoreKeyPath = p8Path;
      await saveProjectConfig(projectConfig);

      // Re-run resolution with updated config
      resolution = await resolveApiKey(projectConfig, projectConfig.path);
    }

    if (!resolution.found) {
      return {
        platform: 'ios',
        buildStatus: 'failed',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        error: 'Could not resolve API key. Please check your configuration.',
      };
    }

    keyResult = resolution;

    // Validate credentials
    if (dryRun) {
      console.log(`[DRY-RUN] xcrun altool --list-providers --apiKey ${keyResult.keyId} --apiIssuer ${keyResult.issuerId}`);
    } else {
      const validation = await validateCredentials(keyResult.keyId, keyResult.issuerId);
      if (!validation.valid) {
        const errMsg = String(L.ios.credentialInvalid({ error: validation.error ?? 'unknown' }));
        if (keyResult.isTemp) {
          await cleanupTempKey(keyResult.keyPath);
        }
        return {
          platform: 'ios',
          buildStatus: 'failed',
          uploadStatus: 'not_reached',
          buildDurationMs: 0,
          uploadDurationMs: 0,
          error: errMsg,
        };
      }
      console.log(theme.success(String(L.ios.credentialValid())));
    }
  } else {
    // app-password auth
    const resolution = resolveAppSpecificPassword(projectConfig);

    if (!resolution.found) {
      if (skipCredentialPrompt) {
        return {
          platform: 'ios',
          buildStatus: 'failed',
          uploadStatus: 'not_reached',
          buildDurationMs: 0,
          uploadDurationMs: 0,
          error: 'App-Specific Password not configured. Set APPLE_APP_SPECIFIC_PASSWORD and APPLE_ID_EMAIL environment variables before running combined deploy.',
        };
      }
      console.error(theme.error(String(L.ios.appPasswordMissing())));
      console.log(theme.hint(String(L.ios.appPasswordInstructions())));
      return {
        platform: 'ios',
        buildStatus: 'failed',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        error: String(L.ios.appPasswordMissing()),
      };
    }

    appPasswordResult = resolution;

    // Validate app password credentials
    if (dryRun) {
      console.log(`[DRY-RUN] xcrun altool --list-providers -u ${appPasswordResult.email} -p <password>`);
    } else {
      const validation = await validateAppPassword(appPasswordResult.email, appPasswordResult.password);
      if (!validation.valid) {
        return {
          platform: 'ios',
          buildStatus: 'failed',
          uploadStatus: 'not_reached',
          buildDurationMs: 0,
          uploadDurationMs: 0,
          error: String(L.ios.credentialInvalid({ error: validation.error ?? 'unknown' })),
        };
      }
      console.log(theme.success(String(L.ios.credentialValid())));
    }
  }

  // Step 4: Pre-build confirmation (skip if skipConfirmation is true)
  let versionInfo = await readPubspecVersion(projectConfig.path);
  if (!versionInfo) {
    if (authMethod === 'api-key' && keyResult != null && keyResult.isTemp) {
      await cleanupTempKey(keyResult.keyPath);
    }
    return {
      platform: 'ios',
      buildStatus: 'failed',
      uploadStatus: 'not_reached',
      buildDurationMs: 0,
      uploadDurationMs: 0,
      error: 'Could not read version from pubspec.yaml.',
    };
  }

  // Sync check: compare this platform's last deploy against the other platform's
  let isSyncedDeploy = true;

  const syncResult: SyncCheckResult = checkSyncState(projectConfig.sync, 'ios');

  if (syncResult.kind === 'partial-data') {
    // Only one platform has been deployed before — show informational notice, require confirmation
    const knownLabel = syncResult.knownPlatform === 'ios' ? 'iOS' : 'Android';
    const currentLabel = 'iOS';
    console.log(theme.dim(String(L.sync.partialDataNotice({
      current: currentLabel,
      known: knownLabel,
      version: syncResult.knownVersion,
    }))));
    if (!skipConfirmation) {
      const proceed = await confirm({ message: String(L.sync.partialDataConfirm()), default: true });
      if (!proceed) {
        if (authMethod === 'api-key' && keyResult != null && keyResult.isTemp) {
          await cleanupTempKey(keyResult.keyPath);
        }
        return {
          platform: 'ios',
          buildStatus: 'skipped',
          uploadStatus: 'not_reached',
          buildDurationMs: 0,
          uploadDurationMs: 0,
          userCancelled: true,
        };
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
        if (authMethod === 'api-key' && keyResult != null && keyResult.isTemp) {
          await cleanupTempKey(keyResult.keyPath);
        }
        return { platform: 'ios', buildStatus: 'failed', uploadStatus: 'not_reached', buildDurationMs: 0, uploadDurationMs: 0, error: 'Could not re-read version after sync.' };
      }
    } else {
      // Show options: suggested (recommended), iOS version, Android version, manual entry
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
          if (authMethod === 'api-key' && keyResult != null && keyResult.isTemp) {
            await cleanupTempKey(keyResult.keyPath);
          }
          return { platform: 'ios', buildStatus: 'failed', uploadStatus: 'not_reached', buildDurationMs: 0, uploadDurationMs: 0, error: 'Could not re-read version after sync.' };
        }
      }
    }
  }
  // no-sync-data and versions-match: proceed silently with current pubspec version

  if (!skipConfirmation) {
    console.log();
    console.log(`  ${String(L.ios.confirmBuildTitle())}`);
    console.log(`  ${String(L.ios.confirmVersion({ version: versionInfo.fullVersion }))}`);
    console.log(`  ${String(L.ios.confirmPlatform())}`);
    console.log(`  ${String(L.ios.confirmTarget({ target: 'App Store Connect' }))}`);
    console.log();

    const doProceed = await confirm({
      message: String(L.ios.confirmProceed()),
      default: true,
    });

    if (!doProceed) {
      if (authMethod === 'api-key' && keyResult != null && keyResult.isTemp) {
        await cleanupTempKey(keyResult.keyPath);
      }
      return {
        platform: 'ios',
        buildStatus: 'skipped',
        uploadStatus: 'not_reached',
        buildDurationMs: 0,
        uploadDurationMs: 0,
        userCancelled: true,
      };
    }
  }

  // Step 5: Build IPA
  let buildResult: BuildResult;
  const buildStart = Date.now();

  if (dryRun) {
    console.log('[DRY-RUN] flutter build ipa --release');
    buildResult = {
      success: true,
      ipaPath: 'build/ios/ipa/App.ipa',
      ipaSizeBytes: 0,
      ipaSizeFormatted: '—',
      durationMs: 0,
      durationFormatted: '—',
      allOutput: [],
      warnings: [],
    };
  } else {
    const result = await runIosBuild(projectConfig.path);

    if (!result.success) {
      // Show full output (not truncated — per locked decision)
      console.log(result.allOutput.join('\n'));
      console.error(theme.error(String(L.ios.buildFailed())));
      console.log(theme.dim(String(L.ios.logSaved({ path: result.logPath }))));
      process.stdout.write('\a'); // terminal bell
      if (authMethod === 'api-key' && keyResult != null && keyResult.isTemp) {
        await cleanupTempKey(keyResult.keyPath);
      }
      return {
        platform: 'ios',
        buildStatus: 'failed',
        uploadStatus: 'not_reached',
        buildDurationMs: Date.now() - buildStart,
        uploadDurationMs: 0,
        error: String(L.ios.buildFailed()),
      };
    }

    buildResult = result;
    process.stdout.write('\a'); // terminal bell on success

    // Show build summary
    console.log();
    console.log(`  ${theme.success('✓')} ${String(L.ios.buildSuccess())}`);
    console.log(`  ${String(L.ios.ipaPath({ path: buildResult.ipaPath }))}`);
    console.log(`  ${String(L.ios.ipaSize({ size: buildResult.ipaSizeFormatted }))}`);
    console.log(`  ${String(L.ios.buildTime({ time: buildResult.durationFormatted }))}`);

    // Show warnings in separate section if any
    if (buildResult.warnings.length > 0) {
      console.log();
      console.log(`  ${theme.warning(String(L.ios.warningsTitle()))}`);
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
      message: String(L.ios.confirmUpload()),
      default: true,
    });
    if (!doUpload) {
      if (authMethod === 'api-key' && keyResult != null && keyResult.isTemp) {
        await cleanupTempKey(keyResult.keyPath);
      }
      return {
        platform: 'ios',
        buildStatus: 'success',
        uploadStatus: 'cancelled',
        buildDurationMs,
        uploadDurationMs: 0,
        userCancelled: true,
      };
    }
  }

  // Step 7: Select upload method (skip if skipConfirmation — use altool default)
  let uploadMethod: 'altool' | 'fastlane';
  if (skipConfirmation) {
    uploadMethod = 'altool';
  } else {
    uploadMethod = await select({
      message: String(L.ios.uploadMethodTitle()),
      default: projectConfig.iosUploader,
      choices: [
        { name: String(L.ios.uploadMethodAltool()), value: 'altool' as const },
        { name: String(L.ios.uploadMethodFastlane()), value: 'fastlane' as const },
      ],
    });
    // Always save the selection (even if unchanged) — per FIX-02 decision
    projectConfig.iosUploader = uploadMethod;
    await saveProjectConfig(projectConfig);
  }

  // Step 8: Fastlane installation check (per locked decision — no fallback)
  if (uploadMethod === 'fastlane') {
    if (!dryRun) {
      const fastlaneInstalled = await checkFastlaneInstalled();
      if (!fastlaneInstalled) {
        console.error(theme.error(String(L.ios.fastlaneNotInstalled())));
        console.log(theme.hint(String(L.ios.fastlaneInstallInstructions())));
        if (authMethod === 'api-key' && keyResult != null && keyResult.isTemp) {
          await cleanupTempKey(keyResult.keyPath);
        }
        return {
          platform: 'ios',
          buildStatus: 'success',
          uploadStatus: 'failed',
          buildDurationMs,
          uploadDurationMs: 0,
          error: String(L.ios.fastlaneNotInstalled()),
        };
      }
    }
  }

  // Step 9: Run upload (with retry loop per locked decision)
  let uploadDone = false;
  const uploadStart = Date.now();
  let uploadDurationMs = 0;
  let finalUploadStatus: 'success' | 'failed' | 'cancelled' = 'failed';
  let uploadError: string | undefined;

  while (!uploadDone) {
    // dry-run handling
    if (dryRun) {
      if (uploadMethod === 'altool') {
        console.log(String(L.ios.dryRunUpload({ path: buildResult.ipaPath })));
      } else {
        console.log(String(L.ios.dryRunFastlane({ path: buildResult.ipaPath })));
      }
      uploadDone = true;
      finalUploadStatus = 'success';
      uploadDurationMs = 0;
      break;
    }

    // Start upload spinner
    const uploadSpinner = ora(String(L.ios.stageValidating()) + '...').start();

    let uploadResult: Awaited<ReturnType<typeof uploadWithAltool>>;

    if (uploadMethod === 'altool') {
      if (authMethod === 'api-key' && keyResult != null) {
        uploadResult = await uploadWithAltool({
          ipaPath: buildResult.ipaPath,
          keyId: keyResult.keyId,
          issuerId: keyResult.issuerId,
          appleId: projectConfig.appleId!,
          bundleId: projectConfig.bundleId!,
          bundleVersion: versionInfo.buildNumber,
          bundleShortVersion: versionInfo.version,
        });
      } else if (authMethod === 'app-password' && appPasswordResult != null) {
        uploadResult = await uploadWithAltoolAppPassword({
          ipaPath: buildResult.ipaPath,
          email: appPasswordResult.email,
          password: appPasswordResult.password,
          appleId: projectConfig.appleId!,
          bundleId: projectConfig.bundleId!,
          bundleVersion: versionInfo.buildNumber,
          bundleShortVersion: versionInfo.version,
        });
      } else {
        uploadSpinner.fail('No credentials available for upload.');
        uploadDurationMs = Date.now() - uploadStart;
        finalUploadStatus = 'failed';
        uploadError = 'No credentials available for upload.';
        break;
      }
    } else {
      // fastlane
      if (keyResult == null) {
        uploadSpinner.fail('Fastlane upload requires API key authentication.');
        uploadDurationMs = Date.now() - uploadStart;
        finalUploadStatus = 'failed';
        uploadError = 'Fastlane upload requires API key authentication.';
        break;
      }
      uploadResult = await uploadWithFastlane({
        ipaPath: buildResult.ipaPath,
        keyId: keyResult.keyId,
        issuerId: keyResult.issuerId,
        keyPath: keyResult.keyPath,
      });
    }

    if (!uploadResult.success) {
      uploadSpinner.fail(String(L.ios.uploadFailed()));
      console.log(theme.error(uploadResult.error));

      // Actionable suggestion based on error type
      const errorType = uploadResult.errorType;
      let suggestion: string;
      if (errorType === 'signing') {
        suggestion = String(L.ios.errorSigning());
      } else if (errorType === 'network') {
        suggestion = String(L.ios.errorNetwork());
      } else if (errorType === 'auth') {
        suggestion = String(L.ios.errorAuth());
      } else {
        suggestion = String(L.ios.errorGeneric());
      }
      console.log(theme.hint(suggestion));
      console.log(theme.dim(String(L.ios.logSaved({ path: uploadResult.logPath }))));

      // Retry or cancel (per locked decision)
      const retryChoice = await select({
        message: String(L.ios.retryOrCancel()),
        choices: [
          { name: String(L.ios.retryChoice()), value: 'retry' as const },
          { name: String(L.ios.cancelChoice()), value: 'cancel' as const },
        ],
      });

      if (retryChoice === 'cancel') {
        process.stdout.write('\a'); // bell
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
        text: String(L.ios.uploadSuccess()),
      });
      uploadDone = true;
      uploadDurationMs = Date.now() - uploadStart;
      finalUploadStatus = 'success';

      // Step 10: Full upload success summary (per locked decision)
      console.log();
      console.log(`  ${String(L.ios.uploadVersion({ version: versionInfo.fullVersion }))}`);
      console.log(`  ${String(L.ios.uploadPlatform())}`);
      console.log(`  ${String(L.ios.uploadBuildTime({ time: buildResult.durationFormatted }))}`);
      console.log(`  ${String(L.ios.uploadUploadTime({ time: uploadResult.durationFormatted }))}`);
      console.log(`  ${String(L.ios.uploadIpaSize({ size: buildResult.ipaSizeFormatted }))}`);
      console.log(`  ${String(L.ios.uploadTestFlight())}`);
      console.log();

      // Write sync state after successful standalone deploy (SYNC-01 prerequisite)
      if (isSyncedDeploy && !dryRun) {
        if (!projectConfig.sync) projectConfig.sync = {};
        projectConfig.sync.ios = versionInfo.fullVersion;
        await saveProjectConfig(projectConfig);
      }

      // Terminal bell (per locked decision)
      process.stdout.write('\a');
    }
  }

  // Step 11: Cleanup temp .p8 key
  if (authMethod === 'api-key' && keyResult != null && keyResult.isTemp) {
    try {
      await cleanupTempKey(keyResult.keyPath);
    } catch {
      // Silently ignore cleanup errors
    }
  }

  return {
    platform: 'ios',
    buildStatus: 'success',
    uploadStatus: finalUploadStatus,
    buildDurationMs,
    uploadDurationMs,
    error: uploadError,
  };
}
