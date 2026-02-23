import boxen from 'boxen';
import { theme } from './theme.js';
import { getL } from '../i18n/loader.js';

export function renderHeader(projectName?: string, version?: string): string {
  const title = theme.title(String(getL().headerTitle()));

  const projectLine = projectName
    ? theme.dim('Project:') + ' ' + theme.value(projectName) + ' ' + theme.dim('(' + (version ?? '') + ')')
    : theme.dim(String(getL().noProjectSelected()));

  return boxen(title + '\n' + projectLine, {
    padding: 1,
    margin: { top: 0, bottom: 1, left: 0, right: 0 },
    borderStyle: 'round',
    borderColor: 'cyan',
  });
}

export function showHeader(projectName?: string, version?: string): void {
  console.log(renderHeader(projectName, version));
}
