import { select, Separator } from '@inquirer/prompts';
import type { ProjectConfig } from '../types/config.js';
import { getL, initLocale } from '../i18n/loader.js';
import { theme } from './theme.js';
import { runCombinedDeployFlow } from '../utils/deploy-orchestrator.js';
import { assertMacOS } from '../utils/platform.js';
import { runVersionFlow } from '../commands/version.js';
import { runChangelogFlow } from '../commands/changelog.js';
import { runScreenshotsFlow } from '../commands/screenshots.js';
import {
  promptAddProject,
  promptSelectProject,
  promptEditProject,
} from './prompts.js';
import {
  saveProjectConfig,
  deleteProjectConfig,
  loadProjectConfig,
  listProjectNames,
  saveGlobalConfig,
} from '../utils/config.js';

type MainMenuChoice =
  | 'beta'
  | 'beta-ios'
  | 'beta-android'
  | 'release'
  | 'release-ios'
  | 'release-android'
  | 'version'
  | 'changelog'
  | 'screenshots'
  | 'projects'
  | 'language'
  | 'exit';

export async function showMainMenu(projectConfig: ProjectConfig): Promise<void> {
  let currentConfig = projectConfig;
  while (true) {
    // Reload config from disk each iteration to pick up edits made during this session
    try {
      currentConfig = await loadProjectConfig(currentConfig.name);
    } catch {
      // keep currentConfig as-is if reload fails
    }

    const L = getL(); // fresh reference each iteration for language toggle support

    const choice = await select<MainMenuChoice>({
      message: String(L.deploy.menuTitle()),
      choices: [
        new Separator(String(L.deploy.groupDeploy())),
        { name: String(L.deploy.betaDeploy()), value: 'beta' as const },
        { name: String(L.deploy.betaDeployIos()), value: 'beta-ios' as const },
        { name: String(L.deploy.betaDeployAndroid()), value: 'beta-android' as const },
        { name: String(L.deploy.releaseDeploy()), value: 'release' as const },
        { name: String(L.deploy.releaseDeployIos()), value: 'release-ios' as const },
        { name: String(L.deploy.releaseDeployAndroid()), value: 'release-android' as const },
        new Separator(String(L.deploy.groupTools())),
        { name: String(L.version.title()), value: 'version' as const },
        { name: String(L.changelog.title()), value: 'changelog' as const },
        { name: String(L.deploy.screenshotsMenu()), value: 'screenshots' as const },
        new Separator(String(L.deploy.groupSettings())),
        { name: String(L.projects.title()), value: 'projects' as const },
        { name: String(L.deploy.languageMenu()), value: 'language' as const },
        { name: String(L.deploy.exitMenu()), value: 'exit' as const },
      ],
      loop: false,
    });

    if (choice === 'exit') {
      process.exit(0);
    }

    await handleMenuChoice(choice, currentConfig);
    // Loop continues — returns to menu automatically per locked decision
  }
}

