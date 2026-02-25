# Flutter Deploy CLI

## What This Is

A production-ready Node.js CLI tool (TypeScript) that replaces an existing bash deployment script for Flutter apps. It handles deployment to Apple App Store / TestFlight and Google Play Store, with interactive menus, direct command support, multi-project management, automatic changelog generation, and screenshot capture. Built as a personal tool with a fully bilingual interface (Arabic + English).

## Core Value

One command deploys a Flutter app to both stores with correct versioning, smart warnings, and a clear record of what changed — no manual steps, no forgotten build numbers.

## Requirements

### Validated

- ✓ Interactive TUI menu with keyboard navigation (deployment types, version management, screenshots, exit) — v1.0
- ✓ Direct CLI commands: beta, release, ios, android, screenshots, version, bump, bump-patch, bump-minor, bump-major — v1.0
- ✓ Flags: --dry-run, --version (patch|minor|major|keep|X.Y.Z), --platform (ios|android|all) — v1.0
- ✓ Read/write version from pubspec.yaml (format: X.Y.Z+buildNumber) — v1.0
- ✓ Version bump functions: build, patch, minor, major, custom — v1.0
- ✓ Version selection flow with remembered last choice — v1.0
- ✓ Smart bump warning from conventional commits (feat → minor, BREAKING → major) — v1.0
- ✓ Build number validation (current > last published) — v1.0
- ✓ Auto-fix build number if current <= last published — v1.0
- ✓ Flutter build: appbundle (Android), ipa (iOS) — v1.0
- ✓ iOS upload via xcrun altool (default) or Fastlane pilot (configurable) — v1.0
- ✓ Android upload via Fastlane supply (internal + production tracks) — v1.0
- ✓ Screenshot capture: iOS Simulator (xcrun simctl) and Android (adb) — v1.0
- ✓ Configurable screen list for screenshots (read from project config) — v1.0
- ✓ Screenshot language selection (Arabic/English) with correct folder routing — v1.0
- ✓ Multi-project management: save projects, switch between them, add new — v1.0
- ✓ Per-project config file (JSON) with all settings — v1.0
- ✓ Changelog generation from git commits per release (no duplicates from previous releases) — v1.0
- ✓ Dry-run mode: print commands with [DRY-RUN] prefix, no execution — v1.0
- ✓ Prerequisite checks on startup: flutter, git, xcrun (macOS), adb, fastlane — v1.0
- ✓ Fully bilingual interface: Arabic and English (user can switch) — v1.0
- ✓ API keys from environment variables first, fall back to project config — v1.0

### Active

<!-- v1.1 Polish & Fixes — see REQUIREMENTS.md for full list -->

- [ ] Short `fd` command alias for quick terminal access
- [ ] Version sync across platforms (iOS/Android share same version+build before upload)
- [ ] Professional terminal UI (welcome screen, result tables/cards, improved display)
- [ ] Fix: `projects edit` exposes iosSimulatorUdid / androidEmulatorSerial
- [ ] Fix: iosUploader config field used (skip re-prompt when saved)
- [ ] Fix: explicit macOS guard for iOS commands using isIosAvailable()
- [ ] Fix: Google Play env var unified (support both names, document one)

### Out of Scope

- npm public package — personal tool, no public distribution
- CI/CD integration — manual CLI usage only
- Windows/Linux iOS deployment — iOS requires macOS (detect and warn)
- GUI / web interface — terminal only
- Automated testing of deployed builds — deploy only, not test

## Context

- Replaces an existing bash script (deploy.sh) that already handles the core deployment flow
- Shipped v1.0 with ~10,483 TypeScript LOC, 7 phases, 20 plans
- Used for Flutter apps that deploy to both iOS (TestFlight/App Store) and Android (Google Play)
- Fully bilingual (Arabic + English) via typesafe-i18n
- Screenshot screen names configurable per project in JSON config
- Store URLs (App Store Connect, Google Play Console) are per-project settings

**Known tech debt (v1.1 candidates):**
- `isIosAvailable()` exported but not called — iOS commands lack explicit non-macOS guard
- `iosUploader` config field stored but never read — upload method always prompted interactively
- `iosSimulatorUdid`/`androidEmulatorSerial` not settable via `projects edit` prompt — must edit JSON manually
- Two Google Play env var names (`GOOGLE_PLAY_KEY_PATH` vs `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY`) with split documentation

## Constraints

- **Runtime**: Node.js 18+ with TypeScript
- **Platform**: macOS required for iOS features (detect OS, disable iOS on non-macOS with warning)
- **Dependencies**: commander, inquirer, chalk, ora, execa, fs-extra, semver, boxen, js-yaml, typesafe-i18n, googleapis, terminal-image
- **Config format**: JSON for all config files (~/.flutter-deploy/{projectName}.json)
- **Execution**: Must work from any directory (project path stored in config, not assumed from CWD)

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| TypeScript over bash | Better maintainability, type safety, rich terminal UI libraries | ✓ Good — clean architecture, type-safe i18n |
| Multi-project config | User works on multiple Flutter apps, needs to switch between them | ✓ Good — used as designed |
| xcrun altool as default iOS upload | Simpler, no extra dependency; Fastlane as optional | ✓ Good — works, Fastlane as fallback |
| JSON config format | Easy to read/write programmatically, familiar format | ✓ Good — atomic writes with temp+rename pattern |
| Env vars + config fallback for API keys | Flexibility: env vars for CI-like usage, config for convenience | ✓ Good — overlay pattern in loadProjectConfig |
| Bilingual (AR/EN) full interface | Original script was Arabic, user wants both languages | ✓ Good — typesafe-i18n handles type safety at compile time |
| Configurable screenshot screens | Screens are app-specific, not tool-specific | ✓ Good — ScreenConfig[] with TUI management |
| Changelog from git commits | Auto-generate release notes, skip commits from previous releases | ✓ Good — SHA anchor deduplication works |
| tsup as bundler (not tsc) | Resolve ESM-only deps (chalk, ora, boxen) into CJS output | ✓ Good — necessary for chalk@5+ |
| writePubspecVersion via regex (not yaml.dump) | yaml.dump corrupts Flutter YAML (strips single quotes from publish_to: 'none') | ✓ Good — essential correctness fix |
| Build number never resets on version bumps | App Store + Play Store require monotonically increasing build numbers | ✓ Good — prevents upload rejections |
| Atomic writes via temp+rename | Prevents partial-write corruption for config and pubspec | ✓ Good — used across all config saves |
| terminal-image as dynamic import (not bundled) | CJS transitive deps (jimp, gifwrap) crash when bundled by tsup | ✓ Good — silent fallback if terminal unsupported |
| @inquirer/core as explicit dependency | Was transitive-only; bundling pulled in CJS mute-stream causing startup crash | ✓ Good — required for screenshot TUI |

## Current Milestone: v1.1 Polish & Fixes

**Goal:** Fix four tech debt items and add three UX improvements (short alias, version sync, professional UI) for a polished production experience.

**Target features:**
- `fd` command alias (install once, type `fd` anywhere)
- Cross-platform version sync (iOS and Android always deploy the same version+build)
- Professional terminal UI (welcome header, result tables/cards)
- Tech debt: projects edit fields, iosUploader from config, macOS guard, Google Play env var

---
*Last updated: 2026-02-25 after starting v1.1 milestone*
