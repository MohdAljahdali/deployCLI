import { execa } from 'execa';
import type { BumpType } from './version.js';

export interface CommitAnalysis {
  featCount: number;
  fixCount: number;
  breakingCount: number;
  totalCount: number;
  suggested: BumpType | null;
}

/**
 * Analyze conventional commits since a reference SHA to suggest a bump level.
 * Gracefully degrades on stale/missing SHA — falls back to full history.
 */
export async function analyzeCommits(
  projectPath: string,
  sinceSha?: string
): Promise<CommitAnalysis> {
  const args = sinceSha
    ? ['log', '--format=%s', sinceSha + '..HEAD']
    : ['log', '--format=%s'];

  const result = await execa('git', args, { cwd: projectPath, reject: false });

  if (result.exitCode !== 0) {
    if (sinceSha) {
      // Stale SHA graceful degradation — fall back to full history
      return analyzeCommits(projectPath, undefined);
    }
    // No git history or other error — return zero counts
    return { featCount: 0, fixCount: 0, breakingCount: 0, totalCount: 0, suggested: null };
  }

  const subjects = result.stdout
    .split('\n')
    .filter((s) => s.trim().length > 0);

  let featCount = 0;
  let fixCount = 0;
  let breakingCount = 0;

  for (const s of subjects) {
    const isBreaking = /^(\w+)(\(.+\))?!:/.test(s) || s.includes('BREAKING CHANGE');
    const isFeat = /^feat(\(.+\))?:/i.test(s);
    const isFix = /^fix(\(.+\))?:/i.test(s);

    if (isBreaking) breakingCount++;
    if (isFeat) featCount++;
    if (isFix) fixCount++;
  }

  let suggested: BumpType | null = null;
  if (breakingCount > 0) suggested = 'major';
  else if (featCount > 0) suggested = 'minor';
  else if (fixCount > 0) suggested = 'patch';

  return { featCount, fixCount, breakingCount, totalCount: subjects.length, suggested };
}

/**
 * Return the number of commits since a reference SHA.
 * Returns 0 on any error (graceful degradation).
 */
export async function getCommitCount(
  projectPath: string,
  sinceSha?: string
): Promise<number> {
  if (!sinceSha) {
    return 0;
  }

  const result = await execa(
    'git',
    ['rev-list', '--count', sinceSha + '..HEAD'],
    { cwd: projectPath, reject: false }
  );

  if (result.exitCode !== 0) {
    return 0;
  }

  return parseInt(result.stdout.trim(), 10) || 0;
}
