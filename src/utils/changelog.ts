import { execa } from 'execa';
import * as fs from 'fs-extra';
import * as path from 'path';
import clipboard from 'clipboardy';

// ---------------------------------------------------------------------------
// Exported types
// ---------------------------------------------------------------------------

export interface ChangelogOptions {
  projectPath: string;
  appName: string;
  version: string;       // semver only: "1.2.3" (not fullVersion with build number)
  sinceSha?: string;     // undefined = full history (first deploy)
  dryRun?: boolean;
}

export interface ChangelogResult {
  markdown: string;       // full markdown content
  summary: string;        // compact terminal summary
  filePath?: string;      // undefined in dryRun mode
  clipboardCopied: boolean;
  sections: ChangelogSections;
}

export interface ChangelogEntry {
  scope?: string;
  description: string;
}

export interface ChangelogSections {
  breaking: ChangelogEntry[];
  added: ChangelogEntry[];
  fixed: ChangelogEntry[];
  changed: ChangelogEntry[];
  other: ChangelogEntry[];
}

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

interface ParsedCommit {
  type: string;
  scope?: string;
  breaking: boolean;
  description: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptySections(): ChangelogSections {
  return {
    breaking: [],
    added: [],
    fixed: [],
    changed: [],
    other: [],
  };
}

/**
 * Parse a single raw commit body into structured fields.
 * Subject regex: /^(\w+)(\(([^)]*)\))?(!)?: (.+)$/
 * Non-conventional commits get type 'other'.
 */
function parseCommit(rawBody: string): ParsedCommit {
  const lines = rawBody.trim().split('\n');
  const subject = lines[0].trim();

  const conventionalRe = /^(\w+)(\(([^)]*)\))?(!)?: (.+)$/;
  const match = conventionalRe.exec(subject);

  // Breaking detection: ! in subject OR BREAKING CHANGE: in body footer
  const bodyText = lines.slice(1).join('\n');
  const hasBreakingFooter = /^BREAKING[- ]CHANGE:/m.test(bodyText);

  if (!match) {
    return {
      type: 'other',
      breaking: hasBreakingFooter,
      description: subject || rawBody.trim(),
    };
  }

  const [, type, , scope, bang, description] = match;
  const breaking = bang === '!' || hasBreakingFooter;

  return {
    type: type.toLowerCase(),
    scope: scope || undefined,
    breaking,
    description,
  };
}

type BucketKey = 'added' | 'fixed' | 'changed' | 'other' | null;

/**
 * Map a parsed commit type to a changelog bucket.
 * Returns null for excluded types (ci, build, test).
 */
function getBucket(type: string): BucketKey {
  switch (type) {
    case 'ci':
    case 'build':
    case 'test':
      return null;
    case 'feat':
      return 'added';
    case 'fix':
      return 'fixed';
    case 'refactor':
    case 'perf':
    case 'style':
    case 'chore':
      return 'changed';
    default:
      return 'other';
  }
}

/**
 * Render a single section of changelog entries.
 */
function renderSection(title: string, entries: ChangelogEntry[]): string {
  if (entries.length === 0) return '';

  const lines: string[] = [`### ${title}`];
  for (const entry of entries) {
    const prefix = entry.scope ? `(${entry.scope}) ` : '';
    lines.push(`- ${prefix}${entry.description}`);
  }
  return lines.join('\n');
}

/**
 * Render the full changelog markdown in Keep a Changelog format.
 */
function renderChangelogMarkdown(
  appName: string,
  version: string,
  sections: ChangelogSections
): string {
  const header = `## ${appName} v${version} (${todayIso()})`;

  const sectionParts: string[] = [
    renderSection('Breaking Changes', sections.breaking),
    renderSection('Added', sections.added),
    renderSection('Fixed', sections.fixed),
    renderSection('Changed', sections.changed),
    renderSection('Other', sections.other),
  ].filter((s) => s.length > 0);

  const parts = [header, ...sectionParts];
  return parts.join('\n\n').trimEnd();
}

