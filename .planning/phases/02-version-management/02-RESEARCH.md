# Phase 2: Version Management - Research

**Researched:** 2026-02-24
**Domain:** Flutter pubspec.yaml version manipulation, semver arithmetic, git conventional commit analysis, interactive CLI prompts
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Bump selection experience
- List shows each option with resulting version: `patch  1.2.3+5 → 1.2.4+6`
- Options: build, patch, minor, major, custom
- Last used bump type is pre-selected with `(last used)` label next to it
- Custom version requires full X.Y.Z format — partial input rejected with error message
- Custom version must be greater than current version — lower versions rejected
- Confirmation screen before writing to pubspec.yaml, formatted as:
  ```
    Type:    patch
    Current: 1.2.3+5
    New:     1.2.4+6

  Apply? (Y/n)
  ```
- If bump is lower than smart suggestion, confirmation screen shows warning: `⚠ Commits suggest minor`
- After successful write: single line success message `✓ Version updated: 1.2.3+5 → 1.2.4+6`
- Current version displayed as separate line ABOVE the bump list
- Commit count since last version change shown: `12 commits since last version change`
- Interactive only — no `--patch`/`--minor` CLI flags
- When invoked from terminal (`deploy version`): shows current version info, then asks `Bump version? (Y/n)` — can be used as view-only command
- When invoked from TUI menu: returns to main menu after bump (Phase 5 handles this)

#### Build number calculation
- New build number = max(current pubspec, last published in config) + 1 — always advances

#### Build number protection
- Check happens BEFORE showing bump list (not after selection)
- When conflict detected: show warning with platform breakdown and ask for confirmation
  - Detail level: `Last published: 7 (iOS: 7, Android: 5)`
- If user approves correction: numbers in bump list are updated to reflect corrected build number (single write with bump, not separate write)
- For new projects with no published build number in config: show light hint `ℹ No published build number stored — protection inactive`
- Build number check also runs during deploy commands (ios/android) — not just version screen
- During deploy, if conflict detected: offer to correct and continue (not block entirely)
- Published build number source: config file locally, auto-updated from store APIs after each successful deploy

#### Smart bump warnings
- Suggested bump option highlighted with `← suggested` label in the list
- Commit analysis shows breakdown: `Commits: 3 feat, 2 fix → suggested minor`
- Supported conventional commit types for analysis: feat → minor, fix → patch, BREAKING CHANGE → major (basic set only)
- If no conventional commits found: show `ℹ No conventional commits found — suggestion unavailable`
- Priority when suggestion conflicts with last-used: Claude's Discretion

#### Version display
- Version info block shows:
  ```
    Current:     1.2.3+5
    Published:   1.2.2+4 (iOS: 1.2.2+4, Android: 1.2.2+3)
    Commits:     12 since last deploy
    Last deploy: 2 days ago (Feb 22)
    File:        /Users/mohd/Projects/myapp/pubspec.yaml
  ```
- When no published version: `Published: — (no published version)`
- Last deploy date format: relative + absolute — `2 days ago (Feb 22)`
- pubspec.yaml path shown as full absolute path

### Claude's Discretion
- View-only mode implementation details (how `No` at "Bump version?" behaves)
- Priority resolution when smart suggestion conflicts with last-used bump type (which gets cursor vs which gets label)
- Commit analysis reference point (last deploy SHA vs last tag vs last version change)

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

## Summary

Phase 2 is a self-contained version management screen that reads/writes Flutter's `pubspec.yaml`, computes semver bumps, enforces build number safety, and analyzes git commits for bump suggestions. All the necessary libraries (`semver`, `js-yaml`, `@inquirer/prompts`, `execa`) are already installed. No new npm packages are needed.

The most architecturally significant decision is the pubspec write strategy: `js-yaml` must be used to **read and parse** the file (per prior decision, no regex reading), but `yaml.dump()` must **not** be used to write back — it strips single quotes from strings like `publish_to: 'none'` which corrupts Flutter-specific YAML. The correct pattern is a targeted regex line replacement that touches only the `version:` line while preserving every other byte of the file.

