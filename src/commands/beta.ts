import { Command } from 'commander';
import { getStartupContext } from '../startup.js';
import { theme } from '../ui/theme.js';
import { runCombinedDeployFlow } from '../utils/deploy-orchestrator.js';
import { assertMacOS } from '../utils/platform.js';

export function makeBetaCommand(): Command {
  const cmd = new Command('beta');
  cmd.description('Deploy to TestFlight and Google Play internal track');
  cmd.option('--dry-run', 'Print commands without executing');
  cmd.option('--platform <platform>', 'Target platform: ios|android|all', 'all');
  cmd.option('--version <bump>', 'Version bump: patch|minor|major|keep|X.Y.Z', 'keep');
  cmd.action(async (options: { dryRun?: boolean; platform?: string; version?: string }) => {
    const { projectConfig } = getStartupContext();
    if (!projectConfig) {
      console.error(theme.error('No project selected.'));
      process.exit(1);
    }

    // Parse --platform flag into platforms array
    const platformFlag = options.platform ?? 'all';
    let platforms: ('ios' | 'android')[];
    if (platformFlag === 'ios') {
      platforms = ['ios'];
    } else if (platformFlag === 'android') {
      platforms = ['android'];
    } else {
      platforms = ['ios', 'android'];
    }

    // FIX-03: Guard iOS on non-macOS — must be after platforms is built
    // so --platform android works normally on Linux/Windows
    if (platforms.includes('ios')) {
      assertMacOS();
    }

    await runCombinedDeployFlow({
      projectConfig,
      mode: 'beta',
      dryRun: options.dryRun ?? false,
      platforms,
      versionBump: options.version ?? 'keep',
    });
  });

  return cmd;
}
