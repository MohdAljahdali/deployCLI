import { select, input, confirm } from '@inquirer/prompts';
import * as path from 'path';
import * as os from 'os';
import fs from 'fs-extra';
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
  const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
  const withValue = (label: string, value?: string) =>
    value ? `${label}  ${dim(value)}` : label;
  const withMasked = (label: string, value?: string) =>
    value ? `${label}  ${dim('••••••••')}` : label;

  const field = await select<
    | 'path'
    | 'appStoreUrl'
    | 'playConsoleUrl'
    | 'appleIdEmail'
    | 'appleAppSpecificPassword'
    | 'iosSimulatorUdid'
    | 'androidEmulatorSerial'
    | 'back'
  >({
    message: String(L.editProject({ name: config.displayName })),
    choices: [
      { name: withValue(String(L.projectPath()), config.path), value: 'path' },
      { name: withValue(String(L.appStoreUrl()), config.appStoreUrl), value: 'appStoreUrl' },
      { name: withValue(String(L.playConsoleUrl()), config.playConsoleUrl), value: 'playConsoleUrl' },
      { name: withValue(String(L.appleIdEmail()), config.appleIdEmail), value: 'appleIdEmail' },
      { name: withMasked(String(L.appleAppSpecificPassword()), config.appleAppSpecificPassword), value: 'appleAppSpecificPassword' },
      { name: withValue('iOS Simulator UDID', config.iosSimulatorUdid), value: 'iosSimulatorUdid' },
      { name: withValue('Android Emulator Serial', config.androidEmulatorSerial), value: 'androidEmulatorSerial' },
      { name: String(L.projects.back()), value: 'back' },
    ],
  });

  if (field === 'back') {
    return {};
  }

  if (field === 'path') {
    const rawPath = await input({
      message: String(L.updatePath({ name: config.displayName })),
      default: config.path,
    });
    const expandedPath = rawPath.startsWith('~')
      ? path.join(os.homedir(), rawPath.slice(1))
      : rawPath;
    const absolutePath = path.resolve(expandedPath);
    return { path: absolutePath };
  }

  if (field === 'appStoreUrl') {
    const value = await input({ message: String(L.appStoreUrl()), default: config.appStoreUrl });
    return { appStoreUrl: value || undefined };
  }

  if (field === 'playConsoleUrl') {
    const value = await input({ message: String(L.playConsoleUrl()), default: config.playConsoleUrl });
    return { playConsoleUrl: value || undefined };
  }

  if (field === 'appleIdEmail') {
    const value = await input({ message: String(L.appleIdEmail()), default: config.appleIdEmail });
    return { appleIdEmail: value || undefined };
  }

  if (field === 'appleAppSpecificPassword') {
    const { password } = await import('@inquirer/prompts');
    const value = await password({ message: String(L.appleAppSpecificPassword()) });
    return { appleAppSpecificPassword: value || undefined };
  }

  if (field === 'iosSimulatorUdid') {
    const value = await input({
      message: 'iOS Simulator UDID',
      default: config.iosSimulatorUdid,
    });
    // CRITICAL: empty string must preserve old value — do NOT delete the field
    return value ? { iosSimulatorUdid: value } : {};
  }

  if (field === 'androidEmulatorSerial') {
    const value = await input({
      message: 'Android Emulator Serial',
      default: config.androidEmulatorSerial,
    });
    // CRITICAL: empty string must preserve old value — do NOT delete the field
    return value ? { androidEmulatorSerial: value } : {};
  }

  return {};
}
