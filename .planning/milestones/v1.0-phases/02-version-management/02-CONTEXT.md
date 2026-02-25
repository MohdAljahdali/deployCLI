# Phase 2: Version Management - Context

**Gathered:** 2026-02-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Read/write pubspec.yaml versions, semver bump operations with interactive selection, build number validation against published versions, and smart bump suggestions based on conventional commit analysis. The version command is interactive-only (no CLI flags for bump type). TUI integration and deployment flows belong to Phase 5.

</domain>

<decisions>
## Implementation Decisions

### Bump selection experience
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

### Build number calculation
- New build number = max(current pubspec, last published in config) + 1 — always advances

### Build number protection
- Check happens BEFORE showing bump list (not after selection)
- When conflict detected: show warning with platform breakdown and ask for confirmation
  - Detail level: `Last published: 7 (iOS: 7, Android: 5)`
- If user approves correction: numbers in bump list are updated to reflect corrected build number (single write with bump, not separate write)
- For new projects with no published build number in config: show light hint `ℹ No published build number stored — protection inactive`
- Build number check also runs during deploy commands (ios/android) — not just version screen
- During deploy, if conflict detected: offer to correct and continue (not block entirely)
- Published build number source: config file locally, auto-updated from store APIs after each successful deploy

### Smart bump warnings
- Suggested bump option highlighted with `← suggested` label in the list
- Commit analysis shows breakdown: `Commits: 3 feat, 2 fix → suggested minor`
- Supported conventional commit types for analysis: feat → minor, fix → patch, BREAKING CHANGE → major (basic set only)
- If no conventional commits found: show `ℹ No conventional commits found — suggestion unavailable`
- Priority when suggestion conflicts with last-used: Claude's Discretion

### Version display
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

</decisions>

<specifics>
## Specific Ideas

- Bump list visual style inspired by the mockup: aligned columns with arrow showing transformation
- Confirmation screen uses indented key-value format (Type/Current/New) — not a single line
- The version screen should feel like a dashboard: current state at top, then action below
- "12 commits since last version change" serves as a quick health check — tells the user how much has changed

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-version-management*
*Context gathered: 2026-02-24*
