# Flutter Deploy CLI

## What This Is

A production-ready Node.js CLI tool (TypeScript) that replaces an existing bash deployment script for Flutter apps. It handles deployment to Apple App Store / TestFlight and Google Play Store, with interactive menus, direct command support, multi-project management, and automatic changelog generation. Built as a personal tool with a fully bilingual interface (Arabic + English).

## Core Value

One command deploys a Flutter app to both stores with correct versioning, smart warnings, and a clear record of what changed — no manual steps, no forgotten build numbers.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Interactive TUI menu with keyboard navigation (deployment types, version management, screenshots, exit)
- [ ] Direct CLI commands: beta, release, ios, android, screenshots, version, bump, bump-patch, bump-minor, bump-major
- [ ] Flags: --dry-run, --version (patch|minor|major|keep|X.Y.Z), --platform (ios|android|all)
- [ ] Read/write version from pubspec.yaml (format: X.Y.Z+buildNumber)
- [ ] Version bump functions: build, patch, minor, major, custom
- [ ] Version selection flow with remembered last choice
- [ ] Smart bump warning from conventional commits (feat → minor, BREAKING → major)
- [ ] Build number validation (current > last published)
- [ ] Auto-fix build number if current <= last published
- [ ] Flutter build: appbundle (Android), ipa (iOS)
- [ ] iOS upload via xcrun altool (default) or Fastlane pilot (configurable)
- [ ] Android upload via Fastlane supply (internal + production tracks)
- [ ] Screenshot capture: iOS Simulator (xcrun simctl) and Android (adb)
- [ ] Configurable screen list for screenshots (read from project config)
- [ ] Screenshot language selection (Arabic/English) with correct folder routing
- [ ] Multi-project management: save projects, switch between them, add new
- [ ] Per-project config file (JSON) with all settings
- [ ] Changelog generation from git commits per release (no duplicates from previous releases)
- [ ] Dry-run mode: print commands with [DRY-RUN] prefix, no execution
- [ ] Prerequisite checks on startup: flutter, git, xcrun (macOS), adb, fastlane
- [ ] Fully bilingual interface: Arabic and English (user can switch)
- [ ] API keys from environment variables first, fall back to project config

### Out of Scope

- npm public package — personal tool, no public distribution
- CI/CD integration — manual CLI usage only
- Windows/Linux iOS deployment — iOS requires macOS (detect and warn)
- GUI / web interface — terminal only
- Automated testing of deployed builds — deploy only, not test

## Context

- Replaces an existing bash script (deploy.sh) that already handles the core deployment flow
- The old script is available as reference for exact command sequences and behavior
- Used for Flutter apps that deploy to both iOS (TestFlight/App Store) and Android (Google Play)
- The original script has Arabic user-facing text
- Screenshot screen names are app-specific and should be configurable per project
- Store URLs (App Store Connect, Google Play Console) are per-project settings

## Constraints

- **Runtime**: Node.js 18+ with TypeScript
- **Platform**: macOS required for iOS features (detect OS, disable iOS on non-macOS with warning)
- **Dependencies**: commander, inquirer, chalk, ora, execa, fs-extra, semver, boxen
- **Config format**: JSON for all config files (.deploy_preferences.json, per-project configs)
- **Execution**: Must work from any directory (project path stored in config, not assumed from CWD)

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| TypeScript over bash | Better maintainability, type safety, rich terminal UI libraries | — Pending |
| Multi-project config | User works on multiple Flutter apps, needs to switch between them | — Pending |
| xcrun altool as default iOS upload | Simpler, no extra dependency; Fastlane as optional | — Pending |
| JSON config format | Easy to read/write programmatically, familiar format | — Pending |
| Env vars + config fallback for API keys | Flexibility: env vars for CI-like usage, config for convenience | — Pending |
| Bilingual (AR/EN) full interface | Original script was Arabic, user wants both languages | — Pending |
| Configurable screenshot screens | Screens are app-specific, not tool-specific | — Pending |
| Changelog from git commits | Auto-generate release notes, skip commits from previous releases | — Pending |

---
*Last updated: 2026-02-23 after initialization*
