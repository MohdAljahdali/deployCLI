# Phase 6: Changelog - Research

**Researched:** 2026-02-24
**Domain:** Git commit parsing, conventional commits, changelog file generation, clipboard integration, standalone command wiring
**Confidence:** HIGH

## Summary

Phase 6 adds changelog generation to the CLI. The core work is: (1) a `generateChangelog` utility that fetches commits via `git log` using `execa`, parses them with a regex matching the Conventional Commits spec, categorizes them into the five buckets (Breaking Changes, Added, Fixed, Changed, Other), and formats output as Keep a Changelog-style markdown; (2) a file writer that creates `changelogs/{version}.md` in the Flutter project root, creating the directory if absent; (3) a clipboard writer using `clipboardy` v5.3.1 (the one new dependency) that pipes the full changelog content to `pbcopy` on macOS; (4) integration into `runCombinedDeployFlow` to trigger changelog generation after successful upload; and (5) a standalone `flutter-deploy changelog` command plus a TUI menu entry.

The existing `analyzeCommits()` function in `src/utils/git.ts` already handles the `sinceSha..HEAD` range and graceful fallback to full history on stale SHA. Changelog generation reuses this same range logic but fetches full commit data (subject + body via `%B`) instead of just `%s`, using a record-separator (`%x1e`) between commits to safely split multiline messages without ambiguity. Breaking changes must be detected from both the `!` suffix on the subject line AND from `BREAKING CHANGE:` tokens in the commit body/footer. The `ProjectConfig` type already has `lastDeployedCommitSha` — no schema changes needed for LOG-03.

**Primary recommendation:** Add `clipboardy` as the single new dependency. Implement all git parsing directly in a new `src/utils/changelog.ts` using `execa` (already installed) with `%x1e` as the commit record separator. No external changelog library needed — the categorization rules are simple enough and the format is fully custom.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Changelog destination
- Print a summary to terminal AND write a full changelog file
- Terminal output: compact summary showing counts per category + file path (e.g., "5 Added, 3 Fixed, 2 Changed → changelogs/1.2.3.md")
- File: one file per release at `changelogs/{version}.md` in the Flutter project root (e.g., `changelogs/1.2.3.md`)
- Auto-copy changelog content to clipboard after generation (for pasting into App Store Connect / Play Console)
- Changelog file language: always English (commit messages are English; category headers are English)

#### Commit parsing and categorization
- Categories: Added (feat), Fixed (fix), Changed (refactor/perf/style/chore), Other (non-conventional commits)
- Breaking Changes: dedicated section at the top, separate from other categories (marked with warning emoji)
- Scopes: displayed in entries — `(auth) Add login screen` format
- Merge commits: excluded from changelog
- Excluded commit types: `ci`, `build`, `test` — never appear in changelog
- Non-conventional commits: appear under "Other Changes" section (not ignored)

#### Display and formatting
- No commit hashes in entries
- No author names in entries
- File format: Keep a Changelog style with markdown sections
- File header: `## AppName vX.Y.Z (YYYY-MM-DD)`
- Section order: Breaking Changes → Added → Fixed → Changed → Other

#### Generation timing and standalone command
- In deploy flow (beta/release): generated AFTER successful upload (not before confirmation)
- Standalone command: `flutter-deploy changelog` generates changelog for current version without deploying
- TUI menu: appears in Tools group alongside Version and Screenshots
- Supports `--dry-run`: generates and displays changelog but does not write file or copy to clipboard

### Claude's Discretion
- Exact clipboard implementation (pbcopy on macOS)
- How to handle very long changelogs in terminal (truncation threshold)
- Fallback behavior when changelogs/ directory doesn't exist (create automatically)

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| LOG-01 | CLI generates changelog from git commits since last deployed commit SHA (no duplicates from previous releases) | `git log sinceSha..HEAD` range already used by `analyzeCommits()` in `git.ts`; same range logic applies; graceful fallback to full history on stale SHA already implemented (decision 02-01) |
| LOG-02 | Commits categorized by conventional commit type: feat → Added, fix → Fixed, refactor/perf/style/chore → Changed | Regex `^(\w+)(\(([^)]*)\))?(!)?: (.+)` extracts type, scope, breaking marker, and description; type-to-bucket mapping is a simple switch/lookup |
| LOG-03 | Last deployed commit SHA stored in per-project config and updated after successful deployment | `ProjectConfig.lastDeployedCommitSha` field already exists in `src/types/config.ts`; auto-save in `runCombinedDeployFlow` Step 5 already writes it (decision 05-02); no schema changes required |
</phase_requirements>

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `execa` | 9.6.1 (installed) | Execute `git log` subprocess | Already used by `analyzeCommits()`; ESM native; handles `reject: false` for graceful degradation |
| `fs-extra` | 11.3.3 (installed) | Write changelog file; `ensureDir` for auto-creating `changelogs/` | Already used throughout; `ensureDir` handles missing directory automatically |
| `clipboardy` | 5.3.1 (NEW) | Copy changelog content to macOS clipboard (pbcopy) | Cross-platform clipboard; ESM-native; `await clipboard.write(text)` API; maintained by sindresorhus; 4.2M weekly downloads |

