# Roadmap: Flutter Deploy CLI

## Overview

Building a Node.js TypeScript CLI that replaces an existing bash deployment script for Flutter apps. The work proceeds in a strict dependency order: foundation infrastructure and bilingual i18n first (everything else imports it), version management second (all deploy commands need it), then iOS and Android build/upload independently, then the TUI and combined deploy orchestration on top of the working platform commands, then changelog, and finally screenshot capture (the highest-complexity feature that is least critical to the core deploy flow).

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation** - TypeScript scaffold, bilingual i18n, per-project config, and environment prerequisite checks
- [x] **Phase 2: Version Management** - Read/write pubspec.yaml, semver bump operations, build number validation, smart bump warnings (completed 2026-02-24)
- [x] **Phase 3: iOS Build and Upload** - flutter build ipa, xcrun altool upload, Fastlane pilot alternative, .p8 key bootstrap (completed 2026-02-24)
- [x] **Phase 4: Android Build and Upload** - flutter build appbundle, fastlane supply upload, versionCode cross-track validation (completed 2026-02-24)
- [x] **Phase 5: TUI and Deployment Flows** - Interactive main menu, combined beta/release commands, dry-run mode, deployment confirmation (completed 2026-02-24)
- [x] **Phase 6: Changelog** - Git commit parsing, conventional commit categorization, SHA-anchored deduplication (completed 2026-02-24)
- [x] **Phase 7: Screenshots** - iOS Simulator capture, Android emulator capture, device enumeration, language-routed output (completed 2026-02-25)

## Phase Details

### Phase 1: Foundation
**Goal**: The CLI boots, checks its environment, manages projects, and speaks to the user in their chosen language
**Depends on**: Nothing (first phase)
**Requirements**: FOUND-01, FOUND-02, FOUND-03, FOUND-04, PROJ-01, PROJ-02, PROJ-03, PROJ-04, PROJ-05, PROJ-06
**Success Criteria** (what must be TRUE):
  1. Running the CLI on a machine with missing tools (e.g., no flutter) shows an actionable error message in the user's language identifying exactly which tool is missing and how to fix it
  2. Running the CLI on Linux or Windows shows iOS options as disabled with a clear warning explaining macOS is required
  3. User can switch the CLI language between Arabic and English at any time and all subsequent output appears in the new language
  4. User can add a new Flutter project by path and name, and the CLI saves a JSON config at ~/.flutter-deploy/{projectName}.json with all required fields
  5. User can list saved projects and switch the active project; API credentials resolve from environment variables when set, falling back to per-project config
**Plans:** 3/3 plans complete
Plans:
- [x] 01-01-PLAN.md — TypeScript scaffold, build pipeline, typesafe-i18n setup, bilingual locale files, type definitions
- [x] 01-02-PLAN.md — Config management, pubspec reader, prerequisite checks, header box, status table, prompts
- [x] 01-03-PLAN.md — CLI entry point, startup pipeline, projects command, config command, first-run wizard

### Phase 2: Version Management
**Goal**: Users can view and bump Flutter app versions with correct semver semantics and build number safety guarantees
**Depends on**: Phase 1
**Requirements**: VER-01, VER-02, VER-03, VER-04, VER-05, VER-06, VER-07, VER-08, VER-09, VER-10, VER-11, VER-12
**Success Criteria** (what must be TRUE):
  1. Running `version` displays the current version read from pubspec.yaml using a YAML parser (not regex), showing X.Y.Z+buildNumber correctly
  2. User can bump build number, patch, minor, major, or enter a custom version; the CLI writes the new version back to pubspec.yaml without corrupting other file content
  3. The CLI remembers the last bump type per project and pre-selects it as the default in the version selection prompt
  4. If the current build number is less than or equal to the last published build number stored in config, the CLI auto-corrects it and informs the user
  5. The CLI shows a warning (non-blocking) when git commits since the last tag include conventional commit types that suggest a higher bump level than selected
