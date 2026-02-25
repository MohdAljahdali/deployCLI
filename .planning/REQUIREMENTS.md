# Requirements: Flutter Deploy CLI

**Defined:** 2026-02-23
**Core Value:** One command deploys a Flutter app to both stores with correct versioning, smart warnings, and a clear record of what changed

## v1 Requirements

### Foundation

- [x] **FOUND-01**: CLI initializes with prerequisite checks (flutter, git, xcrun on macOS, adb, fastlane) and shows actionable error if missing
- [x] **FOUND-02**: CLI detects macOS vs non-macOS and disables iOS options with clear warning on non-macOS
- [x] **FOUND-03**: User can switch CLI language between Arabic and English at any time
- [x] **FOUND-04**: All user-facing text (menus, prompts, errors, success messages) available in both Arabic and English

### Project Management

- [x] **PROJ-01**: User can add a new Flutter project by providing its path and a name
- [x] **PROJ-02**: User can list all saved projects and switch between them
- [x] **PROJ-03**: Each project has its own JSON config file stored at ~/.flutter-deploy/{projectName}.json
- [x] **PROJ-04**: Per-project config stores: project path, store URLs, screenshot screens, last bump preference, last deployed commit SHA, iOS uploader preference, language preference
- [x] **PROJ-05**: User can configure App Store Connect and Google Play Console URLs per project
- [x] **PROJ-06**: API keys resolve from environment variables first, fall back to per-project config

### Version Management

- [x] **VER-01**: CLI reads version from pubspec.yaml (format: X.Y.Z+buildNumber) using YAML parser (not regex)
- [x] **VER-02**: User can bump build number only (1.0.0+1 → 1.0.0+2)
- [x] **VER-03**: User can bump patch version (1.0.0 → 1.0.1, build number resets)
- [x] **VER-04**: User can bump minor version (1.0.0 → 1.1.0, build number resets)
- [x] **VER-05**: User can bump major version (1.0.0 → 2.0.0, build number resets)
- [x] **VER-06**: User can enter a custom version manually
- [x] **VER-07**: CLI validates build number is greater than last published (stored in config)
- [x] **VER-08**: CLI auto-fixes build number if current ≤ last published
- [x] **VER-09**: CLI remembers last bump type preference per project
- [x] **VER-10**: CLI shows version selection prompt with remembered default (skipped if --version flag provided)
- [x] **VER-11**: CLI analyzes git commits since last tag and warns if bump level seems insufficient (feat → suggest minor, BREAKING → suggest major)
- [x] **VER-12**: Smart bump warning is informational only — does not block deployment

### iOS Build & Upload

- [x] **IOS-01**: CLI builds iOS app with `flutter build ipa --release`
- [x] **IOS-02**: CLI uploads IPA to TestFlight via xcrun altool with JSON output parsing for error detection
- [x] **IOS-03**: CLI supports Fastlane pilot as alternative iOS uploader (configurable per project)
- [x] **IOS-04**: CLI handles .p8 API key file bootstrap (base64 decode from env var to disk if needed)
- [x] **IOS-05**: User can deploy to TestFlight only (ios command)

### Android Build & Upload

- [x] **AND-01**: CLI builds Android app with `flutter build appbundle --release`
- [x] **AND-02**: CLI uploads AAB to Google Play internal track via fastlane supply
- [x] **AND-03**: CLI uploads AAB to Google Play production track for release command
- [x] **AND-04**: CLI detects first-time upload scenario and shows clear guidance (manual first upload required)
- [x] **AND-05**: CLI validates versionCode is greater than max across all Google Play tracks
- [x] **AND-06**: User can deploy to Google Play only (android command)

### Deployment Flows

- [x] **DEP-01**: User can deploy beta (TestFlight + Google Play internal) with one command
- [x] **DEP-02**: User can deploy release (App Store + Google Play production) with one command
- [x] **DEP-03**: Full deployment flow: show version → ask strategy → smart warning → confirm → bump pubspec → build → upload → save state → show success with store URLs
- [x] **DEP-04**: Dry-run mode prints all commands with [DRY-RUN] prefix without executing or modifying files
- [x] **DEP-05**: Deployment confirmation prompt shows exact version and target platforms before proceeding

### Changelog

- [x] **LOG-01**: CLI generates changelog from git commits since last deployed commit SHA (no duplicates from previous releases)
- [x] **LOG-02**: Commits categorized by conventional commit type: feat → Added, fix → Fixed, refactor/perf/style/chore → Changed
- [x] **LOG-03**: Last deployed commit SHA stored in per-project config and updated after successful deployment

### CLI Interface

- [x] **CLI-01**: Interactive TUI menu shown when CLI runs with no arguments (deployment types, version management, screenshots, project management, exit)
- [x] **CLI-02**: Direct commands: beta, release, ios, android, screenshots, version, bump, bump-patch, bump-minor, bump-major
- [x] **CLI-03**: Flags: --dry-run, --version (patch|minor|major|keep|X.Y.Z), --platform (ios|android|all)
- [x] **CLI-04**: Progress spinners during build and upload operations
- [x] **CLI-05**: Actionable error messages with remediation hints for all failure modes
- [x] **CLI-06**: Header box showing tool name and current project version on startup

