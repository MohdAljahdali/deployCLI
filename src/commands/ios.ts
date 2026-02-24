import { Command } from 'commander';
import { select, input, confirm } from '@inquirer/prompts';
import * as fs from 'fs-extra';
import { getStartupContext } from '../startup.js';
import { getL } from '../i18n/loader.js';
import { theme } from '../ui/theme.js';
import { readPubspecVersion } from '../utils/pubspec.js';
import { saveProjectConfig } from '../utils/config.js';
import {
  resolveApiKey,
  validateCredentials,
  validateAppPassword,
  resolveAppSpecificPassword,
  cleanupTempKey,
  type ApiKeyResult,
  type AppPasswordResult,
} from '../utils/api-key.js';
import { runIosBuild, type BuildResult } from '../utils/ios-build.js';
import {
  uploadWithAltool,
  uploadWithAltoolAppPassword,
  uploadWithFastlane,
  checkFastlaneInstalled,
} from '../utils/ios-upload.js';
import ora from 'ora';

export function makeIosCommand(): Command {
  const cmd = new Command('ios');
  cmd.description('Build and upload iOS app to TestFlight');
  cmd.option('--dry-run', 'Print commands without executing');
  cmd.action(async (options: { dryRun?: boolean }) => {
    const L = getL();

    // Step 0: Get project context
    const { projectConfig } = getStartupContext();
    if (!projectConfig) {
      console.error(theme.error('No project selected.'));
      process.exit(1);
    }

    // Step 1: Prompt for missing iOS config fields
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

    // Step 2: Select authentication method
    const authMethod = await select({
      message: String(L.ios.authMethodTitle()),
      choices: [
        { name: String(L.ios.authMethodApiKey()), value: 'api-key' as const },
        { name: String(L.ios.authMethodAppPassword()), value: 'app-password' as const },
      ],
    });

    // Step 3: Resolve and validate credentials (BEFORE build — per locked decision)
    let keyResult: ApiKeyResult | null = null;
    let appPasswordResult: AppPasswordResult | null = null;

    if (authMethod === 'api-key') {
      let resolution = await resolveApiKey(projectConfig, projectConfig.path);

      if (!resolution.found) {
        if (resolution.reason === 'missing-credentials') {
          console.error(theme.error('API key credentials not configured. Set APP_STORE_KEY_ID and APP_STORE_ISSUER_ID environment variables, or configure them in project settings.'));
          process.exit(1);
        }

        // reason === 'not-found': prompt for .p8 path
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
        console.error(theme.error('Could not resolve API key. Please check your configuration.'));
        process.exit(1);
      }

      keyResult = resolution;

      // Validate credentials
      if (options.dryRun) {
        console.log(`[DRY-RUN] xcrun altool --list-providers --apiKey ${keyResult.keyId} --apiIssuer ${keyResult.issuerId}`);
      } else {
        const validation = await validateCredentials(keyResult.keyId, keyResult.issuerId);
        if (!validation.valid) {
          console.error(theme.error(String(L.ios.credentialInvalid({ error: validation.error ?? 'unknown' }))));
          if (keyResult.isTemp) {
            await cleanupTempKey(keyResult.keyPath);
          }
          process.exit(1);
        }
        console.log(theme.success(String(L.ios.credentialValid())));
      }
    } else {
      // app-password auth
      const resolution = resolveAppSpecificPassword(projectConfig);

      if (!resolution.found) {
        console.error(theme.error(String(L.ios.appPasswordMissing())));
        console.log(theme.hint(String(L.ios.appPasswordInstructions())));
        process.exit(1);
      }

      appPasswordResult = resolution;

      // Validate app password credentials
      if (options.dryRun) {
        console.log(`[DRY-RUN] xcrun altool --list-providers -u ${appPasswordResult.email} -p <password>`);
      } else {
        const validation = await validateAppPassword(appPasswordResult.email, appPasswordResult.password);
        if (!validation.valid) {
          console.error(theme.error(String(L.ios.credentialInvalid({ error: validation.error ?? 'unknown' }))));
          process.exit(1);
        }
        console.log(theme.success(String(L.ios.credentialValid())));
      }
    }

    // Step 4: Pre-build confirmation
    const versionInfo = await readPubspecVersion(projectConfig.path);
    if (!versionInfo) {
      console.error(theme.error('Could not read version from pubspec.yaml.'));
      process.exit(1);
    }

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
      return;
    }

    // Step 5: Build IPA
    let buildResult: BuildResult;

    if (options.dryRun) {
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
        process.exit(1);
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

    // Step 6: Upload confirmation gate (per locked decision — upload sends to App Store)
    const doUpload = await confirm({
      message: String(L.ios.confirmUpload()),
      default: true,
    });
    if (!doUpload) {
      return;
    }

    // Step 7: Select upload method (per locked decision — user chooses each time)
    const uploadMethod = await select({
      message: String(L.ios.uploadMethodTitle()),
      choices: [
        { name: String(L.ios.uploadMethodAltool()), value: 'altool' as const },
        { name: String(L.ios.uploadMethodFastlane()), value: 'fastlane' as const },
      ],
    });

    // Step 8: Fastlane installation check (per locked decision — no fallback)
    if (uploadMethod === 'fastlane') {
      if (!options.dryRun) {
        const fastlaneInstalled = await checkFastlaneInstalled();
        if (!fastlaneInstalled) {
          console.error(theme.error(String(L.ios.fastlaneNotInstalled())));
          console.log(theme.hint(String(L.ios.fastlaneInstallInstructions())));
          process.exit(1);
        }
      }
    }

    // Step 9: Run upload (with retry loop per locked decision)
    let uploadDone = false;
    while (!uploadDone) {
      // dry-run handling
      if (options.dryRun) {
        if (uploadMethod === 'altool') {
          console.log(String(L.ios.dryRunUpload({ path: buildResult.ipaPath })));
        } else {
          console.log(String(L.ios.dryRunFastlane({ path: buildResult.ipaPath })));
        }
        uploadDone = true;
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
          process.exit(1);
        }
      } else {
        // fastlane
        if (keyResult == null) {
          uploadSpinner.fail('Fastlane upload requires API key authentication.');
          process.exit(1);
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
          return;
        }
        // retry: loop continues
      } else {
        uploadSpinner.stopAndPersist({
          symbol: theme.success('✓'),
          text: String(L.ios.uploadSuccess()),
        });
        uploadDone = true;

        // Step 10: Full upload success summary (per locked decision)
        console.log();
        console.log(`  ${String(L.ios.uploadVersion({ version: versionInfo.fullVersion }))}`);
        console.log(`  ${String(L.ios.uploadPlatform())}`);
        console.log(`  ${String(L.ios.uploadBuildTime({ time: buildResult.durationFormatted }))}`);
        console.log(`  ${String(L.ios.uploadUploadTime({ time: uploadResult.durationFormatted }))}`);
        console.log(`  ${String(L.ios.uploadIpaSize({ size: buildResult.ipaSizeFormatted }))}`);
        console.log(`  ${String(L.ios.uploadTestFlight())}`);
        console.log();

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
  });

  return cmd;
}