async function handleMenuChoice(
  choice: Exclude<MainMenuChoice, 'exit'>,
  projectConfig: ProjectConfig
): Promise<void> {
  try {
    switch (choice) {
      case 'beta': {
        assertMacOS(); // FIX-03: iOS included
        await runCombinedDeployFlow({
          projectConfig,
          mode: 'beta',
          dryRun: false,
          platforms: ['ios', 'android'],
          versionBump: 'keep',
        });
        break;
      }

      case 'beta-ios': {
        assertMacOS(); // FIX-03: iOS-only
        await runCombinedDeployFlow({
          projectConfig,
          mode: 'beta',
          dryRun: false,
          platforms: ['ios'],
          versionBump: 'keep',
        });
        break;
      }

      case 'beta-android': {
        await runCombinedDeployFlow({
          projectConfig,
          mode: 'beta',
          dryRun: false,
          platforms: ['android'],
          versionBump: 'keep',
        });
        break;
      }

      case 'release': {
        assertMacOS(); // FIX-03: iOS included
        await runCombinedDeployFlow({
          projectConfig,
          mode: 'release',
          dryRun: false,
          platforms: ['ios', 'android'],
          versionBump: 'keep',
        });
        break;
      }

      case 'release-ios': {
        assertMacOS(); // FIX-03: iOS-only
        await runCombinedDeployFlow({
          projectConfig,
          mode: 'release',
          dryRun: false,
          platforms: ['ios'],
          versionBump: 'keep',
        });
        break;
      }

      case 'release-android': {
        await runCombinedDeployFlow({
          projectConfig,
          mode: 'release',
          dryRun: false,
          platforms: ['android'],
          versionBump: 'keep',
        });
        break;
      }

      case 'version': {
        await runVersionFlow(projectConfig);
        break;
      }

      case 'changelog': {
        await runChangelogFlow(projectConfig);
        break;
      }

      case 'screenshots': {
        await runScreenshotsFlow(projectConfig);
        break;
      }

      case 'projects': {
        await handleProjectsSubMenu();
        break;
      }

      case 'language': {
        await handleLanguageToggle();
        break;
      }
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(theme.error(message));
    // Continue — menu loop re-displays
  }
}

async function handleProjectsSubMenu(): Promise<void> {
  const L = getL();

  const action = await select<'add' | 'edit' | 'list' | 'remove' | 'back'>({
    message: String(L.projects.title()),
    choices: [
      { name: String(L.projects.add()), value: 'add' as const },
      { name: String(L.projects.edit()), value: 'edit' as const },
      { name: String(L.projects.list()), value: 'list' as const },
      { name: String(L.projects.remove()), value: 'remove' as const },
      { name: String(L.projects.back()), value: 'back' as const },
    ],
  });

  if (action === 'back') {
    return;
  }

  if (action === 'add') {
    const { displayName, name, path: projectPath } = await promptAddProject();
    const config: ProjectConfig = {
      name,
      displayName,
      path: projectPath,
      screenshotScreens: [],
      iosUploader: 'altool',
    };
    await saveProjectConfig(config);
    console.log(theme.success(String(L.projectAdded({ name: displayName }))));
    return;
  }

  if (action === 'edit') {
    const names = await listProjectNames();
    if (names.length === 0) {
      console.log(String(L.noProjects()));
      return;
    }

    const projectInfos = await Promise.all(
      names.map(async (n) => {
        try {
          const config = await loadProjectConfig(n);
          return { name: n, displayName: config.displayName };
        } catch {
          return { name: n, displayName: n };
        }
      })
    );

    const selectedName = await promptSelectProject(projectInfos);
    const config = await loadProjectConfig(selectedName);
    const updates = await promptEditProject(config);
    const updatedConfig = { ...config, ...updates };
    await saveProjectConfig(updatedConfig);
    console.log(theme.success(String(L.configSaved())));
    return;
  }

  if (action === 'list') {
    const names = await listProjectNames();
    if (names.length === 0) {
      console.log(String(L.noProjects()));
      return;
    }
    console.log(theme.title(String(L.projects.title())));
    for (const n of names) {
      try {
        const config = await loadProjectConfig(n);
        console.log(theme.primary(config.displayName) + theme.dim(` (${n})`));
      } catch {
        console.log(theme.dim(n + ' (error loading config)'));
      }
    }
    return;
  }

  if (action === 'remove') {
    const names = await listProjectNames();
    if (names.length === 0) {
      console.log(String(L.noProjects()));
      return;
    }

    const projectInfos = await Promise.all(
      names.map(async (n) => {
        try {
          const config = await loadProjectConfig(n);
          return { name: n, displayName: config.displayName };
        } catch {
          return { name: n, displayName: n };
        }
      })
    );

    const selectedName = await promptSelectProject(projectInfos);
    const { confirm } = await import('@inquirer/prompts');
    const confirmed = await confirm({
      message: String(L.confirmDelete({ name: selectedName })),
      default: false,
    });

    if (confirmed) {
      await deleteProjectConfig(selectedName);
      console.log(theme.success(String(L.projectDeleted({ name: selectedName }))));
    } else {
      console.log(theme.dim('Cancelled.'));
    }
    return;
  }
}

async function handleLanguageToggle(): Promise<void> {
  const L = getL();

  const chosen = await select<'en' | 'ar'>({
    message: String(L.selectLanguage()),
    choices: [
      { name: 'English', value: 'en' as const },
      { name: 'العربية', value: 'ar' as const },
    ],
  });

  await saveGlobalConfig({ language: chosen });
  initLocale(chosen);

  // Get fresh L after locale update
  const LNew = getL();
  console.log(theme.success(String(LNew.languageSwitched({ language: chosen }))));
  // Next while(true) iteration calls getL() fresh, so menu renders in new language
}
