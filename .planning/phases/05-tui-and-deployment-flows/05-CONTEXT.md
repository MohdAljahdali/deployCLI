# Phase 5: TUI and Deployment Flows - Context

**Gathered:** 2026-02-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Interactive TUI main menu with keyboard navigation, combined beta/release deploy commands that build and upload to both stores in sequence, platform selector, deployment confirmation screen, dry-run mode, and header box on startup. Individual platform commands (ios, android) already exist from Phases 3-4 — this phase orchestrates them.

</domain>

<decisions>
## Implementation Decisions

### TUI Menu Design
- Categorized menu layout with three groups: Deploy (Beta Deploy, Release Deploy), Tools (Version Management, Screenshots), Settings (Projects, Language, Exit)
- Arrow keys + Enter navigation (classic — no number shortcuts)
- After completing any operation (deploy, version, screenshots), always return to the main menu automatically
- Default deploy target is both platforms (iOS + Android); `--platform ios|android|all` flag overrides
- Language toggle accessible directly from Settings group in the menu

### Combined Deployment Flow (beta/release)
- `beta` = TestFlight + Google Play internal track; `release` = App Store + Google Play production track
- `release` requires stricter confirmation: type the app name to confirm (not just Y/n); `beta` uses standard Y/n confirmation
- Full confirmation screen before deploy: app name, version, target platforms, tracks, last deploy date — all in a boxed display
- User chooses platform order each time (iOS first or Android first) when deploying to both
- Version bump prompt before deploy: shows current version from pubspec and asks if user wants to bump before building
- After successful deploy, config auto-saves: lastPublished build numbers (per platform), deploy date, published version, and commit SHA (for changelog anchor)

### Error Recovery During Multi-Platform Deploy
- If one platform fails (build or upload), ask user: continue to next platform / retry failed platform / cancel all
- Upload-only retry: when upload fails but build succeeded, user chooses between retry upload only / rebuild and retry / cancel
- Comprehensive deploy summary at the end showing each platform + each step (build/upload) with status (success/failed/skipped) and timing
- Summary uses a boxed table format matching the design discussed

### Startup Experience
- Header box shows: tool name ("Flutter Deploy CLI"), project name, and version from pubspec (e.g., "MyApp v1.2.3+4")
- Prerequisites status table displayed on every launch — shows all tools (flutter, xcode-select, adb, etc.) with checkmark/cross status
- First-run (no project registered): shows welcome message, then launches first-run wizard from Phase 1

### Claude's Discretion
- Exact box styling and spacing for the header and confirmation screen
- Menu library choice (can use @inquirer/prompts select or build custom)
- How the prerequisites table is formatted (compact vs expanded)
- Progress spinner integration with the combined flow
- Terminal bell behavior during combined deploy

</decisions>

<specifics>
## Specific Ideas

- Confirmation screen for release looks like a summary card with bordered box: app name, version, targets, tracks, last deploy info — user types app name to confirm
- Deploy summary at end uses similar boxed format: each platform as a row, each step (build/upload) with status symbol and elapsed time, total at bottom
- The flow order for combined deploy: version bump prompt → credential validation (both platforms) → build first platform → upload first platform → build second platform → upload second platform → summary

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 05-tui-and-deployment-flows*
*Context gathered: 2026-02-24*
