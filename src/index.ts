import { Command } from 'commander';
import { startup } from './startup.js';
import { makeProjectsCommand } from './commands/projects.js';
import { makeConfigCommand } from './commands/config.js';
import { makeVersionCommand } from './commands/version.js';
import { makeIosCommand } from './commands/ios.js';
import { makeAndroidCommand } from './commands/android.js';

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

// Register commands
program.addCommand(makeProjectsCommand());
program.addCommand(makeConfigCommand());
program.addCommand(makeVersionCommand());
program.addCommand(makeIosCommand());
program.addCommand(makeAndroidCommand());

// Default action (no subcommand): placeholder for Phase 5 TUI menu
program
  .command('menu', { isDefault: true, hidden: true })
  .description('Interactive menu (coming in Phase 5)')
  .action(async () => {
    const { getL } = await import('./i18n/loader.js');
    console.log(String(getL().headerTitle()) + ' — interactive menu coming soon');
  });

await program.parseAsync(process.argv);