### Supporting (already installed)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `chalk` (via `theme`) | 5.6.2 | Colorize terminal summary output | Same `theme.*` calls as rest of codebase |
| `commander` | 14.0.3 | Wire `flutter-deploy changelog` CLI command | Same `new Command('changelog')` pattern as existing commands |
| `typesafe-i18n` | 5.27.1 | All user-facing strings for changelog command | New strings go in `en/index.ts` and `ar/index.ts`; run `npm run build` to regenerate |

### Why NOT to use a changelog library
External changelog generators (conventional-changelog, standard-version, semantic-release) are designed for the full release pipeline — they touch git tags, version bumps, and CHANGELOG.md accumulation. This project has custom requirements (per-version files, custom section names, SHA-anchored range, Flutter project integration). Rolling the 40-line regex parser is simpler and more controllable than fighting library configuration.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `clipboardy` | `execa('pbcopy', ...)` with stdin pipe | Direct `pbcopy` only works on macOS; `clipboardy` abstracts the platform without adding complexity |
| `clipboardy` | `child_process.spawn('pbcopy')` | More code, same result; clipboardy is the idiomatic Node.js solution for CLI tools |
| Hand-rolled git parser | `conventional-commits-parser` npm | Library adds 3 dependencies, requires stream API, designed for pipeline tools; regex in `git.ts` already shows the established pattern in this codebase |

**Installation (one new package):**
```bash
npm install clipboardy
```

---

## Architecture Patterns

### Recommended Project Structure (new files only)
```
src/
├── commands/
│   └── changelog.ts         # new: standalone `changelog` command
├── utils/
│   └── changelog.ts         # new: core changelog generation logic
└── ui/
    └── menu.ts              # existing: add 'changelog' menu entry to Tools group
```

Files that need changes (not new):
```
src/index.ts                 # register makeChangelogCommand()
src/ui/menu.ts               # add 'changelog' to MainMenuChoice type + menu list + handleMenuChoice
src/utils/deploy-orchestrator.ts  # call generateChangelog() after Step 5 auto-save (new Step 6)
src/i18n/en/index.ts         # add changelog namespace
src/i18n/ar/index.ts         # add Arabic translations
```

### Pattern 1: Git Log Fetch with Record Separator
**What:** Use `%x1e` (ASCII Record Separator, decimal 30) between commits so multiline commit bodies don't corrupt the split. This is the same approach used by professional git parsing tools.
**When to use:** Any time you need full commit body (not just subject line).

```typescript
// Source: git-scm.com/docs/pretty-formats (verified)
// %x1e = ASCII Record Separator — safe because commit messages virtually never contain this character
const result = await execa(
  'git',
  [
    'log',
    '--format=%B%x1e',           // raw body (subject + blank line + body + footers) then RS
    '--no-merges',               // exclude merge commits per locked decision
    sinceSha ? `${sinceSha}..HEAD` : 'HEAD',
  ],
  { cwd: projectPath, reject: false }
);

if (result.exitCode !== 0) {
  if (sinceSha) return generateChangelog(projectPath, version, appName, undefined); // graceful fallback
  return { entries: [], sections: emptySections() };
}

const rawCommits = result.stdout
  .split('\x1e')
  .map(s => s.trim())
  .filter(s => s.length > 0);
```

### Pattern 2: Conventional Commit Parsing Regex
**What:** Parse the subject line to extract type, scope, breaking marker, and description. Also scan the full body for `BREAKING CHANGE:` footer tokens.

