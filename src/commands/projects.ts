import { Command } from 'commander';
import {
  listProjectNames,
  loadProjectConfig,
  saveProjectConfig,
  deleteProjectConfig,
  projectConfigExists,
} from '../utils/config.js';
import {
  promptAddProject,
  promptConfirm,
  promptSelectProject,
  promptEditProject,
  formatTimeAgo,
} from '../ui/prompts.js';
import { getL } from '../i18n/loader.js';
import { theme } from '../ui/theme.js';
import { readPubspecVersion } from '../utils/pubspec.js';
import type { ProjectConfig } from '../types/config.js';

export function makeProjectsCommand(): Command {
  const projects = new Command('projects');
  projects.description(String(getL().projects.title()));

  // --- add ---
  projects
    .command('add')
    .description(String(getL().projects.add()))
    .action(async () => {
      const { displayName, name, path: projectPath } = await promptAddProject();

      const exists = await projectConfigExists(name);
      if (exists) {
        console.error(
          theme.error(String(getL().projects.nameExists({ name })))
        );
        return;
      }

      const versionInfo = await readPubspecVersion(projectPath);

      const config: ProjectConfig = {
        name,
        displayName,
        path: projectPath,
        screenshotScreens: [],
        iosUploader: 'altool',
      };
      await saveProjectConfig(config);

      console.log(
        theme.success(String(getL().projectAdded({ name: displayName })))
      );

      if (versionInfo) {
        console.log(theme.dim('  Version: ' + versionInfo.fullVersion));
      }
    });

  // --- list ---
  projects
    .command('list')
    .description(String(getL().projects.list()))
    .action(async () => {
      const names = await listProjectNames();

      if (names.length === 0) {
        console.log(String(getL().noProjects()));
        console.log(theme.dim(String(getL().addProjectHint())));
        return;
      }

      console.log(theme.title(String(getL().projects.title())));

      for (const name of names) {
        try {
          const config = await loadProjectConfig(name);
          const versionInfo = await readPubspecVersion(config.path);
          const version = versionInfo?.version ?? '?';
          const deployPart = config.lastDeployedAt
            ? String(getL().lastDeployed({ time: formatTimeAgo(config.lastDeployedAt) }))
            : String(getL().neverDeployed());

          console.log(
            theme.primary(config.displayName) +
              theme.dim(` (${version})`) +
              ' — ' +
              theme.dim(deployPart)
          );
        } catch {
          console.log(theme.dim(name + ' (error loading config)'));
        }
      }
    });

  // --- remove ---
  projects
    .command('remove')
    .description(String(getL().projects.remove()))
    .action(async () => {
      const names = await listProjectNames();

      if (names.length === 0) {
        console.log(String(getL().noProjects()));
        return;
      }

      // Build project info for selection
      const projectInfos: Array<{
        name: string;
        displayName: string;
        version?: string;
        lastDeployedAt?: string;
      }> = [];

      for (const n of names) {
        try {
          const config = await loadProjectConfig(n);
          projectInfos.push({
            name: n,
            displayName: config.displayName,
            lastDeployedAt: config.lastDeployedAt,
          });
        } catch {
          projectInfos.push({ name: n, displayName: n });
        }
      }

      const selectedName = await promptSelectProject(projectInfos);
      const selectedConfig = await loadProjectConfig(selectedName);

      const confirmed = await promptConfirm(
        String(getL().confirmDelete({ name: selectedConfig.displayName }))
      );

      if (confirmed) {
        await deleteProjectConfig(selectedName);
        console.log(
          theme.success(
            String(getL().projectDeleted({ name: selectedConfig.displayName }))
          )
        );
      } else {
        console.log(theme.dim('Cancelled.'));
      }
    });

  // --- edit ---
  projects
    .command('edit')
    .description(String(getL().projects.edit()))
    .action(async () => {
      const names = await listProjectNames();

      if (names.length === 0) {
        console.log(String(getL().noProjects()));
        return;
      }

      // Build project info for selection
      const projectInfos: Array<{
        name: string;
        displayName: string;
        version?: string;
        lastDeployedAt?: string;
      }> = [];

      for (const n of names) {
        try {
          const config = await loadProjectConfig(n);
          projectInfos.push({
            name: n,
            displayName: config.displayName,
            lastDeployedAt: config.lastDeployedAt,
          });
        } catch {
          projectInfos.push({ name: n, displayName: n });
        }
      }

      const selectedName = await promptSelectProject(projectInfos);
      const config = await loadProjectConfig(selectedName);

      const updates = await promptEditProject(config);
      const updatedConfig: ProjectConfig = { ...config, ...updates };
      await saveProjectConfig(updatedConfig);

      console.log(theme.success(String(getL().configSaved())));
    });

  return projects;
}
