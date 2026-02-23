import { Command } from 'commander';
import { loadGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { initLocale, getL } from '../i18n/loader.js';
import { theme } from '../ui/theme.js';

export function makeConfigCommand(): Command {
  const config = new Command('config');
  config.description('Manage CLI configuration');

  config
    .option('--lang <code>', 'Switch language (en | ar)')
    .action(async (opts: { lang?: string }) => {
      if (opts.lang) {
        const lang = opts.lang.toLowerCase();
        if (lang !== 'en' && lang !== 'ar') {
          console.error(
            theme.error(
              `Invalid language code '${opts.lang}'. Valid options: en, ar`
            )
          );
          process.exit(1);
        }

        const globalCfg = await loadGlobalConfig();
        globalCfg.language = lang as 'en' | 'ar';
        await saveGlobalConfig(globalCfg);
        initLocale(lang as 'en' | 'ar');

        const langName = lang === 'ar' ? 'العربية' : 'English';
        console.log(
          theme.success(
            String(getL().languageSwitched({ language: langName }))
          )
        );
      } else {
        // Show current config values
        const globalCfg = await loadGlobalConfig();
        console.log(theme.title('Current Configuration'));
        console.log(
          theme.dim('  language: ') + theme.value(globalCfg.language)
        );
      }
    });

  return config;
}