**Plans:** 2/2 plans complete
Plans:
- [x] 02-01-PLAN.md — Version data layer: config type extensions, pubspec read/write, bump computation, git analysis
- [x] 02-02-PLAN.md — Version command: i18n strings, interactive bump flow, CLI registration

### Phase 3: iOS Build and Upload
**Goal**: Users can build a Flutter iOS app and upload it to TestFlight with one command, with robust error detection regardless of xcrun altool's exit code behavior
**Depends on**: Phase 2
**Requirements**: IOS-01, IOS-02, IOS-03, IOS-04, IOS-05
**Success Criteria** (what must be TRUE):
  1. Running `ios` builds an IPA with `flutter build ipa --release` and shows a progress spinner; build failures surface the relevant flutter error output
  2. The CLI uploads the IPA to TestFlight via xcrun altool, parsing JSON output to detect silent failures that do not set a non-zero exit code
  3. User can configure Fastlane pilot as the iOS uploader per project and the CLI uses it instead of xcrun altool
  4. If the App Store Connect .p8 API key is in an environment variable as base64, the CLI decodes it to disk at the correct path before upload
  5. Running `ios --dry-run` prints all commands with [DRY-RUN] prefix without building or uploading anything
**Plans:** 3/3 plans complete
Plans:
- [ ] 03-01-PLAN.md — Config type extensions, .p8 API key resolution and credential validation, bilingual i18n ios namespace
- [ ] 03-02-PLAN.md — Flutter IPA build with multi-stage spinner, xcrun altool upload with JSON error parsing, Fastlane pilot upload
- [ ] 03-03-PLAN.md — iOS command handler with full interactive flow, confirmation gates, dry-run mode, CLI registration

### Phase 4: Android Build and Upload
**Goal**: Users can build a Flutter Android app and upload it to Google Play with one command, with correct versionCode validation across all tracks
**Depends on**: Phase 2
**Requirements**: AND-01, AND-02, AND-03, AND-04, AND-05, AND-06
**Success Criteria** (what must be TRUE):
  1. Running `android` builds an AAB with `flutter build appbundle --release` and shows a progress spinner
  2. Running `android` (beta context) uploads to the Google Play internal track via fastlane supply; running `release` uploads to the production track
  3. Before building, the CLI validates that the current versionCode is greater than the max versionCode across all Google Play tracks (not just the target track); if not, it warns and stops
  4. When a first-time upload is detected (404 from Play API), the CLI shows clear guidance that the first upload must be done manually via the Play Console web interface
  5. Running `android --dry-run` prints all commands with [DRY-RUN] prefix without building or uploading anything
**Plans:** 3/3 plans complete
Plans:
- [ ] 04-01-PLAN.md — Config extensions, googleapis install, Service Account JSON key resolution, credential validation, versionCode cross-track validation, bilingual i18n android namespace
- [ ] 04-02-PLAN.md — Flutter AAB build with multi-stage spinner, Google Play API direct upload, fastlane supply upload, error classification
- [ ] 04-03-PLAN.md — Android command handler with full interactive flow, confirmation gates, track selection, dry-run mode, CLI registration

### Phase 5: TUI and Deployment Flows
**Goal**: Users can deploy to both stores with one command from either the interactive menu or the CLI, with a full deployment confirmation screen and platform selector
**Depends on**: Phase 3, Phase 4
**Requirements**: DEP-01, DEP-02, DEP-03, DEP-04, DEP-05, CLI-01, CLI-02, CLI-03, CLI-04, CLI-05, CLI-06
**Success Criteria** (what must be TRUE):
  1. Running the CLI with no arguments shows an interactive TUI menu with keyboard navigation covering deployment types, version management, screenshots, project management, and exit
  2. Running `beta` deploys to TestFlight and Google Play internal track in sequence; running `release` deploys to App Store and Google Play production with an explicit confirmation prompt showing the exact version and target platforms
  3. The `--platform ios|android|all` flag limits deployment to the specified platform; `--dry-run` prints all commands with [DRY-RUN] prefix across the full flow without executing or modifying files
  4. Progress spinners appear during build and upload operations; error messages for all known failure modes include specific remediation hints
  5. A header box showing the tool name and current project version appears on startup in the terminal
