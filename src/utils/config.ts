import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import type { ProjectConfig, GlobalConfig } from '../types/config.js';

export const CONFIG_DIR = path.join(os.homedir(), '.flutter-deploy');
export const GLOBAL_CONFIG_PATH = path.join(CONFIG_DIR, 'global.json');

export function projectConfigPath(name: string): string {
  return path.join(CONFIG_DIR, name + '.json');
}

export async function loadGlobalConfig(): Promise<GlobalConfig> {
  await fs.ensureDir(CONFIG_DIR);
  const exists = await fs.pathExists(GLOBAL_CONFIG_PATH);
  if (!exists) {
    return { language: 'en' };
  }
  return fs.readJson(GLOBAL_CONFIG_PATH) as Promise<GlobalConfig>;
}

export async function saveGlobalConfig(config: GlobalConfig): Promise<void> {
  await fs.ensureDir(CONFIG_DIR);
  const tmp = GLOBAL_CONFIG_PATH + '.tmp';
  await fs.outputJson(tmp, config, { spaces: 2 });
  await fs.rename(tmp, GLOBAL_CONFIG_PATH);
}

export async function loadProjectConfig(name: string): Promise<ProjectConfig> {
  const stored: ProjectConfig = await fs.readJson(projectConfigPath(name));
  return {
    ...stored,
    appStoreKeyId: process.env['APP_STORE_KEY_ID'] ?? stored.appStoreKeyId,
    appStoreIssuerId: process.env['APP_STORE_ISSUER_ID'] ?? stored.appStoreIssuerId,
    googlePlayKeyPath: process.env['GOOGLE_PLAY_KEY_PATH'] ?? stored.googlePlayKeyPath,
    androidPackageName: process.env['ANDROID_PACKAGE_NAME'] ?? stored.androidPackageName,
    appleId: process.env['APPLE_ID_NUMBER'] ?? stored.appleId,
    bundleId: process.env['BUNDLE_ID'] ?? stored.bundleId,
    appleAppSpecificPassword: process.env['APPLE_APP_SPECIFIC_PASSWORD'] ?? stored.appleAppSpecificPassword,
  };
}

export async function saveProjectConfig(config: ProjectConfig): Promise<void> {
  await fs.ensureDir(CONFIG_DIR);
  const filePath = projectConfigPath(config.name);
  const tmp = filePath + '.tmp';
  await fs.outputJson(tmp, config, { spaces: 2 });
  await fs.rename(tmp, filePath);
}

export async function listProjectNames(): Promise<string[]> {
  await fs.ensureDir(CONFIG_DIR);
  const files = await fs.readdir(CONFIG_DIR);
  return files
    .filter((f) => f.endsWith('.json') && f !== 'global.json')
    .map((f) => f.replace(/\.json$/, ''))
    .sort();
}

export async function deleteProjectConfig(name: string): Promise<void> {
  await fs.remove(projectConfigPath(name));
}

export async function projectConfigExists(name: string): Promise<boolean> {
  return fs.pathExists(projectConfigPath(name));
}

export function sanitizeProjectName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