The phase requires three new files: `src/commands/version.ts` (command entry point and UI flow), `src/utils/git.ts` (git commit analysis utilities), and type additions to `src/types/config.ts`. The `src/utils/pubspec.ts` utility needs to be extended with a write function and a minor bug fix. The i18n system requires adding a `version` translation namespace to both `en/index.ts` and `ar/index.ts`, followed by regenerating types.

**Primary recommendation:** Implement the version screen as a single command file with an explicit sequential flow — dashboard display, build number check, bump selection, confirmation, write — with each concern extracted into focused utility functions that are also callable from future deploy commands.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `js-yaml` | 4.1.1 | Parse pubspec.yaml to extract version | Already installed; prior decision locks this (no regex parsing) |
| `semver` | 7.7.4 | Compute bumped version strings, validate custom input | Already installed; handles X.Y.Z arithmetic, valid(), gt(), inc() |
| `@inquirer/prompts` | 8.3.0 | `select` for bump list, `input` for custom, `confirm` for Y/n prompts | Already installed; used in Phase 1 |
| `execa` | 9.6.1 | Run `git log` and `git rev-list` for commit analysis | Already installed; used in checks.ts |
| `fs-extra` | 11.3.3 | Atomic write (temp file + rename) for pubspec.yaml | Already installed; used for all config writes |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `chalk` | 5.6.2 | Color the version dashboard labels and warning messages | Via `theme` object already in `src/ui/theme.ts` |
| `typesafe-i18n` | 5.27.1 | Bilingual strings for all new version UI text | Add keys to `en/index.ts`, run `typesafe-i18n`, add to `ar/index.ts` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| regex line replacement for write | `yaml.dump()` | `yaml.dump()` strips single quotes from `publish_to: 'none'`, breaking Flutter conventions |
| `semver.inc()` for X.Y.Z part | Manual string arithmetic | `semver` handles all edge cases (pre-release, leading zeros); already installed |

**Installation:** No new packages needed. All dependencies are already present.

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── commands/
│   └── version.ts          # NEW: makeVersionCommand(), full interactive flow
├── utils/
│   ├── pubspec.ts           # EXTEND: add writePubspecVersion(), fix String() coercion
│   └── git.ts              # NEW: analyzeCommits(), getCommitCount()
└── types/
    └── config.ts            # EXTEND: add lastPublishedVersion, lastPublishedIosBuildNumber,
                             #          lastPublishedAndroidBuildNumber fields
```

### Pattern 1: Safe pubspec.yaml version write

**What:** Read with `js-yaml`, write with a single regex line replacement. Never use `yaml.dump()` on the entire document.

**When to use:** Any time you need to write back to pubspec.yaml.

**Why:** `yaml.dump()` normalizes the entire document and strips single-quoted strings. A Flutter pubspec commonly has `publish_to: 'none'` and SDK constraints like `sdk: '>=3.0.0 <4.0.0'` that depend on specific quoting. Line replacement is safe because only one line changes.

**Example:**
```typescript
// Source: verified by direct test in this project
export async function writePubspecVersion(
  projectPath: string,
  newVersion: string  // e.g. "1.2.4+6"
): Promise<void> {
  const pubspecPath = path.join(projectPath, 'pubspec.yaml');
  const content = await fs.readFile(pubspecPath, 'utf8');
  const updated = content.replace(/^([ \t]*version:[ \t]*)\S+/m, '$1' + newVersion);
  if (updated === content) {
    throw new Error('version: line not found in pubspec.yaml');
  }
  // Atomic write (same pattern as config writes in utils/config.ts)
  const tmp = pubspecPath + '.tmp';
  await fs.writeFile(tmp, updated, 'utf8');
  await fs.rename(tmp, pubspecPath);
}
```

### Pattern 2: Semver arithmetic (Flutter build number is NOT part of semver)

**What:** Strip the `+buildNumber` before passing to `semver`, reattach afterward. `semver.valid('1.2.3+5')` returns `'1.2.3'` (strips build) and `semver.inc()` only operates on X.Y.Z.

**Example:**
```typescript
// Source: verified by direct test with semver@7.7.4
function computeNewVersion(
  currentSemver: string,  // "1.2.3" (no build number)
  currentBuild: number,
  lastPublishedBuild: number,
  bumpType: 'build' | 'patch' | 'minor' | 'major'
): { newSemver: string; newBuild: number } {
  const protectedBuild = Math.max(currentBuild, lastPublishedBuild) + 1;

  if (bumpType === 'build') {
    return { newSemver: currentSemver, newBuild: protectedBuild };
  }
  const bumped = semver.inc(currentSemver, bumpType)!;
  return { newSemver: bumped, newBuild: 1 };  // build resets to 1 on version bumps
}
// Result string: `${newSemver}+${newBuild}` → "1.2.4+6"
```

**Build number protection rule (from locked decisions):**
```typescript
// New build = max(current pubspec build, last published build) + 1
const newBuild = Math.max(currentBuildNumber, lastPublishedBuildNumber) + 1;
```

### Pattern 3: `@inquirer/select` with `default` by value

**What:** The `default` parameter in `@inquirer/select` is matched by **value** (not index). Confirmed by source inspection: `items.findIndex((item) => isSelectable(item) && item.value === config.default)`.

**Example:**
```typescript
// Source: @inquirer/select@5.1.0 dist/index.js + Context7 /sboudrias/inquirer.js
import { select } from '@inquirer/prompts';