```typescript
// Source: conventionalcommits.org v1.0.0 spec (verified)
// Format: type(scope)!: description
// Breaking: type(scope)!: description  OR  body contains "BREAKING CHANGE:" or "BREAKING-CHANGE:"
const SUBJECT_REGEX = /^(\w+)(\(([^)]*)\))?(!)?: (.+)$/;

interface ParsedCommit {
  type: string;          // 'feat', 'fix', 'refactor', etc.
  scope?: string;        // optional scope text inside parens
  breaking: boolean;     // true if ! suffix OR BREAKING CHANGE in body
  description: string;   // the description after the colon+space
  rawBody: string;       // full raw body for footer scanning
}

function parseCommit(rawBody: string): ParsedCommit | null {
  const lines = rawBody.split('\n');
  const subject = lines[0]?.trim() ?? '';
  const bodyText = lines.slice(1).join('\n');

  const match = subject.match(SUBJECT_REGEX);
  if (!match) {
    // Non-conventional commit — return with type 'other'
    return {
      type: 'other',
      scope: undefined,
      breaking: false,
      description: subject,
      rawBody,
    };
  }

  const [, type, , scope, bangSuffix, description] = match;
  const hasBreakingFooter =
    /^BREAKING[- ]CHANGE:/m.test(bodyText) ||
    /^BREAKING[- ]CHANGE:/m.test(rawBody);
  const breaking = bangSuffix === '!' || hasBreakingFooter;

  return {
    type: type!.toLowerCase(),
    scope: scope?.trim(),
    breaking,
    description: description!.trim(),
    rawBody,
  };
}
```

### Pattern 3: Type-to-Bucket Categorization
**What:** Map conventional commit types to the four user-visible buckets.

```typescript
// Source: Phase 6 CONTEXT.md locked decisions (verbatim mapping)
type ChangelogBucket = 'added' | 'fixed' | 'changed' | 'other';

// Excluded types per locked decision — never appear in changelog
const EXCLUDED_TYPES = new Set(['ci', 'build', 'test']);

// Types that map to 'changed'
const CHANGED_TYPES = new Set(['refactor', 'perf', 'style', 'chore']);

function getBucket(type: string): ChangelogBucket | null {
  if (EXCLUDED_TYPES.has(type)) return null;       // drop entirely
  if (type === 'feat') return 'added';
  if (type === 'fix') return 'fixed';
  if (CHANGED_TYPES.has(type)) return 'changed';
  if (type === 'other') return 'other';
  return 'other';   // unknown conventional types fall to Other
}
```

### Pattern 4: Changelog Sections Data Structure
**What:** Accumulate parsed commits into typed sections for rendering.

```typescript
interface ChangelogEntry {
  scope?: string;
  description: string;
}

interface ChangelogSections {
  breaking: ChangelogEntry[];
  added: ChangelogEntry[];
  fixed: ChangelogEntry[];
  changed: ChangelogEntry[];
  other: ChangelogEntry[];
}

function emptySections(): ChangelogSections {
  return { breaking: [], added: [], fixed: [], changed: [], other: [] };
}
```

### Pattern 5: Keep a Changelog Markdown Rendering
**What:** Render sections to the exact format specified in the locked decisions.

```typescript
// Source: keepachangelog.com v1.1.0 (verified) + phase CONTEXT.md locked format
// File header: ## AppName vX.Y.Z (YYYY-MM-DD)
// Section order: Breaking Changes → Added → Fixed → Changed → Other

function renderChangelogMarkdown(
  sections: ChangelogSections,
  appName: string,
  version: string,   // semver part only, e.g. "1.2.3"
  date: string       // ISO date YYYY-MM-DD
): string {
  const lines: string[] = [];
  lines.push(`## ${appName} v${version} (${date})`);
  lines.push('');

  const renderSection = (title: string, entries: ChangelogEntry[]) => {
    if (entries.length === 0) return;
    lines.push(`### ${title}`);
    for (const e of entries) {
      const scopePart = e.scope ? `(${e.scope}) ` : '';
      lines.push(`- ${scopePart}${e.description}`);
    }
    lines.push('');
  };

  if (sections.breaking.length > 0) {
    lines.push('### Breaking Changes');
    for (const e of sections.breaking) {
      const scopePart = e.scope ? `(${e.scope}) ` : '';
      lines.push(`- (auth) ${scopePart}${e.description}`);
    }
    lines.push('');
  }

  renderSection('Added', sections.added);
  renderSection('Fixed', sections.fixed);
  renderSection('Changed', sections.changed);
  renderSection('Other', sections.other);

  return lines.join('\n').trimEnd();
}
```

Note on Breaking Changes entry format: The warning emoji in the TUI output is Claude's discretion. The file entry should NOT include an emoji (per "no special markers in file entries" implied by the example format). The `### Breaking Changes` section header is sufficient.

