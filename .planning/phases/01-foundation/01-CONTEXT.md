# Phase 1: Foundation - Context

**Gathered:** 2026-02-23
**Status:** Ready for planning

<domain>
## Phase Boundary

The CLI scaffold: TypeScript project setup, bilingual i18n (Arabic + English), per-project config management at ~/.flutter-deploy/, environment prerequisite checks, and the first-run experience. Does NOT include any deployment commands, version management, or TUI menu — those are later phases.

</domain>

<decisions>
## Implementation Decisions

### Project Management
- User selects project from a list every time the CLI runs (even with one project)
- Adding a project requires: name + path (validated that pubspec.yaml exists at path)
- Projects stored centrally at `~/.flutter-deploy/{projectName}.json` (not inside the Flutter project)
- User can delete a project with confirmation (deletes config only, not the Flutter project)
- User can edit project settings (name, path, store URLs) from a menu
- Project list shows: name + version + last deploy time (e.g., "MyApp (1.2.3+45) — last deployed: 2d ago")
- If stored path no longer exists (project moved), warn and ask for updated path
- Per-project config stores: project path, store URLs (App Store Connect, Play Console), screenshot screens, last bump preference, last deployed commit SHA, iOS uploader preference
- Store URLs are per-project (each app has its own App Store/Play Console links)
- `flutter-deploy projects` command for direct access (add, list, remove, edit)
- Project management also available in TUI main menu
- `--project <name>` flag on any command to skip project selection prompt

### Language Switching
- First run asks for language (English default until user chooses)
- Language is a global setting (same for all projects), stored in `~/.flutter-deploy/global.json`
- User can switch language from TUI settings menu OR `flutter-deploy config --lang ar`
- English is the default; first language prompt appears in English
- External tool errors (flutter, xcrun, fastlane) stay in English; our wrapper messages appear in the user's chosen language
- Future: support additional languages beyond AR/EN (architecture should accommodate via typesafe-i18n)

### Prerequisite Checks
- Checks run at every CLI startup
- Checks: flutter, git, xcrun (macOS only), adb, fastlane — existence + version displayed
- Results shown as a status table (each tool: ✓/✗ + version number)
- If a tool is missing: show clear error explaining what's missing and how to install it
- flutter and git are mandatory — CLI won't proceed without them
- xcrun missing on non-macOS: iOS options disabled with macOS-required warning
- Other missing tools (adb, fastlane): warn but allow CLI to continue, disable related features
- Does NOT run flutter doctor or check Android SDK — leaves that to Flutter itself

### First-Run Experience
- First run (no projects): friendly welcome message with emoji (e.g., "🚀 Welcome! Let's get your Flutter app ready to ship.")
- Asks language preference first, then asks to add first project
- After adding first project: shows summary (project name, version, tool status table), then main menu
- If user runs a direct command (e.g., `flutter-deploy beta`) without any projects: tells them to add a project first

### Color Theme
- Unified color theme: one primary color (e.g., blue/cyan) + standard semantic colors (green=success, red=error, yellow=warning)
- `--no-color` flag to disable all colors (auto-detected in CI environments)
- Colors applied consistently across all output: headers, prompts, status messages, table borders

### Header Box
- Shown every time the CLI runs (both TUI and direct commands)
- Displays: tool name + active project name + current version (e.g., "Flutter Deploy — MyApp (1.2.3+45)")
- Uses boxen for bordered display

### Claude's Discretion
- Exact primary color choice for the theme
- Status table formatting details
- Welcome message exact wording (friendly + emoji style established)
- Config file internal structure details
- Error message remediation text specifics

</decisions>

<specifics>
## Specific Ideas

- Welcome message style: friendly with emoji, like "🚀 Welcome! Let's get your Flutter app ready to ship."
- Header box always visible, showing tool name + project + version
- Project list should feel like a "recent projects" picker — name, version, and how long ago it was last deployed
- Status table for prerequisite checks similar to `flutter doctor` output style

</specifics>

<deferred>
## Deferred Ideas

- Support additional languages beyond Arabic/English — future version (architecture via typesafe-i18n supports this)
- Project templates or presets — not in scope

</deferred>

---

*Phase: 01-foundation*
*Context gathered: 2026-02-23*
