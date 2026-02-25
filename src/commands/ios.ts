import { Command } from 'commander';
import { getStartupContext } from '../startup.js';
import { theme } from '../ui/theme.js';
import { runIosDeployFlow } from '../utils/deploy-ios.js';
import { assertMacOS } from '../utils/platform.js';

export function makeIosCommand(): Command {
  const cmd = new Command('ios');
  cmd.description('Build and upload iOS app to TestFlight');
  cmd.option('--dry-run', 'Print commands without executing');
  cmd.action(async (options: { dryRun?: boolean }) => {
    assertMacOS(); // FIX-03: exit immediately on non-macOS
    // Step 0: Get project context
    const { projectConfig } = getStartupContext();
    if (!projectConfig) {
      console.error(theme.error('No project selected.'));
      process.exit(1);
    }

    const result = await runIosDeployFlow({
      projectConfig,
      dryRun: options.dryRun ?? false,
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
