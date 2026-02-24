import { Command } from 'commander';
import { select, input, confirm } from '@inquirer/prompts';
import * as path from 'path';
import { getStartupContext } from '../startup.js';
import { getL } from '../i18n/loader.js';
import { theme } from '../ui/theme.js';
import { readPubspecVersion, writePubspecVersion } from '../utils/pubspec.js';
import {
  computeBumpResult,
  validateCustomVersion,
  getProtectedBuildNumber,
  type BumpType,
} from '../utils/version.js';
import { analyzeCommits, getCommitCount } from '../utils/git.js';
import { saveProjectConfig } from '../utils/config.js';

type BumpChoice = BumpType | 'custom';

/**
 * Format a deploy date as "X days ago (Mon DD)" for the version dashboard.
 */
function formatDeployDate(isoDate: string): string {
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  const diff = now - then;

  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  let relativePart: string;
  if (minutes < 60) {
    relativePart = 'just now';
  } else if (hours < 24) {
    relativePart = `${hours}h ago`;
  } else if (days === 1) {
    relativePart = '1 day ago';
  } else {
    relativePart = `${days} days ago`;
  }

  const absolutePart = new Date(isoDate).toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
  });

  return `${relativePart} (${absolutePart})`;
}

export function makeVersionCommand(): Command {
  const cmd = new Command('version');
  cmd.description('View and bump the app version');

  cmd.action(async () => {
    const L = getL();

    // Step 0: Get project context
    const { projectConfig } = getStartupContext();
    if (!projectConfig) {
      console.error(theme.error('No project selected.'));
      process.exit(1);
    }

    // Step 1: Read current version
    const versionInfo = await readPubspecVersion(projectConfig.path);
    if (!versionInfo) {
      console.error(theme.error('Could not read version from pubspec.yaml.'));
      process.exit(1);
    }

    const currentFullVersion = versionInfo.fullVersion;
    const currentSemver = versionInfo.version;
    const currentBuild = parseInt(versionInfo.buildNumber, 10);

    // Step 2: Gather published version info from config
    const lastPublishedVersion = projectConfig.lastPublishedVersion ?? null;
    const lastPublishedIosBuild = projectConfig.lastPublishedIosBuildNumber ?? 0;
    const lastPublishedAndroidBuild = projectConfig.lastPublishedAndroidBuildNumber ?? 0;
    const hasPublishedBuild = lastPublishedIosBuild > 0 || lastPublishedAndroidBuild > 0;

    // Step 3: Get git info
    const [commitCount, analysis] = await Promise.all([
      getCommitCount(projectConfig.path, projectConfig.lastDeployedCommitSha),
      analyzeCommits(projectConfig.path, projectConfig.lastDeployedCommitSha),
    ]);

    // Step 4: Display version dashboard
    const COL = 14; // label column width
    const currentLabel = String(L.version.currentLabel()).padEnd(COL);
    const publishedLabel = String(L.version.publishedLabel()).padEnd(COL);
    const commitsLabel = String(L.version.commitsLabel()).padEnd(COL);
    const lastDeployLabel = String(L.version.lastDeployLabel()).padEnd(COL);
    const fileLabel = String(L.version.fileLabel()).padEnd(COL);

    console.log();
    console.log(`  ${currentLabel}${theme.value(currentFullVersion)}`);

    if (lastPublishedVersion) {
      const publishedStr = String(
        L.version.publishedDetail({
          version: lastPublishedVersion,
          ios: String(lastPublishedIosBuild),
          android: String(lastPublishedAndroidBuild),
        })
      );
      console.log(`  ${publishedLabel}${theme.dim(publishedStr)}`);
    } else {
      console.log(`  ${publishedLabel}${theme.dim(String(L.version.noPublished()))}`);
    }

    const commitsSinceStr = String(L.version.commitsSince({ count: commitCount }));
    console.log(`  ${commitsLabel}${theme.dim(commitsSinceStr)}`);

    const lastDeployValue = projectConfig.lastDeployedAt
      ? formatDeployDate(projectConfig.lastDeployedAt)
      : String(L.version.never());
    console.log(`  ${lastDeployLabel}${theme.dim(lastDeployValue)}`);

    const pubspecPath = path.join(projectConfig.path, 'pubspec.yaml');
    console.log(`  ${fileLabel}${theme.hint(pubspecPath)}`);
    console.log();

    // Show commit analysis info
    if (analysis.suggested) {
      const analysisStr = String(
        L.version.commitAnalysis({
          feats: analysis.featCount,
          fixes: analysis.fixCount,
          suggested: analysis.suggested,
        })
      );
      console.log(`  ${theme.dim(analysisStr)}`);
    } else {
      console.log(`  ${theme.dim(String(L.version.noConventional()))}`);
    }
    console.log();

    // Step 5: Ask "Bump version? (Y/n)"
    const doBump = await confirm({
      message: String(L.version.bumpQuestion()),
      default: true,
    });

    if (!doBump) {
      console.log(theme.dim(String(L.version.noBump())));
      return;
    }

    // Step 6: Build number protection check (BEFORE showing bump list)
    const { hasConflict, maxPublished } = getProtectedBuildNumber(
      currentBuild,
      lastPublishedIosBuild,
      lastPublishedAndroidBuild
    );

    let effectiveLastPublished: number;

    if (!hasPublishedBuild) {
      console.log(theme.dim(String(L.version.buildNoProtection())));
      effectiveLastPublished = 0;
    } else if (hasConflict) {
      console.log(theme.warning(String(L.version.buildConflictWarning())));
      console.log(
        String(
          L.version.buildConflictDetail({
            build: maxPublished,
            ios: lastPublishedIosBuild,
            android: lastPublishedAndroidBuild,
          })
        )
      );
      const doCorrect = await confirm({
        message: String(L.version.buildConflictConfirm()),
        default: true,
      });
      effectiveLastPublished = doCorrect ? maxPublished : 0;
    } else {
      // hasPublishedBuild && !hasConflict — protection active, no conflict
      effectiveLastPublished = maxPublished;
    }

    // Step 7: Compute bump results for all options
    // IMPORTANT: pass maxPublished (raw) not protectedBuild (which already has +1 applied)
    const buildResult = computeBumpResult(currentFullVersion, 'build', effectiveLastPublished);
    const patchResult = computeBumpResult(currentFullVersion, 'patch', effectiveLastPublished);
    const minorResult = computeBumpResult(currentFullVersion, 'minor', effectiveLastPublished);
    const majorResult = computeBumpResult(currentFullVersion, 'major', effectiveLastPublished);

    // Step 8: Build and show bump selection list
    const lastUsedLabel = ` ${String(L.version.lastUsed())}`;
    const suggestedLabel = ` ${String(L.version.suggested())}`;

    const makeLabel = (type: BumpType, result: string): string => {
      let label = `${type.padEnd(7)} ${currentFullVersion} → ${result}`;
      if (projectConfig.lastBumpPreference === type) {
        label += lastUsedLabel;
      }
      if (analysis.suggested === type) {
        label += suggestedLabel;
      }
      return label;
    };

    const selectedChoice = await select<BumpChoice>({
      message: String(L.version.bumpTitle()),
      default: projectConfig.lastBumpPreference ?? 'patch',
      choices: [
        { name: makeLabel('build', buildResult), value: 'build' },
        { name: makeLabel('patch', patchResult), value: 'patch' },
        { name: makeLabel('minor', minorResult), value: 'minor' },
        { name: makeLabel('major', majorResult), value: 'major' },
        { name: 'custom  (enter manually)', value: 'custom' },
      ],
    });

    // Step 9: Handle custom version input
    let newFullVersion: string;
    let selectedBumpType: BumpChoice = selectedChoice;

    if (selectedChoice === 'custom') {
      const customInput = await input({
        message: String(L.version.customPrompt()),
        validate: (v) => validateCustomVersion(v, currentSemver),
      });
      const customBuild = Math.max(currentBuild, effectiveLastPublished) + 1;
      newFullVersion = `${customInput}+${customBuild}`;
    } else {
      const resultMap: Record<BumpType, string> = {
        build: buildResult,
        patch: patchResult,
        minor: minorResult,
        major: majorResult,
      };
      newFullVersion = resultMap[selectedChoice];
    }

    // Step 10: Confirmation screen
    console.log();
    const typeLabel = String(L.version.confirmType()).padEnd(10);
    const currentLbl = String(L.version.confirmCurrent()).padEnd(10);
    const newLbl = String(L.version.confirmNew()).padEnd(10);

    const displayType = selectedChoice === 'custom' ? 'custom' : selectedChoice;
    console.log(`  ${typeLabel}${displayType}`);
    console.log(`  ${currentLbl}${currentFullVersion}`);
    console.log(`  ${newLbl}${theme.value(newFullVersion)}`);
    console.log();

    // Show warning if selected bump type is lower than suggested (informational only, does not block)
    if (
      analysis.suggested &&
      selectedChoice !== 'custom' &&
      selectedChoice !== analysis.suggested
    ) {
      const bumpOrder: BumpChoice[] = ['build', 'patch', 'minor', 'major', 'custom'];
      const selectedIdx = bumpOrder.indexOf(selectedChoice);
      const suggestedIdx = bumpOrder.indexOf(analysis.suggested);
      if (selectedIdx < suggestedIdx) {
        console.log(
          theme.warning(
            String(L.version.warningLower({ suggested: analysis.suggested }))
          )
        );
        console.log();
      }
    }

    const doApply = await confirm({
      message: String(L.version.confirmApply()),
      default: true,
    });

    if (!doApply) {
      console.log(theme.dim(String(L.version.noBump())));
      return;
    }

    // Step 11: Write to pubspec.yaml
    await writePubspecVersion(projectConfig.path, newFullVersion);

    // Step 12: Save last bump preference to config (not 'custom')
    if (selectedChoice !== 'custom') {
      projectConfig.lastBumpPreference = selectedChoice as BumpType;
      await saveProjectConfig(projectConfig);
    }

    // Step 13: Success message
    console.log(
      theme.success(
        String(L.version.versionUpdated({ from: currentFullVersion, to: newFullVersion }))
      )
    );
  });

  return cmd;
}