### Pattern 6: File Write with Auto-Create Directory
**What:** Write `changelogs/{version}.md` in the Flutter project root, creating the directory if it doesn't exist.

```typescript
// Source: fs-extra docs — ensureDir creates the full path if missing
import * as fs from 'fs-extra';
import * as path from 'path';

async function writeChangelogFile(
  projectPath: string,
  version: string,      // e.g. "1.2.3" (semver only, no build number)
  content: string
): Promise<string> {
  const dir = path.join(projectPath, 'changelogs');
  await fs.ensureDir(dir);                           // creates if absent, no-op if exists
  const filePath = path.join(dir, `${version}.md`);
  await fs.writeFile(filePath, content, 'utf8');
  return filePath;
}
```

The version used for the filename should be the semver part only (e.g., `1.2.3`, not `1.2.3+7`). Derive from `readPubspecVersion(projectConfig.path)` which returns `{ version, buildNumber, fullVersion }`.

### Pattern 7: Clipboard Integration
**What:** After writing the file, copy the full markdown content to clipboard. Suppress errors silently (clipboard failure must not abort the deploy flow).

```typescript
// Source: clipboardy v5.3.1 (verified — sindresorhus/clipboardy, ESM)
import clipboard from 'clipboardy';

async function copyToClipboard(content: string): Promise<boolean> {
  try {
    await clipboard.write(content);
    return true;
  } catch {
    // Clipboard failure is non-fatal (e.g., headless CI environment)
    return false;
  }
}
```

### Pattern 8: Terminal Summary Output
**What:** Print a compact one-line summary to the terminal after generation.

```typescript
// Example: "5 Added, 3 Fixed, 2 Changed → changelogs/1.2.3.md"
// (Breaking changes are also shown if present)
function formatTerminalSummary(
  sections: ChangelogSections,
  relativePath: string  // e.g. "changelogs/1.2.3.md"
): string {
  const parts: string[] = [];
  if (sections.breaking.length > 0) parts.push(`${sections.breaking.length} Breaking`);
  if (sections.added.length > 0) parts.push(`${sections.added.length} Added`);
  if (sections.fixed.length > 0) parts.push(`${sections.fixed.length} Fixed`);
  if (sections.changed.length > 0) parts.push(`${sections.changed.length} Changed`);
  if (sections.other.length > 0) parts.push(`${sections.other.length} Other`);
  return `${parts.join(', ')} → ${relativePath}`;
}
```

