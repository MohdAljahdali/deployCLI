# Phase 6: Changelog - Context

**Gathered:** 2026-02-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Generate a changelog from git commits after each deployment, categorized by conventional commit type, with SHA-anchored deduplication to prevent duplicate entries across successive releases. Includes a standalone `changelog` command and integration into the deploy flow.

</domain>

<decisions>
## Implementation Decisions

### Changelog destination
- Print a summary to terminal AND write a full changelog file
- Terminal output: compact summary showing counts per category + file path (e.g., "5 Added, 3 Fixed, 2 Changed → changelogs/1.2.3.md")
- File: one file per release at `changelogs/{version}.md` in the Flutter project root (e.g., `changelogs/1.2.3.md`)
- Auto-copy changelog content to clipboard after generation (for pasting into App Store Connect / Play Console)
- Changelog file language: always English (commit messages are English; category headers are English)

### Commit parsing and categorization
- Categories: Added (feat), Fixed (fix), Changed (refactor/perf/style/chore), Other (non-conventional commits)
- Breaking Changes: dedicated section at the top, separate from other categories (marked with warning emoji)
- Scopes: displayed in entries — `(auth) Add login screen` format
- Merge commits: excluded from changelog
- Excluded commit types: `ci`, `build`, `test` — never appear in changelog
- Non-conventional commits: appear under "Other Changes" section (not ignored)

### Display and formatting
- No commit hashes in entries
- No author names in entries
- File format: Keep a Changelog style with markdown sections
- File header: `## AppName vX.Y.Z (YYYY-MM-DD)`
- Section order: Breaking Changes → Added → Fixed → Changed → Other

### Generation timing and standalone command
- In deploy flow (beta/release): generated AFTER successful upload (not before confirmation)
- Standalone command: `flutter-deploy changelog` generates changelog for current version without deploying
- TUI menu: appears in Tools group alongside Version and Screenshots
- Supports `--dry-run`: generates and displays changelog but does not write file or copy to clipboard

### Claude's Discretion
- Exact clipboard implementation (pbcopy on macOS)
- How to handle very long changelogs in terminal (truncation threshold)
- Fallback behavior when changelogs/ directory doesn't exist (create automatically)

</decisions>

<specifics>
## Specific Ideas

- Keep a Changelog format with categorized sections is the target (see example below)
- Terminal summary should be concise — just counts and file path, not the full changelog
- The clipboard copy is important for the workflow: generate changelog → paste into App Store / Play Console release notes

Example file format:
```markdown
## MyApp v1.2.3 (2026-02-24)

### Breaking Changes
- (auth) Remove legacy login endpoint

### Added
- (ui) Add dark mode support
- (api) Add user avatar upload

### Fixed
- (cart) Fix total calculation on discount
- Fix crash on empty search

### Changed
- (perf) Optimize image loading
- Refactor navigation stack

### Other
- Update dependencies
- Clean up unused assets
```

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 06-changelog*
*Context gathered: 2026-02-24*