**Plans:** 3/3 plans complete
Plans:
- [ ] 05-01-PLAN.md — i18n deploy namespace, shared deploy types, deploy confirmation screen and summary UI
- [ ] 05-02-PLAN.md — Extract iOS/Android deploy logic, combined beta/release commands with orchestration
- [ ] 05-03-PLAN.md — TUI main menu with categorized groups, CLI command wiring, bump shortcuts

### Phase 6: Changelog
**Goal**: Every deployment produces a changelog of commits since the last release, organized by conventional commit type, with no duplicate entries across successive releases
**Depends on**: Phase 5
**Requirements**: LOG-01, LOG-02, LOG-03
**Success Criteria** (what must be TRUE):
  1. After a successful deployment, the CLI writes the deployed commit SHA to per-project config; on the next deployment, the changelog includes only commits since that SHA (no duplicates from previous releases)
  2. Changelog entries are categorized: feat commits appear under "Added", fix commits under "Fixed", and refactor/perf/style/chore commits under "Changed"
  3. Running a deployment on a project with no previously stored SHA still generates a changelog (falls back to reasonable range) without crashing
**Plans:** 2/2 plans complete
Plans:
- [ ] 06-01-PLAN.md — Core changelog utility: git commit parsing, conventional commit categorization, markdown rendering, file writing, clipboard copy
- [ ] 06-02-PLAN.md — Standalone changelog command, deploy orchestrator integration, TUI menu entry, CLI registration

### Phase 7: Screenshots
**Goal**: Users can capture screenshots from iOS Simulator and Android emulator for all configured screens, with language-routed output paths and interactive per-screen control
**Depends on**: Phase 1
**Requirements**: SHOT-01, SHOT-02, SHOT-03, SHOT-04, SHOT-05, SHOT-06, SHOT-07, SHOT-08
**Success Criteria** (what must be TRUE):
  1. Running `screenshots` on a project shows each configured screen name in sequence; user presses Enter to capture, s to skip, or q to quit; a summary shows captured vs skipped count at the end
  2. iOS screenshots are captured via xcrun simctl using a specific UDID from config (never the generic "booted" shorthand); if no simulator is running, the CLI offers to boot one
  3. Android screenshots are captured via adb using a specific emulator serial (not targeting all connected devices); if no emulator is running, the CLI offers to launch one
  4. User selects Arabic or English at the start of the screenshot session; screenshots save to the correct Fastlane folder path for the selected language
  5. The screen list is read from per-project config, so different Flutter apps can define their own set of screens to capture
**Plans:** 4/4 plans complete
Plans:
- [x] 07-01-PLAN.md — Config type migration (ScreenConfig[]), screenshot-config.ts utilities, bilingual i18n screenshot namespace
- [x] 07-02-PLAN.md — screenshot-capture.ts: iOS simctl capture + device detection + boot wait, Android adb exec-out capture + emulator launch
- [x] 07-03-PLAN.md — screenshot-tui.ts: custom @inquirer/core reorder prompt, manage-screens TUI loop
- [ ] 07-04-PLAN.md — screenshots command: interactive session loop, keyboard controls, thumbnail preview, summary table, CLI/TUI wiring

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 3/3 | Complete    | 2026-02-23 |
| 2. Version Management | 2/2 | Complete   | 2026-02-24 |
| 3. iOS Build and Upload | 2/3 | Complete    | 2026-02-24 |
| 4. Android Build and Upload | 3/3 | Complete    | 2026-02-24 |
| 5. TUI and Deployment Flows | 1/3 | Complete    | 2026-02-24 |
| 6. Changelog | 2/2 | Complete   | 2026-02-24 |
| 7. Screenshots | 4/4 | Complete   | 2026-02-25 |
