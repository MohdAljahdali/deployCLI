import { Command } from 'commander';
import { getStartupContext } from '../startup.js';
import { theme } from '../ui/theme.js';
import { runAndroidDeployFlow } from '../utils/deploy-android.js';
import type { PlayTrack } from '../utils/android-upload.js';

export function makeAndroidCommand(): Command {
  const cmd = new Command('android');
  cmd.description('Build and upload Android app to Google Play');
  cmd.option('--dry-run', 'Print commands without executing');
  cmd.option('--track <track>', 'Upload track: internal|alpha|beta|production', 'internal');
  cmd.action(async (options: { dryRun?: boolean; track?: string }) => {
    // Step 0: Get project context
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

    const result = await runAndroidDeployFlow({
      projectConfig,
      dryRun: options.dryRun ?? false,
      track,
    });

    if (result.userCancelled) {
      // User cancelled — exit silently
      return;
    }

    if (result.buildStatus === 'failed' || result.uploadStatus === 'failed') {
      process.exit(1);
    }
  });

  return cmd;
}
