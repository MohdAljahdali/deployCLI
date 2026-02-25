import chalk from 'chalk';
import fs from 'fs-extra';
import * as path from 'path';
import {
  loadGlobalConfig,
  saveGlobalConfig,
  loadProjectConfig,
  listProjectNames,
  saveProjectConfig,
  GLOBAL_CONFIG_PATH,
} from './utils/config.js';
import { initLocale, getL } from './i18n/loader.js';
import {
  runPrerequisiteChecks,
  hasMandatoryFailures,
} from './utils/checks.js';
import { showHeader } from './ui/header.js';
import { showStatusTable } from './ui/table.js';
import {
  promptLanguage,
  promptSelectProject,
  promptAddProject,
} from './ui/prompts.js';
import { readPubspecVersion } from './utils/pubspec.js';
import { theme } from './ui/theme.js';
import type { ProjectConfig } from './types/config.js';
import type { CheckResult } from './types/checks.js';
import { input } from '@inquirer/prompts';
import * as os from 'os';

export interface StartupContext {
  projectName?: string;
  projectConfig?: ProjectConfig;
  isFirstRun: boolean;
  checkResults: CheckResult[];
}

let _startupContext: StartupContext = {
  isFirstRun: false,
  checkResults: [],
};

export function getStartupContext(): StartupContext {
  return _startupContext;
}

export async function startup(
  opts: { project?: string; color?: boolean },
  actionCommandName?: string
): Promise<void> {
  // Step 1 — Color
  if (opts.color === false) {
    chalk.level = 0;
  }

  // Step 2 — Locale
  const global = await loadGlobalConfig();
  initLocale(global.language ?? 'en');

  // Step 3 — First-run detection
  const isFirstRun = !(await fs.pathExists(GLOBAL_CONFIG_PATH));
  if (isFirstRun) {
    await runFirstRunWizard();
    return;
  }

  // Step 4 — Header
  if (opts.project) {
    // Try to load requested project for header display (best-effort)
    try {
      const names = await listProjectNames();
      const matched = names.find(
        (n) => n.toLowerCase() === opts.project!.toLowerCase()
      );
      if (matched) {
        const config = await loadProjectConfig(matched);
        const versionInfo = await readPubspecVersion(config.path);
        showHeader(config.displayName, versionInfo?.version);
      } else {
        showHeader();
      }
    } catch {
      showHeader();
    }
  } else {
    showHeader();
  }

  // Step 5 — Prerequisite checks
  const results = await runPrerequisiteChecks();
  showStatusTable(results);

  if (hasMandatoryFailures(results)) {
    for (const result of results) {
      if (result.status === 'fail') {
        console.error(
          theme.error(String(getL().checks.mandatoryMissing({ tool: result.tool })))
        );
      }
    }
    process.exit(1);
  }

  // Step 6 — Project selection
  await selectOrResolveProject(opts.project, actionCommandName);
  _startupContext = { ..._startupContext, checkResults: results };
}

async function runFirstRunWizard(): Promise<void> {
  // Welcome
  console.log(String(getL().firstRun.welcome()));

  // Prompt language
  const lang = await promptLanguage();
  await saveGlobalConfig({ language: lang });
  initLocale(lang);

  // Prompt to add first project
  console.log(theme.primary(String(getL().addFirstProject())));
  const { displayName, name, path: projectPath } = await promptAddProject();

  const versionInfo = await readPubspecVersion(projectPath);

  const config: ProjectConfig = {
    name,
    displayName,
    path: projectPath,
    screenshotScreens: [],
    iosUploader: 'altool',
  };
  await saveProjectConfig(config);

  // Run prerequisite checks and show status
  const results = await runPrerequisiteChecks();
  showStatusTable(results);

  // Show header with new project
  showHeader(displayName, versionInfo?.version);

  console.log(theme.success(String(getL().firstRun.setupComplete())));

  _startupContext = {
    projectName: name,
    projectConfig: config,
    isFirstRun: true,
    checkResults: results,
  };
}

async function selectOrResolveProject(
  projectFlag?: string,
  actionCommandName?: string
): Promise<void> {
  // CRITICAL bypass: projects add doesn't need an existing project
  if (actionCommandName === 'add') {
    _startupContext = { ..._startupContext, isFirstRun: false };
    return;
  }

  const names = await listProjectNames();

  if (names.length === 0) {
    console.log(String(getL().noProjects()));
    console.log(String(getL().addProjectHint()));
    process.exit(1);
  }

  let selectedName: string;

  if (projectFlag) {
    // Case-insensitive match
    const matched = names.find(
      (n) => n.toLowerCase() === projectFlag.toLowerCase()
    );
    if (!matched) {
      console.error(
        theme.error(String(getL().projectNotFound({ name: projectFlag })))
      );
      console.log(String(getL().addProjectHint()));
      for (const n of names) {
        console.log(theme.dim('  - ' + n));
      }
      process.exit(1);
    }
    selectedName = matched;
  } else {
    // Build project info list for display
    const projectInfos: Array<{
      name: string;
      displayName: string;
      version?: string;
      lastDeployedAt?: string;
    }> = [];

    for (const n of names) {
      try {
        const config = await loadProjectConfig(n);
        const versionInfo = await readPubspecVersion(config.path);
        projectInfos.push({
          name: n,
          displayName: config.displayName,
          version: versionInfo?.version,
          lastDeployedAt: config.lastDeployedAt,
        });
      } catch {
        projectInfos.push({ name: n, displayName: n });
      }
    }

    selectedName = await promptSelectProject(projectInfos);
  }

  // Load selected project config
  const config = await loadProjectConfig(selectedName);

  // رسالة تعريفية عند configs القديمة بدون sync (SYNC-03)
  if (config.sync === undefined) {
    console.log(theme.dim(String(getL().sync.legacyConfigNotice())));
  }

  // Validate path still exists (warn if moved)
  const pathExists = await fs.pathExists(config.path);
  if (!pathExists) {
    console.warn(theme.warning(String(getL().pathMoved({ path: config.path }))));
    const rawPath = await input({
      message: String(getL().updatePath({ name: config.displayName })),
    });
    const expandedPath = rawPath.startsWith('~')
      ? path.join(os.homedir(), rawPath.slice(1))
      : rawPath;
    const absolutePath = path.resolve(expandedPath);
    config.path = absolutePath;
    await saveProjectConfig(config);
  }

  // Update header with resolved project
  const versionInfo = await readPubspecVersion(config.path);
  showHeader(config.displayName, versionInfo?.version);

  _startupContext = {
    projectName: selectedName,
    projectConfig: config,
    isFirstRun: false,
    checkResults: _startupContext.checkResults,
  };
}