type BumpType = 'build' | 'patch' | 'minor' | 'major' | 'custom';

const bumpType = await select<BumpType>({
  message: 'Select bump type:',
  choices: [
    { name: `build   ${current} → ${buildResult}`, value: 'build' as const },
    { name: `patch   ${current} → ${patchResult}`, value: 'patch' as const },
    { name: `minor   ${current} → ${minorResult}`, value: 'minor' as const },
    { name: `major   ${current} → ${majorResult}`, value: 'major' as const },
    { name: 'custom  (enter manually)', value: 'custom' as const },
  ],
  default: config.lastBumpPreference ?? 'patch',  // pre-selects by value match
});
```

**Decoration for labels** (`(last used)` and `← suggested`): These are appended to the choice `name` string at construction time — no special API needed.

### Pattern 4: Git conventional commit analysis

**What:** Run `git log --format=%s` scoped to commits since the `lastDeployedCommitSha` stored in `ProjectConfig`. When no SHA is stored, fall back to all commits.

**Example:**
```typescript
// Source: verified by direct execa test in this project
import { execa } from 'execa';

interface CommitAnalysis {
  featCount: number;
  fixCount: number;
  breakingCount: number;
  totalCount: number;
  suggested: 'build' | 'patch' | 'minor' | 'major' | null;
}

export async function analyzeCommits(
  projectPath: string,
  sinceSha?: string
): Promise<CommitAnalysis> {
  const args = sinceSha
    ? ['log', '--format=%s', `${sinceSha}..HEAD`]
    : ['log', '--format=%s'];

  const result = await execa('git', args, { cwd: projectPath, reject: false });
  if (result.exitCode !== 0) {
    // SHA may no longer exist (rebase/force push) — fall back gracefully
    return analyzeCommits(projectPath, undefined);
  }

  const subjects = result.stdout.split('\n').filter(Boolean);
  let featCount = 0, fixCount = 0, breakingCount = 0;

  for (const s of subjects) {
    if (/^(\w+)(\(.+\))?!:/.test(s) || s.includes('BREAKING CHANGE')) {
      breakingCount++;
    } else if (/^feat(\(.+\))?:/.i.test(s)) {
      featCount++;
    } else if (/^fix(\(.+\))?:/.i.test(s)) {
      fixCount++;
    }
  }

  let suggested: CommitAnalysis['suggested'] = null;
  if (breakingCount > 0) suggested = 'major';
  else if (featCount > 0) suggested = 'minor';
  else if (fixCount > 0) suggested = 'patch';

  return { featCount, fixCount, breakingCount, totalCount: subjects.length, suggested };
}
```

**Commit count for display** (`12 commits since last deploy`):
```typescript
const countResult = await execa('git', ['rev-list', '--count', `${sha}..HEAD`],
  { cwd: projectPath, reject: false });
