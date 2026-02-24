import { Command } from 'commander';
import { confirm } from '@inquirer/prompts';
import { startup, getStartupContext } from './startup.js';
import { makeProjectsCommand } from './commands/projects.js';
import { makeConfigCommand } from './commands/config.js';
import { makeVersionCommand, runVersionFlow } from './commands/version.js';
import { makeChangelogCommand } from './commands/changelog.js';
import { makeIosCommand } from './commands/ios.js';
import { makeAndroidCommand } from './commands/android.js';
import { makeBetaCommand } from './commands/beta.js';
import { makeReleaseCommand } from './commands/release.js';
import { showMainMenu } from './ui/menu.js';
import { computeBumpResult, type BumpType } from './utils/version.js';
import { readPubspecVersion, writePubspecVersion } from './utils/pubspec.js';
import { saveProjectConfig } from './utils/config.js';
import { getL } from './i18n/loader.js';
import { theme } from './ui/theme.js';

const program = new Command();

program
  .name('flutter-deploy')
  .description('Deploy Flutter apps to App Store and Google Play')
  .version('0.1.0')
  .option('--project <name>', 'Use a specific project (skip selection prompt)')
  .option('--no-color', 'Disable colored output')
  .hook('preAction', async (thisCommand, actionCommand) => {
    await startup(thisCommand.opts(), actionCommand.name());
  });

// ---------------------------------------------------------------------------
// Bump shortcut factory
// ---------------------------------------------------------------------------

function makeBumpCommand(bumpType: BumpType | 'interactive'): Command {
  const name = bumpType === 'interactive' ? 'bump' : `bump-${bumpType}`;
  const desc = bumpType === 'interactive'
    ? 'Interactive version bump'
    : `Bump ${bumpType} version`;

  const cmd = new Command(name);
  cmd.description(desc);
  cmd.action(async () => {
    const { projectConfig } = getStartupContext();
    if (!projectConfig) {
      console.error(theme.error('No project selected.'));
      process.exit(1);
    }

    if (bumpType === 'interactive') {
      // Run the full interactive version flow (dashboard, bump selection, confirmation)
      await runVersionFlow(projectConfig);
      return;
    }

    // Non-interactive bump for bump-patch, bump-minor, bump-major
    const versionInfo = await readPubspecVersion(projectConfig.path);
    if (!versionInfo) {
      console.error(theme.error('Could not read version from pubspec.yaml.'));
      process.exit(1);
    }

    const lastPublishedIosBuild = projectConfig.lastPublishedIosBuildNumber ?? 0;
    const lastPublishedAndroidBuild = projectConfig.lastPublishedAndroidBuildNumber ?? 0;
    const maxPublished = Math.max(lastPublishedIosBuild, lastPublishedAndroidBuild);

    const newVersion = computeBumpResult(versionInfo.fullVersion, bumpType, maxPublished);
    console.log(`  ${versionInfo.fullVersion} -> ${theme.value(newVersion)}`);

    const doApply = await confirm({
      message: String(getL().version.confirmApply()),
      default: true,
    });

    if (!doApply) {
      console.log(theme.dim(String(getL().version.noBump())));
      return;
    }

    await writePubspecVersion(projectConfig.path, newVersion);
    projectConfig.lastBumpPreference = bumpType;
    await saveProjectConfig(projectConfig);

    console.log(
      theme.success(
        String(getL().version.versionUpdated({ from: versionInfo.fullVersion, to: newVersion }))
      )
    );
  });

  return cmd;
}

// ---------------------------------------------------------------------------
// Screenshots stub
// ---------------------------------------------------------------------------

function makeScreenshotsCommand(): Command {
  const cmd = new Command('screenshots');
  cmd.description('Capture app screenshots (coming soon)');
  cmd.action(async () => {
    const L = getL();
    console.log(theme.dim(String(L.deploy.screenshotsComingSoon())));
  });
  return cmd;
}

// ---------------------------------------------------------------------------
// Register commands (order per plan spec)
// ---------------------------------------------------------------------------

// 1. projects
program.addCommand(makeProjectsCommand());
// 2. config
program.addCommand(makeConfigCommand());
// 3. version
program.addCommand(makeVersionCommand());
// 4. ios
program.addCommand(makeIosCommand());
// 5. android
program.addCommand(makeAndroidCommand());
// 6. beta
program.addCommand(makeBetaCommand());
// 7. release
program.addCommand(makeReleaseCommand());
// 8. screenshots
program.addCommand(makeScreenshotsCommand());
// 9. changelog
program.addCommand(makeChangelogCommand());
// 10. bump (interactive)
program.addCommand(makeBumpCommand('interactive'));
// 11. bump-patch
program.addCommand(makeBumpCommand('patch'));
// 12. bump-minor
program.addCommand(makeBumpCommand('minor'));
// 13. bump-major
program.addCommand(makeBumpCommand('major'));

// ---------------------------------------------------------------------------
// 13. Default menu command (isDefault:true — triggered with no args)
// ---------------------------------------------------------------------------

program
  .command('menu', { isDefault: true, hidden: true })
  .description('Interactive TUI menu')
  .action(async () => {
    const { projectConfig } = getStartupContext();
    if (!projectConfig) {
      console.error('No project selected. Run: flutter-deploy projects add');
      process.exit(1);
    }
    await showMainMenu(projectConfig);
  });

await program.parseAsync(process.argv);
