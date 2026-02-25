import boxen from 'boxen';
import chalk from 'chalk';
import { getL } from '../i18n/loader.js';

export function renderHeader(projectName?: string, version?: string): string {
  const titleLine = 'flutter-deploy';
  const projectLine = projectName
    ? `${projectName} · ${version ?? ''}`
    : String(getL().noProjectSelected());

  const content = titleLine + '\n' + projectLine;

  return chalk.dim(
    boxen(content, {
      padding: { top: 0, bottom: 0, left: 1, right: 1 },
      borderStyle: 'double',
      margin: { top: 0, bottom: 1, left: 0, right: 0 },
    })
  );
}

export function showHeader(projectName?: string, version?: string): void {
  console.log(renderHeader(projectName, version));
}