const count = parseInt(countResult.stdout.trim(), 10) || 0;
```

### Pattern 5: Confirmation screen layout

**What:** Print key-value pairs with aligned colons before calling `confirm()`.

```typescript
// Source: locked decision from CONTEXT.md
function printConfirmationScreen(
  bumpType: string,
  currentVersion: string,
  newVersion: string,
  warning?: string
): void {
  console.log();
  console.log(`  Type:    ${bumpType}`);
  console.log(`  Current: ${currentVersion}`);
  console.log(`  New:     ${newVersion}`);
  if (warning) {
    console.log();
    console.log(`  ${theme.warning(warning)}`);
  }
  console.log();
}
// Then: const confirmed = await confirm({ message: 'Apply?', default: true });
```

### Pattern 6: i18n addition workflow

**What:** Add keys to `src/i18n/en/index.ts` as `BaseTranslation`, run `npm run i18n:generate` to regenerate `i18n-types.ts`, then add corresponding Arabic translations to `src/i18n/ar/index.ts`.

**Critical:** Run `typesafe-i18n` code generation BEFORE TypeScript compilation. The build script (`"build": "typesafe-i18n && tsup"`) already does this. During development, run `npm run i18n:generate` manually after adding new keys.

```typescript
// In src/i18n/en/index.ts — add a 'version' namespace:
version: {
  title: 'Version Management',
  currentLabel: 'Current',
  publishedLabel: 'Published',
  commitsLabel: 'Commits',
  lastDeployLabel: 'Last deploy',
  fileLabel: 'File',
  noPublished: '— (no published version)',
  commitsSince: '{count:number} commits since last deploy',
  bumpVersion: 'Bump version?',
  noBump: 'No version change.',
  bumpTitle: 'Select bump type:',
  lastUsed: '(last used)',
  suggested: '← suggested',
  confirmType: 'Type',
  confirmCurrent: 'Current',
  confirmNew: 'New',
  warningLower: '⚠ Commits suggest {suggested:string}',
  buildConflictWarning: 'Build number conflict detected',
  buildConflictDetail: 'Last published: {build:number} (iOS: {ios:number}, Android: {android:number})',
  buildNoProtection: 'ℹ No published build number stored — protection inactive',
  noConventional: 'ℹ No conventional commits found — suggestion unavailable',
  commitAnalysis: 'Commits: {feats:number} feat, {fixes:number} fix → suggested {suggested:string}',
  versionUpdated: '✓ Version updated: {from:string} → {to:string}',
},
```

### Anti-Patterns to Avoid

- **Using `yaml.dump()` for write-back:** Strips single quotes and reformats the entire document. `publish_to: 'none'` becomes `publish_to: none` which changes the YAML semantics.
- **Using regex to READ the version:** Prior decision prohibits this. Always use `yaml.load()` for parsing.
- **Calling `semver.inc()` on the full Flutter version string:** `semver.inc('1.2.3+5', 'patch')` returns `null`. Must strip the `+buildNumber` suffix first.
- **Not coercing `doc.version` to string:** `js-yaml` can parse a value like `version: 1.0` as a JavaScript number. Always call `String(doc.version)` before splitting on `+`.
- **Writing build number in a separate file write from the version bump:** The locked decision requires a single atomic write combining the corrected build number and the bumped version.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Semver version validation | Custom X.Y.Z regex | `semver.valid()` | Handles leading zeros, coercion, pre-release edge cases |
| Version comparison | String comparison | `semver.gt()` | String "1.10.0" > "1.9.0" fails with lexicographic comparison |
| Semver incrementing | String split/reassemble | `semver.inc(v, 'patch')` | Handles 0.0.9 → 0.0.10 and all edge cases |
| Atomic file write | `fs.writeFile()` directly | `fs.writeFile(tmp) + fs.rename()` | Direct write leaves corrupt file on crash mid-write |
| Conventional commit regex | Custom parser | Three targeted regexes (feat/fix/breaking) | Only basic set needed; no heavy parser warranted |

**Key insight:** The hardest part of this phase is not the semver logic — it's the pubspec.yaml write safety. The write pattern (read raw bytes, replace one line, write raw bytes back) is non-obvious but critical.

---

## Common Pitfalls

### Pitfall 1: `yaml.dump()` corrupts pubspec.yaml
**What goes wrong:** Writing `yaml.dump(doc)` back to pubspec.yaml removes single-quoted strings (`publish_to: 'none'` → `publish_to: none`), strips blank lines that Flutter tooling may rely on, and reformats SDK version constraints.
**Why it happens:** `yaml.dump()` serializes a JavaScript object, not a round-trip of the original text.
**How to avoid:** Use regex line replacement: `content.replace(/^([ \t]*version:[ \t]*)\S+/m, '$1' + newVersion)`. Only the version line changes; everything else is untouched.
**Warning signs:** If your test pubspec.yaml loses quotes after a version write.

### Pitfall 2: `semver` ignores Flutter build numbers
**What goes wrong:** `semver.valid('1.2.3+5')` returns `'1.2.3'` (strips the build suffix silently). `semver.inc('1.2.3+5', 'patch')` returns `null`.
**Why it happens:** The `+` suffix in semver spec denotes build metadata and semver discards it for comparison. Flutter repurposes `+N` for an integer build number — not the same thing.
**How to avoid:** Always split on `+` before passing to semver: `const [semverPart] = version.split('+')`. Manage the build number as a separate integer.
**Warning signs:** `semver.inc()` returning `null`.

### Pitfall 3: `doc.version` parsed as a JavaScript number
**What goes wrong:** A pubspec with `version: 1.0` (missing patch) causes `js-yaml` to parse `doc.version` as the number `1`. Calling `.split('+')` on a number throws.
**Why it happens:** YAML `1.0` is a valid float literal.
**How to avoid:** Always coerce: `String(doc.version).split('+')`. The existing `readPubspecVersion` in `pubspec.ts` is missing this guard — fix it in this phase.
**Warning signs:** TypeError on `.split` when testing against unusual pubspec files.

### Pitfall 4: Build number check timing
**What goes wrong:** Showing the bump list before checking the build number, then informing the user of a correction after they've already selected. The locked decision requires the check to happen BEFORE the list is shown so the list displays the already-corrected numbers.
**Why it happens:** Temptation to show the list immediately and handle protection as a post-selection step.
**How to avoid:** The execution order must be: (1) read current version, (2) run build number check, (3) compute corrected build number, (4) build the choices array with corrected numbers, (5) show the list.

### Pitfall 5: Stale lastDeployedCommitSha causes git error
**What goes wrong:** If `lastDeployedCommitSha` points to a commit that no longer exists (force push, rebase, history rewrite), `git rev-list ${sha}..HEAD` exits with code 128.
**Why it happens:** SHA stored at deploy time, repo history can change.
**How to avoid:** Check `result.exitCode` before using the output. If non-zero, fall back to analyzing all commits (no `sha..HEAD` range). This is a graceful degradation, not a crash.

### Pitfall 6: `@inquirer/select` `default` must match a choice value exactly
**What goes wrong:** If `config.lastBumpPreference` is `undefined`, passing `default: undefined` to select causes it to fall back to the first item in the list — fine, but `undefined` must not be passed as a value.
**Why it happens:** The source does `items.findIndex(item => item.value === config.default)` — if `config.default` is `undefined`, no item matches, and it falls back to `bounds.first`.
**How to avoid:** Use nullish coalescing: `default: config.lastBumpPreference ?? 'patch'`. This ensures a valid value is always passed.

---

## Code Examples

### Complete version string computation
```typescript
// Source: verified by direct test in this project
import semver from 'semver';