For very long changelogs in terminal (Claude's discretion): do NOT print the full markdown to the terminal. Always print only the compact summary line. The full content is in the file and clipboard.

### Pattern 9: Integration into Deploy Orchestrator
**What:** After Step 5 (config auto-save) in `runCombinedDeployFlow`, add Step 6 for changelog generation.

```typescript
// In src/utils/deploy-orchestrator.ts — after the existing Step 5 auto-save block

// Step 6: Changelog generation (after successful upload, per locked decision)
if (!dryRun && hasAnySuccess) {
  const versionForChangelog = await readPubspecVersion(projectConfig.path);
  if (versionForChangelog) {
    const changelogResult = await generateAndWriteChangelog({
      projectPath: projectConfig.path,
      appName: projectConfig.displayName,
      version: versionForChangelog.version,          // semver part: "1.2.3"
      sinceSha: projectConfig.lastDeployedCommitSha, // may be undefined (first deploy)
    });
    console.log(theme.success(`Changelog: ${changelogResult.summary}`));
    if (changelogResult.clipboardCopied) {
      console.log(theme.dim('Changelog copied to clipboard.'));
    }
  }
} else if (dryRun) {
  console.log(theme.dim('[DRY-RUN] Would generate changelog (no file written, no clipboard copy).'));
}
```

### Pattern 10: Standalone `changelog` Command
**What:** A `flutter-deploy changelog` command that generates the changelog for the current version without deploying.

```typescript
// src/commands/changelog.ts
import { Command } from 'commander';
import { getStartupContext } from '../startup.js';
import { theme } from '../ui/theme.js';
import { readPubspecVersion } from '../utils/pubspec.js';
import { generateAndWriteChangelog } from '../utils/changelog.js';

export function makeChangelogCommand(): Command {
  const cmd = new Command('changelog');
  cmd.description('Generate changelog for the current version');
  cmd.option('--dry-run', 'Display changelog without writing file or copying to clipboard');
  cmd.action(async (options: { dryRun?: boolean }) => {
    const { projectConfig } = getStartupContext();
    if (!projectConfig) {
      console.error(theme.error('No project selected.'));
      process.exit(1);
    }

    const versionInfo = await readPubspecVersion(projectConfig.path);
    if (!versionInfo) {
      console.error(theme.error('Could not read version from pubspec.yaml.'));
      process.exit(1);
    }

    const result = await generateAndWriteChangelog({
      projectPath: projectConfig.path,
      appName: projectConfig.displayName,
      version: versionInfo.version,
      sinceSha: projectConfig.lastDeployedCommitSha,
      dryRun: options.dryRun ?? false,
    });

    if (options.dryRun) {
      console.log(theme.dim('[DRY-RUN] Changelog preview:'));
      console.log(result.markdown);
    } else {
      console.log(theme.success(`Changelog: ${result.summary}`));
      if (result.clipboardCopied) {
        console.log(theme.dim('Changelog copied to clipboard.'));
      }
    }
  });
  return cmd;
}
```

### Pattern 11: TUI Menu Integration
**What:** Add 'changelog' to the Tools group in `src/ui/menu.ts` alongside Version and Screenshots.

```typescript
// In showMainMenu() — extend MainMenuChoice type and add to choices array
type MainMenuChoice =
  | 'beta' | 'release'
  | 'version' | 'changelog' | 'screenshots'   // changelog added to Tools group
  | 'projects' | 'language' | 'exit';

// In the choices array, Tools group becomes:
new Separator(String(L.deploy.groupTools())),
{ name: String(L.version.title()), value: 'version' as const },
{ name: String(L.changelog.title()), value: 'changelog' as const },   // new
{ name: String(L.deploy.screenshotsMenu()), value: 'screenshots' as const },

// In handleMenuChoice():
case 'changelog': {
  await runChangelogFlow(projectConfig);
  break;
}
```

### Pattern 12: i18n Integration
**What:** All new user-facing strings go into a `changelog` namespace in both locale files.

```typescript
// src/i18n/en/index.ts — add changelog namespace
changelog: {
  title: 'Changelog',
  generating: 'Generating changelog...',
  generated: 'Changelog: {summary:string}',
  copiedToClipboard: 'Changelog copied to clipboard.',
  clipboardFailed: 'Could not copy to clipboard.',
  noCommits: 'No commits found since last deploy.',
  dryRunPreview: '[DRY-RUN] Changelog preview:',
  dryRunSkip: '[DRY-RUN] Would generate changelog (no file written, no clipboard copy).',
  fileWritten: 'Written to: {path:string}',
},
```

Arabic equivalents must be added to `src/i18n/ar/index.ts` simultaneously. Run `npm run build` after any i18n change to regenerate `i18n-types.ts`.

### Anti-Patterns to Avoid
- **Parsing commit messages with `--format=%s` only**: The subject line alone cannot detect `BREAKING CHANGE:` in the body/footer. Use `--format=%B%x1e` to get the full raw body.
- **Using newline as commit separator**: A multiline body will split incorrectly. Always use `%x1e` (record separator) or `\0` (null byte) as the commit delimiter.
- **Including build number in changelog filename**: `changelogs/1.2.3+7.md` is ugly and unexpected. Use only the semver part: `changelogs/1.2.3.md`.
- **Calling clipboard.write() in dry-run mode**: Dry-run must produce zero side effects. Gate clipboard write on `!dryRun`.
- **Writing changelog BEFORE successful upload**: The locked decision requires generation AFTER successful upload. The `hasAnySuccess` guard in Step 5 of the orchestrator is the correct insertion point.
- **Using `--format=%s` and treating ALL non-matching lines as "Other"**: Empty lines, merge commits, and partial lines will pollute the Other section. The `--no-merges` flag handles merge commits; filter empty subjects explicitly.
- **Missing `docs` type handling**: The spec lists `docs` as a valid conventional type but the CONTEXT.md does not map it to any bucket. Per the locked decision, unknown/unmapped types fall to "Other" — this is correct behavior for `docs`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Clipboard copy on macOS | Custom `child_process.spawn('pbcopy')` | `clipboardy` | Handles pbcopy (macOS), clip (Windows), xclip/xsel (Linux); error handling built in |
| Creating directory if absent | Manual `fs.mkdir` + `fs.exists` check | `fs.ensureDir()` | Already in codebase; handles race conditions, nested creation |
| Git log parsing | `node-gitlog`, `conventional-commits-parser` | `execa` + 40-line regex | Pattern already established in `analyzeCommits()`; no new deps needed |
| Changelog accumulation across releases | Appending to single CHANGELOG.md | Per-version files `changelogs/{version}.md` | Locked decision; no accumulation needed; SHA-anchor prevents duplicates |

**Key insight:** The git parsing pattern is already established in `src/utils/git.ts`. The changelog utility is an extension of `analyzeCommits()` that fetches more data and formats it differently.

---

## Common Pitfalls

### Pitfall 1: Breaking Change Detection Requires Body Scanning
**What goes wrong:** Only checking for `!` in the subject line misses `BREAKING CHANGE:` tokens in the commit body/footer.
**Why it happens:** The Conventional Commits spec defines two equivalent ways to mark breaking changes. Commits written before this convention (or by tools that emit body footers) use the footer form.
**How to avoid:** Fetch `%B` (raw body) and scan both the subject for `!` AND the body for the regex `/^BREAKING[- ]CHANGE:/m`.
**Warning signs:** Breaking changes appear in "Other" or "Changed" section instead of "Breaking Changes".

### Pitfall 2: Stale SHA Triggers an Infinite Loop
**What goes wrong:** If `generateChangelog` calls itself recursively on stale SHA (like `analyzeCommits` does), a bug in the fallback path could loop.
**Why it happens:** Mirroring the `analyzeCommits` graceful degradation pattern without a recursion guard.
**How to avoid:** The fallback should call with `sinceSha = undefined`, not by passing a different value. Use a `calledWithFallback` flag or a separate internal function to prevent double-recursion.
**Warning signs:** Process hangs or stack overflow when `lastDeployedCommitSha` is stale.

### Pitfall 3: Version in Filename vs. Full Version
**What goes wrong:** Writing `changelogs/1.2.3+7.md` — the `+7` build number is not valid in filenames on some systems (not `+`, which is legal, but confusing).
**Why it happens:** `readPubspecVersion` returns `{ version: '1.2.3', buildNumber: '7', fullVersion: '1.2.3+7' }`. Using `fullVersion` instead of `version` for the filename.
**How to avoid:** Always use `versionInfo.version` (the semver part) for the filename. Use `fullVersion` only in the file header if desired.
**Warning signs:** Changelog files named `1.2.3+7.md` instead of `1.2.3.md`.

### Pitfall 4: i18n Regeneration Required After Adding Changelog Namespace
**What goes wrong:** TypeScript type error: "Property 'changelog' does not exist on type 'TranslationFunctions'".
**Why it happens:** `typesafe-i18n` generates `i18n-types.ts` from the base translation at build time. Adding a new namespace without rebuilding leaves the types stale.
**How to avoid:** Add strings to both `en/index.ts` and `ar/index.ts`, then run `npm run build` before writing any code that references `L.changelog.*`.
**Warning signs:** TypeScript compiler error referencing `i18n-types.ts`.

### Pitfall 5: Dry-Run Must Not Write File OR Copy Clipboard
**What goes wrong:** In dry-run mode, the file is written or the clipboard is populated, violating the zero-side-effect contract.
**Why it happens:** Forgetting to gate both the `writeChangelogFile()` call AND the `clipboard.write()` call on `!dryRun`.
**How to avoid:** The `generateAndWriteChangelog` function must accept a `dryRun: boolean` parameter and skip both file write and clipboard copy when true.
**Warning signs:** `changelogs/1.2.3.md` exists after a `--dry-run` invocation.

### Pitfall 6: Deploy Orchestrator Changelog Must Not Block on Failure
**What goes wrong:** If `generateAndWriteChangelog` throws (e.g., git error, disk full), the entire deploy appears to fail even though the upload succeeded.
**Why it happens:** Changelog generation is a post-deploy bonus step, not a core requirement.
**How to avoid:** Wrap the changelog generation call in a try/catch in the orchestrator. Log a warning if it fails; never rethrow.
**Warning signs:** Successful deploy shows error exit code due to changelog write failure.

### Pitfall 7: Merge Commit Detection
**What goes wrong:** Merge commit subjects like "Merge branch 'feature/auth' into main" are not conventional commits, so they fall into "Other" — cluttering the changelog.
**Why it happens:** Forgetting `--no-merges` flag on the `git log` call.
**How to avoid:** Always include `--no-merges` in the git log arguments. Verify by checking the git.ts `analyzeCommits` implementation — it currently uses `['log', '--format=%s', ...]` without `--no-merges`, so this is a gap to close.
**Warning signs:** Changelog "Other" section full of "Merge branch..." entries.

### Pitfall 8: `execa` Rejects by Default — Use `reject: false`
**What goes wrong:** `execa` throws on non-zero exit codes by default. A repo with no commits (empty `sinceSha..HEAD` range) returns exit code 128, crashing the changelog generator.
**Why it happens:** Forgetting `reject: false` option.
**How to avoid:** Always use `{ cwd: projectPath, reject: false }` for git subprocess calls. Check `result.exitCode !== 0` explicitly. This is already the pattern in `analyzeCommits()`.
**Warning signs:** Unhandled promise rejection on first deploy (no `sinceSha` yet) or on repos with no commits in range.

---

## Code Examples

### Complete `generateAndWriteChangelog` Function Signature
```typescript
// Source: synthesized from execa 9.6.1 + fs-extra 11.3.3 + clipboardy 5.3.1 (all verified)
// File: src/utils/changelog.ts

export interface ChangelogOptions {
  projectPath: string;
  appName: string;
  version: string;         // semver only: "1.2.3"
  sinceSha?: string;       // undefined = full history (first deploy)
  dryRun?: boolean;
}

export interface ChangelogResult {
  markdown: string;        // full markdown content
  summary: string;         // compact terminal summary
  filePath?: string;       // undefined in dryRun mode
  clipboardCopied: boolean;
  sections: ChangelogSections;
}

export async function generateAndWriteChangelog(
  opts: ChangelogOptions
): Promise<ChangelogResult> {
  // 1. Fetch commits using execa with %x1e separator
  // 2. Parse each commit (type, scope, breaking, description)
  // 3. Categorize into sections
  // 4. Render markdown
  // 5. Write file (unless dryRun)
  // 6. Copy to clipboard (unless dryRun)
  // 7. Return result
}
```

### Git Log Command for Full Body
```typescript
// Source: git-scm.com/docs/pretty-formats (verified)
// %B = raw body (subject + blank line + body + footers combined)
// %x1e = ASCII 30 Record Separator — safe between commits
const args = [
  'log',
  '--format=%B%x1e',
  '--no-merges',
  ...(sinceSha ? [`${sinceSha}..HEAD`] : []),
];
const result = await execa('git', args, { cwd: projectPath, reject: false });
```

### Clipboardy Write
```typescript
// Source: clipboardy v5.3.1 (github.com/sindresorhus/clipboardy, verified)
// ESM import required; no CommonJS require
import clipboard from 'clipboardy';

await clipboard.write(markdownContent);  // Promise<void>
```

### Date Formatting for Changelog Header
```typescript
// ISO 8601 date — required by Keep a Changelog spec
function todayIso(): string {
  return new Date().toISOString().slice(0, 10); // "2026-02-24"
}
```

### Registering the Command in src/index.ts
```typescript
// Add after existing addCommand calls in src/index.ts
import { makeChangelogCommand } from './commands/changelog.js';

// In the command registration block:
program.addCommand(makeChangelogCommand());
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `copy-paste` npm (wraps pbcopy) | `clipboardy` | clipboardy 2016+, v5 2024 | clipboardy is the maintained successor; copy-paste is abandoned |
| Single `CHANGELOG.md` with all versions | Per-version files `changelogs/{version}.md` | Project decision | Simpler, no append logic, direct file-per-release |
| `standard-version` / `semantic-release` for changelog | Custom generation from `git log` | N/A — project-specific | These tools do too much (git tagging, version bumping); project already handles those |

**Deprecated/outdated:**
- `copy-paste` npm: Abandoned, last updated 2020. Use `clipboardy` instead.
- `conventional-commits-parser` (stream API): Overkill for this use case; requires piping git log through a Node.js stream.

---

## Open Questions

1. **Breaking Changes emoji in file vs. terminal**
   - What we know: CONTEXT.md says "marked with warning emoji" for the Breaking Changes section but the example file format shows plain `### Breaking Changes` with no emoji.
   - What's unclear: Does the warning emoji appear in the markdown FILE or only in the terminal summary?
   - Recommendation: No emoji in the file (matches the example format exactly). Show emoji only in terminal output for the Breaking Changes count: `"1 Breaking (!),"`. This is Claude's discretion.

2. **`docs` commit type bucket**
   - What we know: `docs` is a valid conventional commit type. CONTEXT.md only maps `feat`, `fix`, `refactor`, `perf`, `style`, `chore`, and excludes `ci`, `build`, `test`.
   - What's unclear: Should `docs` go to "Other" or "Changed"?
   - Recommendation: `docs` → "Other" (unmapped types fall to Other per the locked decision's last rule).

3. **Changelog on partial deploy (one platform failed)**
   - What we know: The locked decision says "generated AFTER successful upload". `hasAnySuccess` is the guard in the orchestrator.
   - What's unclear: If iOS succeeds but Android fails, should a changelog be generated?
   - Recommendation: Yes — generate if any platform succeeded (`hasAnySuccess` is already true). The SHA captured at deploy time reflects HEAD regardless of which platforms deployed. This is consistent with how `lastDeployedCommitSha` is currently saved.

4. **First deploy with no `sinceSha` — what does "full history" mean?**
   - What we know: When `sinceSha` is undefined, `analyzeCommits` runs `git log --format=%s` with no range, getting ALL commits.
   - What's unclear: On a project with hundreds of commits, the first changelog could be enormous.
   - Recommendation: Log a notice in the terminal ("No previous deploy found — including all commits"). Do not truncate silently. This is Claude's discretion territory for long changelogs, but the file should be complete.

---

## Sources

### Primary (HIGH confidence)
- `git-scm.com/docs/pretty-formats` (WebFetch verified) — `%B`, `%x1e`, `%s`, `%(trailers)` format specifiers
- `conventionalcommits.org/en/v1.0.0/` (WebFetch verified) — Spec: type, scope, `!` suffix, `BREAKING CHANGE:` footer
- `github.com/sindresorhus/clipboardy` (WebFetch verified) — v5.3.1 released 2026-02-24; `clipboard.write(text)` API; ESM only; MIT license
- `keepachangelog.com/en/1.1.0/` (WebFetch verified) — Section names, version header format `## [VERSION] - DATE`, ISO 8601 date

### Codebase (HIGH confidence — direct file reads)
- `/Users/mohd/Projects/deployCLI/src/utils/git.ts` — `analyzeCommits()`: existing `sinceSha..HEAD` range, graceful fallback, `execa` usage pattern
- `/Users/mohd/Projects/deployCLI/src/types/config.ts` — `ProjectConfig.lastDeployedCommitSha` field already exists (no schema change needed for LOG-03)
- `/Users/mohd/Projects/deployCLI/src/utils/deploy-orchestrator.ts` — Step 5 (config auto-save): existing SHA capture logic; Step 6 insertion point
- `/Users/mohd/Projects/deployCLI/src/utils/config.ts` — `saveProjectConfig`, `ensureDir` pattern
- `/Users/mohd/Projects/deployCLI/src/utils/pubspec.ts` — `readPubspecVersion` returns `{ version, buildNumber, fullVersion }`
- `/Users/mohd/Projects/deployCLI/src/ui/menu.ts` — `MainMenuChoice` type, Tools group location for changelog entry
- `/Users/mohd/Projects/deployCLI/src/i18n/en/index.ts` — existing i18n namespace structure
- `/Users/mohd/Projects/deployCLI/package.json` — installed dependencies; confirms `execa`, `fs-extra`, `chalk`, `commander`, `typesafe-i18n` all present

### Secondary (MEDIUM confidence)
- WebSearch: clipboardy npm (4.2M weekly downloads, last updated Sep 2025) — widely used, active maintenance confirmed
- WebSearch: conventional-commits-parser npm — considered and rejected (overkill for this use case)
- WebSearch: `%x1e` record separator technique — confirmed by multiple git parsing tools (node-gitlog, git-js) as standard practice

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — `execa`, `fs-extra`, `chalk` already installed; `clipboardy` version confirmed from live GitHub README; no guessing
- Architecture: HIGH — git.ts establishes the exact pattern; `analyzeCommits` is the direct predecessor to the new `generateChangelog`; all integration points confirmed by reading source files
- Pitfalls: HIGH — all pitfalls derive from reading existing codebase code (execa reject:false, i18n regeneration, dry-run guards, merge commits) or from the verified Conventional Commits spec (body footer scanning)
- Clipboard: HIGH — clipboardy v5.3.1 API confirmed via live GitHub README (released same day as research)

**Research date:** 2026-02-24
**Valid until:** 2026-03-24 (stable libraries; clipboardy at v5.3.1 is recent and stable)
