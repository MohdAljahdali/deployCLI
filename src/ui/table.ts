import { theme } from './theme.js';
import { getL } from '../i18n/loader.js';
import type { CheckResult } from '../types/checks.js';

export function renderStatusTable(results: CheckResult[]): string {
  const lines: string[] = [theme.title(String(getL().checks.title()))];

  for (const result of results) {
    let line: string;
    if (result.status === 'pass') {
      line =
        theme.success('✓') +
        ' ' +
        result.tool +
        ' ' +
        theme.dim('v' + (result.version ?? ''));
    } else if (result.status === 'warn') {
      line =
        theme.warning('⚠') +
        ' ' +
        result.tool +
        ' ' +
        theme.warning(String(getL().checks.notInstalled())) +
        ' ' +
        theme.hint(result.message ?? '');
    } else if (result.status === 'fail') {
      line =
        theme.error('✗') +
        ' ' +
        result.tool +
        ' ' +
        theme.error(String(getL().checks.notInstalled())) +
        ' ' +
        theme.hint(result.message ?? '');
    } else {
      // skip
      line =
        theme.dim('○') +
        ' ' +
        result.tool +
        ' ' +
        theme.dim(result.message ?? String(getL().checks.skipped()));
    }
    lines.push(line);
  }

  return lines.join('\n');
}

export function showStatusTable(results: CheckResult[]): void {
  console.log(renderStatusTable(results));
}