type BumpType = 'build' | 'patch' | 'minor' | 'major';

function computeBumpResult(
  currentFullVersion: string,     // "1.2.3+5"
  bumpType: BumpType,
  lastPublishedBuildNumber: number  // from config, 0 if never published
): string {
  const [semverPart, buildStr = '1'] = currentFullVersion.split('+');
  const currentBuild = parseInt(buildStr, 10);
  const protectedBuild = Math.max(currentBuild, lastPublishedBuildNumber) + 1;

  if (bumpType === 'build') {
    return `${semverPart}+${protectedBuild}`;
  }
  const newSemver = semver.inc(semverPart, bumpType)!;
  return `${newSemver}+1`;  // build resets to 1 on version bump
}

// Examples:
// computeBumpResult('1.2.3+5', 'build', 7)  → '1.2.3+8'  (max(5,7)+1=8)
// computeBumpResult('1.2.3+5', 'patch', 0)  → '1.2.4+1'
// computeBumpResult('1.2.3+5', 'minor', 0)  → '1.3.0+1'
// computeBumpResult('1.2.3+5', 'major', 0)  → '2.0.0+1'
```

### Custom version validation
```typescript
// Source: verified semver@7.7.4 in this project
import semver from 'semver';

function validateCustomVersion(input: string, currentSemver: string): true | string {
  if (!semver.valid(input)) {
    return 'Enter a full version in X.Y.Z format (e.g. 2.0.0)';
  }
  if (!semver.gt(input, currentSemver)) {
    return `Version must be greater than current (${currentSemver})`;
  }
  return true;
}
// Use with: await input({ message: 'Enter version (X.Y.Z):', validate: validateCustomVersion })
```

### Version dashboard display
```typescript
// Source: locked decision from CONTEXT.md
function printVersionDashboard(
  currentVersion: string,         // "1.2.3+5"
  publishedVersion: string | null, // "1.2.2+4" or null
  publishedIosBuild: number | null,
  publishedAndroidBuild: number | null,
  commitCount: number,
  lastDeployedAt: string | null,  // ISO date string
  pubspecPath: string
): void {
  console.log();
  const pad = 12; // for aligned columns
  console.log(`  ${'Current:'.padEnd(pad)} ${theme.value(currentVersion)}`);

  if (publishedVersion) {
    const iosPart = publishedIosBuild != null ? ` (iOS: ${publishedIosBuild}, Android: ${publishedAndroidBuild})` : '';
    console.log(`  ${'Published:'.padEnd(pad)} ${theme.dim(publishedVersion + iosPart)}`);
  } else {
    console.log(`  ${'Published:'.padEnd(pad)} ${theme.dim('— (no published version)')}`);
  }

  console.log(`  ${'Commits:'.padEnd(pad)} ${theme.dim(`${commitCount} since last deploy`)}`);

  if (lastDeployedAt) {
    const formatted = formatDeployDate(lastDeployedAt);  // "2 days ago (Feb 22)"
    console.log(`  ${'Last deploy:'.padEnd(pad)} ${theme.dim(formatted)}`);
  } else {
    console.log(`  ${'Last deploy:'.padEnd(pad)} ${theme.dim('never')}`);
  }

  console.log(`  ${'File:'.padEnd(pad)} ${theme.hint(pubspecPath)}`);
  console.log();
}
```

### Bump list with labels
```typescript
// Source: locked decision + @inquirer/select API from Context7
import { select } from '@inquirer/prompts';