/**
 * Build compact terminal summary string.
 * Format: "1 Breaking, 5 Added, 3 Fixed → changelogs/1.2.3.md"
 */
function formatTerminalSummary(sections: ChangelogSections, version: string): string {
  const counts: string[] = [];

  if (sections.breaking.length > 0) counts.push(`${sections.breaking.length} Breaking`);
  if (sections.added.length > 0) counts.push(`${sections.added.length} Added`);
  if (sections.fixed.length > 0) counts.push(`${sections.fixed.length} Fixed`);
  if (sections.changed.length > 0) counts.push(`${sections.changed.length} Changed`);
  if (sections.other.length > 0) counts.push(`${sections.other.length} Other`);

  const filePath = `changelogs/${version}.md`;

  if (counts.length === 0) {
    return `No changes → ${filePath}`;
  }

  return `${counts.join(', ')} → ${filePath}`;
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Generate a changelog from git commits, write to file, and copy to clipboard.
 * Gracefully degrades on stale SHA (falls back to full history).
 */
export async function generateAndWriteChangelog(
  opts: ChangelogOptions
): Promise<ChangelogResult> {
  const { projectPath, appName, version, sinceSha, dryRun } = opts;

  // Build git log args
  const range = sinceSha ? `${sinceSha}..HEAD` : undefined;
  const args = [
    'log',
    '--format=%B%x1e',
    '--no-merges',
    ...(range ? [range] : []),
  ];

  const result = await execa('git', args, { cwd: projectPath, reject: false });

  // Handle stale SHA — graceful degradation
  if (result.exitCode !== 0) {
    if (sinceSha) {
      // Retry with full history (guard: sinceSha is undefined on retry, so no double-recursion)
      return generateAndWriteChangelog({ ...opts, sinceSha: undefined });
    }
    // No git history or unrecoverable error — return empty result
    const sections = emptySections();
    return {
      markdown: renderChangelogMarkdown(appName, version, sections),
      summary: formatTerminalSummary(sections, version),
      filePath: undefined,
      clipboardCopied: false,
      sections,
    };
  }

  // Split on record separator \x1e, trim, filter empty
  const rawCommits = result.stdout
    .split('\x1e')
    .map((c) => c.trim())
    .filter((c) => c.length > 0);

  // Parse and categorize commits
  const sections = emptySections();

  for (const rawBody of rawCommits) {
    const parsed = parseCommit(rawBody);
    const bucket = getBucket(parsed.type);

    if (bucket === null) {
      // Excluded type (ci, build, test)
      continue;
    }

    const entry: ChangelogEntry = {
      scope: parsed.scope,
      description: parsed.description,
    };

    // Breaking commits appear in breaking section AND their normal bucket
    if (parsed.breaking) {
      sections.breaking.push({ scope: parsed.scope, description: parsed.description });
    }

    sections[bucket].push(entry);
  }

  // Render markdown
  const markdown = renderChangelogMarkdown(appName, version, sections);
  const summary = formatTerminalSummary(sections, version);

  if (dryRun) {
    return {
      markdown,
      summary,
      filePath: undefined,
      clipboardCopied: false,
      sections,
    };
  }

  // Write file to changelogs/{version}.md
  const changelogsDir = path.join(projectPath, 'changelogs');
  await fs.ensureDir(changelogsDir);
  const filePath = path.join(changelogsDir, `${version}.md`);
  await fs.writeFile(filePath, markdown, 'utf8');

  // Copy to clipboard (non-fatal on failure)
  let clipboardCopied = false;
  try {
    await clipboard.write(markdown);
    clipboardCopied = true;
  } catch {
    // Non-fatal — clipboard failure is expected in headless environments
    clipboardCopied = false;
  }

  return {
    markdown,
    summary,
    filePath,
    clipboardCopied,
    sections,
  };
}
