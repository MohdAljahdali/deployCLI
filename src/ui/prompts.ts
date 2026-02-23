import { select, input, confirm } from '@inquirer/prompts';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs-extra';
import { getL } from '../i18n/loader.js';
import { sanitizeProjectName } from '../utils/config.js';
import type { ProjectConfig } from '../types/config.js';

export async function promptLanguage(): Promise<'en' | 'ar'> {
  return select<'en' | 'ar'>({
    message: String(getL().selectLanguage()),
    choices: [
      { name: 'English', value: 'en' },
      { name: 'العربية', value: 'ar' },
    ],
  });
}

export function formatTimeAgo(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  const weeks = Math.floor(days / 7);

  if (minutes < 60) return 'just now';
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  if (weeks < 4) return `${weeks}w ago`;
  return new Date(isoDate).toLocaleDateString();
}

export async function promptSelectProject(
  projectInfos: Array<{
    name: string;
    displayName: string;
    version?: string;
    lastDeployedAt?: string;
  }>
): Promise<string> {
  const choices = projectInfos.map((p) => {
    const versionPart = p.version ? ` (${p.version})` : '';
    const deployPart = p.lastDeployedAt
      ? String(getL().lastDeployed({ time: formatTimeAgo(p.lastDeployedAt) }))
      : String(getL().neverDeployed());
    const name = `${p.displayName}${versionPart} — ${deployPart}`;
    return { name, value: p.name };
  });

  return select<string>({
    message: String(getL().selectProject()),
    choices,
  });
}

export async function promptAddProject(): Promise<{
  displayName: string;
  name: string;
  path: string;
}> {
  const displayName = await input({ message: String(getL().projectName()) });
  const name = sanitizeProjectName(displayName);

  let absolutePath: string;
  while (true) {
    const rawPath = await input({ message: String(getL().projectPath()) });
    const expandedPath = rawPath.startsWith('~')
      ? path.join(os.homedir(), rawPath.slice(1))
      : rawPath;
    absolutePath = path.resolve(expandedPath);

    const pubspecExists = await fs.pathExists(path.join(absolutePath, 'pubspec.yaml'));
    if (pubspecExists) {
      break;
    }
    console.error(String(getL().invalidPath({ path: absolutePath })));
  }

  return { displayName, name, path: absolutePath };
}

export async function promptConfirm(message: string): Promise<boolean> {
  return confirm({ message });
}

export async function promptEditProject(
  config: ProjectConfig
): Promise<Partial<ProjectConfig>> {
  const L = getL();
  const field = await select<'path' | 'appStoreUrl' | 'playConsoleUrl' | 'back'>({
    message: String(L.editProject({ name: config.displayName })),
    choices: [
      { name: String(L.projectPath()), value: 'path' },
      { name: String(L.appStoreUrl()), value: 'appStoreUrl' },
      { name: String(L.playConsoleUrl()), value: 'playConsoleUrl' },
      { name: String(L.projects.back()), value: 'back' },
    ],
  });

  if (field === 'back') {
    return {};
  }

  if (field === 'path') {
    const rawPath = await input({
      message: String(L.updatePath({ name: config.displayName })),
    });
    const expandedPath = rawPath.startsWith('~')
      ? path.join(os.homedir(), rawPath.slice(1))
      : rawPath;
    const absolutePath = path.resolve(expandedPath);
    return { path: absolutePath };
  }

  if (field === 'appStoreUrl') {
    const value = await input({ message: String(L.appStoreUrl()) });
    return { appStoreUrl: value || undefined };
  }

  if (field === 'playConsoleUrl') {
    const value = await input({ message: String(L.playConsoleUrl()) });
    return { playConsoleUrl: value || undefined };
  }

  return {};
}