type BumpChoice = 'build' | 'patch' | 'minor' | 'major' | 'custom';

async function promptBumpType(
  currentVersion: string,
  bumpResults: Record<BumpChoice, string>,  // pre-computed result strings
  lastUsed: BumpChoice | undefined,
  suggested: BumpChoice | null
): Promise<BumpChoice> {
  const label = (type: BumpChoice): string => {
    const parts: string[] = [];
    if (type === lastUsed) parts.push('(last used)');
    if (type === suggested) parts.push('← suggested');
    return parts.length > 0 ? '  ' + parts.join(' ') : '';
  };

  return select<BumpChoice>({
    message: 'Select bump type:',
    choices: (['build', 'patch', 'minor', 'major'] as const).map((t) => ({
      name: `${t.padEnd(7)} ${currentVersion} → ${bumpResults[t]}${label(t)}`,
      value: t,
    })).concat([{ name: 'custom  (enter manually)', value: 'custom' }]),
    default: lastUsed ?? 'patch',
  });
}
```

### Date formatter for version dashboard
```typescript
// New function (extends existing formatTimeAgo in src/ui/prompts.ts or a new util)
function formatDeployDate(isoDate: string): string {
  const date = new Date(isoDate);
  const diffMs = Date.now() - date.getTime();
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor(diffMs / 3600000);
  const minutes = Math.floor(diffMs / 60000);

  let relative: string;
  if (minutes < 60) relative = 'just now';
  else if (hours < 24) relative = `${hours} hour${hours > 1 ? 's' : ''} ago`;
  else if (days === 1) relative = '1 day ago';
  else if (days < 30) relative = `${days} days ago`;
  else relative = `${Math.floor(days / 30)} months ago`;

  const absolute = date.toLocaleDateString('en', { month: 'short', day: 'numeric' });
  return `${relative} (${absolute})`;
}
// "2 days ago (Feb 22)"
```

---

## Config Type Extensions Required

The `ProjectConfig` interface in `src/types/config.ts` needs three new optional fields:

```typescript
// Add to ProjectConfig in src/types/config.ts
lastPublishedVersion?: string;                // e.g. "1.2.2+4" — for Published: display line
lastPublishedIosBuildNumber?: number;          // e.g. 7 — for "iOS: 7" in conflict display
lastPublishedAndroidBuildNumber?: number;      // e.g. 5 — for "Android: 5" in conflict display
```

**Existing fields already sufficient:**
- `lastBumpPreference?: 'build' | 'patch' | 'minor' | 'major'` — covers VER-09 (pre-selects last bump type)
- `lastDeployedCommitSha?: string` — reference point for commit analysis (Claude's Discretion area)
- `lastDeployedAt?: string` — for `Last deploy: 2 days ago (Feb 22)` display

**Build number protection source:** The config stores `lastPublishedIosBuildNumber` and `lastPublishedAndroidBuildNumber` separately. The protection check uses `Math.max(lastPublishedIosBuildNumber ?? 0, lastPublishedAndroidBuildNumber ?? 0)` as the effective `lastPublishedBuildNumber`.

---

## Claude's Discretion Recommendations

### 1. View-only mode behavior (how "No" at "Bump version?" behaves)
**Recommendation:** When user answers No, print a single dim line `No version change.` and exit cleanly (process returns, no error code). This matches the spirit of "can be used as view-only command" — the dashboard info was already shown, the user got value, graceful exit is appropriate.

### 2. Priority resolution when smart suggestion conflicts with last-used
**Recommendation:** Cursor position (the pre-selected row) follows **last-used** since that reflects the user's habitual choice. The `← suggested` label appears on the suggested option regardless of whether it's also the default. This means last-used and suggested can appear on the same row (showing both labels) or different rows. The user sees both signals and makes an informed choice.

### 3. Commit analysis reference point
**Recommendation:** Use `lastDeployedCommitSha` as the reference point. Rationale: this SHA is already stored in `ProjectConfig`, it's defined as "last deployed" which is semantically correct for "how much has changed since we last shipped", and it gracefully degrades (falls back to all commits) when the SHA is stale or missing. The `lastDeployedAt` timestamp is used only for display — the SHA is used for git operations.

---

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| `yaml.dump()` round-trip | Regex line replacement | Prevents pubspec corruption |
| Manual `semver` string math | `semver.inc()` | Handles all edge cases correctly |
| Passing SHA directly to git when it may not exist | Check exit code, fall back to full log | Graceful degradation instead of crash |

---

## Open Questions

1. **`version` command name vs. the `--version` flag**
   - What we know: Commander uses `.version('0.1.0')` to register `--version` flag on the root program. There is also a planned `version` subcommand.
   - What's unclear: Do these conflict? `program.version()` registers `--version`; `program.addCommand(makeVersionCommand())` registers `version` as a subcommand. Commander handles these independently.
   - Recommendation: No conflict. The `--version` flag on the root program is separate from the `version` subcommand. Confirmed by Commander's architecture: flags are on the option object, subcommands are on the command tree.

2. **Conventional commit analysis scope: all commits or just project-path-scoped?**
   - What we know: `git log` without `--` path filter runs on the entire repo, not just files under `projectPath`.
   - What's unclear: If the git repo contains multiple Flutter projects, commits to project A could affect suggestion for project B's version command.
   - Recommendation: For Phase 2, use unscoped `git log` (simpler, works for the typical single-project repo). Add `-- ${projectPath}` path filter only if this becomes a problem in Phase 5+.

---

## Sources

### Primary (HIGH confidence)
- Direct code inspection: `/Users/mohd/Projects/deployCLI/node_modules/@inquirer/select/dist/index.js` — `default` is matched by value, not index
- Direct test: `semver@7.7.4` — `inc()`, `valid()`, `gt()`, behavior with `+build` suffix
- Direct test: `js-yaml@4.1.1` — `yaml.dump()` strips single quotes, confirmed
- Direct test: regex line replacement — verified preserves all formatting
- Direct test: `execa@9.6.1` + git — `rev-list --count`, `log --format=%s`, exit code 128 on bad SHA
- Context7 `/sboudrias/inquirer.js` — select API, input validate API, confirm default behavior

### Secondary (MEDIUM confidence)
- Source inspection: `@inquirer/confirm/dist/index.js` — `defaultValue !== false` means default `true` = Y, `false` = n

### Tertiary (LOW confidence)
- None

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages verified by direct execution in the project
- Architecture: HIGH — patterns verified by test, sourced from existing project conventions
- Pitfalls: HIGH — all confirmed by direct code/test (not assumed)
- i18n workflow: HIGH — confirmed by reading `.typesafe-i18n.json` and existing en/ar translation files

**Research date:** 2026-02-24
**Valid until:** 2026-03-24 (stable libraries, 30-day validity)

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| VER-01 | CLI reads version from pubspec.yaml (format: X.Y.Z+buildNumber) using YAML parser (not regex) | `js-yaml` `yaml.load()` already used in `readPubspecVersion()`; extend with `String()` coercion fix and expose raw content for write-back |
| VER-02 | User can bump build number only (1.0.0+1 → 1.0.0+2) | `computeBumpResult(v, 'build', lastPublished)` — keeps semver part, advances build using max protection formula |
| VER-03 | User can bump patch version (1.0.0 → 1.0.1, build number resets) | `semver.inc(semverPart, 'patch')` + hardcode new build to `1` |
| VER-04 | User can bump minor version (1.0.0 → 1.1.0, build number resets) | `semver.inc(semverPart, 'minor')` + hardcode new build to `1` |
| VER-05 | User can bump major version (1.0.0 → 2.0.0, build number resets) | `semver.inc(semverPart, 'major')` + hardcode new build to `1` |
| VER-06 | User can enter a custom version manually | `@inquirer/prompts` `input()` with `validate` calling `semver.valid()` and `semver.gt()` |
| VER-07 | CLI validates build number is greater than last published (stored in config) | `Math.max(currentBuild, lastPublishedIosBuildNumber, lastPublishedAndroidBuildNumber) + 1`; new `ProjectConfig` fields needed |
| VER-08 | CLI auto-fixes build number if current ≤ last published | Protection runs before showing list; corrected build number shown in choices; single atomic write |
| VER-09 | CLI remembers last bump type preference per project | `config.lastBumpPreference` already exists in `ProjectConfig`; save via `saveProjectConfig()` after successful bump |
| VER-10 | CLI shows version selection prompt with remembered default (skipped if --version flag provided) | `select()` with `default: config.lastBumpPreference ?? 'patch'`; the `--version` flag on root program is separate from the `version` subcommand |
| VER-11 | CLI analyzes git commits since last tag and warns if bump level seems insufficient | `git log --format=%s ${lastDeployedCommitSha}..HEAD` + regex for `feat:`, `fix:`, `BREAKING`; graceful fallback on bad SHA |
| VER-12 | Smart bump warning is informational only — does not block deployment | `← suggested` label in list is display-only; warning in confirmation screen is display-only; user proceeds regardless of suggestion |
</phase_requirements>