### Screenshots

- [x] **SHOT-01**: User can capture screenshots from iOS Simulator via xcrun simctl
- [x] **SHOT-02**: User can capture screenshots from Android emulator via adb
- [x] **SHOT-03**: Screenshot screen list is configurable per project in config
- [x] **SHOT-04**: User selects language (Arabic/English) and screenshots save to correct Fastlane folder paths
- [x] **SHOT-05**: For each screen: show name/number, wait for Enter (capture), s (skip), or q (quit)
- [x] **SHOT-06**: CLI can start iOS Simulator if not running (offer to boot a device)
- [x] **SHOT-07**: CLI can start Android emulator if not running (offer to launch an AVD)
- [x] **SHOT-08**: Summary shown after capture: count of captured vs skipped

## v2 Requirements

### Notifications

- **NOTF-01**: Post-deployment notification via webhook (Slack, Discord)

### Advanced Changelog

- **ALOG-01**: Auto-generate App Store / Play Store release notes from changelog
- **ALOG-02**: Changelog output in multiple formats (markdown, plain text)

### CI/CD Support

- **CI-01**: Non-interactive mode for CI pipelines (all inputs via flags/env vars)

## Out of Scope

| Feature | Reason |
|---------|--------|
| CI/CD pipeline generation | CI config is per-platform YAML; document how to call CLI from CI instead |
| Cloud builds | Codemagic/Bitrise already solve this; this is a local tool |
| Code signing management | Use fastlane match or Xcode automatic signing; separate concern |
| Web/desktop deployment | Different auth, infrastructure, and tooling per platform |
| Plugin/extension system | Personal tool; fork the source if extensibility needed |
| GUI / web dashboard | TUI provides discoverability without browser overhead |
| Team collaboration | Personal tool; recommend Codemagic for teams |
| Automated test execution | Tests should run separately before deploy; don't couple concerns |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| FOUND-01 | Phase 1 | Complete |
| FOUND-02 | Phase 1 | Complete |
| FOUND-03 | Phase 1 | Complete |
| FOUND-04 | Phase 1 | Complete |
| PROJ-01 | Phase 1 | Complete |
| PROJ-02 | Phase 1 | Complete |
| PROJ-03 | Phase 1 | Complete |
| PROJ-04 | Phase 1 | Complete |
| PROJ-05 | Phase 1 | Complete |
| PROJ-06 | Phase 1 | Complete |
| VER-01 | Phase 2 | Complete (02-01) |
| VER-02 | Phase 2 | Complete (02-01) |
| VER-03 | Phase 2 | Complete (02-01) |
| VER-04 | Phase 2 | Complete (02-01) |
| VER-05 | Phase 2 | Complete (02-01) |
| VER-06 | Phase 2 | Complete (02-01) |
| VER-07 | Phase 2 | Complete (02-01) |
| VER-08 | Phase 2 | Complete (02-01) |
| VER-09 | Phase 2 | Complete |
| VER-10 | Phase 2 | Complete |
| VER-11 | Phase 2 | Complete (02-01) |
| VER-12 | Phase 2 | Complete |
| IOS-01 | Phase 3 | Complete |
| IOS-02 | Phase 3 | Complete |
| IOS-03 | Phase 3 | Complete |
| IOS-04 | Phase 3 | Complete |
| IOS-05 | Phase 3 | Complete |
| AND-01 | Phase 4 | Complete |
| AND-02 | Phase 4 | Complete |
| AND-03 | Phase 4 | Complete |
| AND-04 | Phase 4 | Complete |
| AND-05 | Phase 4 | Complete |
| AND-06 | Phase 4 | Complete |
| DEP-01 | Phase 5 | Complete |
| DEP-02 | Phase 5 | Complete |
| DEP-03 | Phase 5 | Complete |
| DEP-04 | Phase 5 | Complete |
| DEP-05 | Phase 5 | Complete |
| CLI-01 | Phase 5 | Complete |
| CLI-02 | Phase 5 | Complete |
| CLI-03 | Phase 5 | Complete |
| CLI-04 | Phase 5 | Complete |
| CLI-05 | Phase 5 | Complete |
| CLI-06 | Phase 5 | Complete |
| LOG-01 | Phase 6 | Complete |
| LOG-02 | Phase 6 | Complete |
| LOG-03 | Phase 6 | Complete |
| SHOT-01 | Phase 7 | Complete |
| SHOT-02 | Phase 7 | Complete |
| SHOT-03 | Phase 7 | Complete |
| SHOT-04 | Phase 7 | Complete |
| SHOT-05 | Phase 7 | Complete |
| SHOT-06 | Phase 7 | Complete |
| SHOT-07 | Phase 7 | Complete |
| SHOT-08 | Phase 7 | Complete |

**Coverage:**
- v1 requirements: 55 total
- Mapped to phases: 55
- Unmapped: 0 ✓

---
*Requirements defined: 2026-02-23*
*Last updated: 2026-02-24 after 02-01 completion (VER-01..08, VER-11 complete)*
