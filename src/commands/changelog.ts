import { Command } from 'commander';
import { getStartupContext } from '../startup.js';
import { theme } from '../ui/theme.js';
import { getL } from '../i18n/loader.js';
import { readPubspecVersion } from '../utils/pubspec.js';
import { generateAndWriteChangelog } from '../utils/changelog.js';
import type { ProjectConfig } from '../types/config.js';

export function makeChangelogCommand(): Command {
  const cmd = new Command('changelog');
  cmd.description('Generate changelog for the current version');
  cmd.option('--dry-run', 'Display changelog without writing file or copying to clipboard');

  cmd.action(async (options: { dryRun?: boolean }) => {
    const L = getL();
    const { projectConfig } = getStartupContext();
    if (!projectConfig) {
      console.error(theme.error('No project selected.'));
      process.exit(1);
    }

    const versionInfo = await readPubspecVersion(projectConfig.path);
    if (!versionInfo) {
      console.error(theme.error('Could not read version from pubspec.yaml.'));
      process.exit(1);
    }

    const result = await generateAndWriteChangelog({
      projectPath: projectConfig.path,
      appName: projectConfig.displayName,
      version: versionInfo.version,
      sinceSha: projectConfig.lastDeployedCommitSha,
      dryRun: options.dryRun ?? false,
    });

    const totalEntries =
      result.sections.breaking.length +
      result.sections.added.length +
      result.sections.fixed.length +
      result.sections.changed.length +
      result.sections.other.length;

    if (totalEntries === 0) {
      console.log(theme.dim(String(L.changelog.noCommits())));
      return;
    }

    if (options.dryRun) {
      console.log(theme.dim(String(L.changelog.dryRunPreview())));
      console.log(result.markdown);
    } else {
      console.log(theme.success(String(L.changelog.generated({ summary: result.summary }))));
      if (result.clipboardCopied) {
        console.log(theme.dim(String(L.changelog.copiedToClipboard())));
      } else {
        console.log(theme.dim(String(L.changelog.clipboardFailed())));
      }
      console.log(theme.dim(String(L.changelog.fileWritten({ path: result.filePath! }))));
    }
  });

  return cmd;
}

/**
 * Reusable changelog flow for TUI menu — receives projectConfig directly.
 * Always runs in non-dry-run mode.
 */
export async function runChangelogFlow(projectConfig: ProjectConfig): Promise<void> {
  const L = getL();

  const versionInfo = await readPubspecVersion(projectConfig.path);
  if (!versionInfo) {
    console.error(theme.error('Could not read version from pubspec.yaml.'));
    return;
  }

  const result = await generateAndWriteChangelog({
    projectPath: projectConfig.path,
    appName: projectConfig.displayName,
    version: versionInfo.version,
    sinceSha: projectConfig.lastDeployedCommitSha,
    dryRun: false,
  });

  const totalEntries =
    result.sections.breaking.length +
    result.sections.added.length +
    result.sections.fixed.length +
    result.sections.changed.length +
    result.sections.other.length;

  if (totalEntries === 0) {
    console.log(theme.dim(String(L.changelog.noCommits())));
    return;
  }

  console.log(theme.success(String(L.changelog.generated({ summary: result.summary }))));
  if (result.clipboardCopied) {
    console.log(theme.dim(String(L.changelog.copiedToClipboard())));
  } else {
    console.log(theme.dim(String(L.changelog.clipboardFailed())));
  }
  console.log(theme.dim(String(L.changelog.fileWritten({ path: result.filePath! }))));
}
