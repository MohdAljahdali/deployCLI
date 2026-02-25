# Milestones

## v1.0 Flutter Deploy CLI MVP (Shipped: 2026-02-25)

**Phases completed:** 7 phases, 20 plans
**Timeline:** 2026-02-23 → 2026-02-25 (2 days)
**Codebase:** ~10,483 TypeScript LOC across 65 changed files

**Key accomplishments:**
1. TypeScript CLI scaffold with bilingual i18n (Arabic + English) via typesafe-i18n, atomic config management, startup pipeline with prerequisite checks and multi-project support
2. Version management: pubspec.yaml YAML parsing, 5 bump types (build/patch/minor/major/custom), build number protection (max formula), conventional commit analysis for smart warnings
3. iOS build + TestFlight upload via xcrun altool (JSON silent-failure detection) and Fastlane pilot, with .p8 API key bootstrap from env base64
4. Android AAB build + Google Play upload via googleapis direct API (edit workflow) and fastlane supply, with versionCode cross-track validation and first-upload detection
5. Interactive TUI menu, combined beta/release deploy orchestration, dry-run mode, deployment confirmation with typed-name guard for releases
6. Changelog from conventional commits (feat→Added, fix→Fixed, refactor→Changed) with SHA anchor deduplication across successive releases
7. Screenshots: iOS simctl + Android adb capture, ScreenConfig TUI management (reorder/add/delete/toggle via @inquirer/core custom prompt), interactive per-screen session with terminal-image thumbnail preview

**Archive:** `.planning/milestones/v1.0-ROADMAP.md`, `.planning/milestones/v1.0-REQUIREMENTS.md`
**Audit:** `.planning/milestones/v1.0-MILESTONE-AUDIT.md` (tech_debt — 55/55 requirements satisfied, no blockers)

---


## v1.1 Polish & Fixes (Shipped: 2026-02-25)

**Phases completed:** 3 phases, 7 plans, 12 tasks
**Timeline:** 2026-02-25 → 2026-02-25 (same day, ~3 hours)
**Codebase:** ~11,006 TypeScript LOC — 38 files changed, +4,247 / -72 lines

**Key accomplishments:**
1. `deploy` bin alias — Short command registered alongside `flutter-deploy` via package.json bin field
2. Cross-platform version sync — `SyncState` type, `compareFlutterVersions` (semver + build tiebreak), `checkSyncState` (4-variant result union) ensure iOS and Android always deploy the same version+build
3. iOS uploader preference saved — `iosUploader` config field now read on startup, skipping re-prompt on subsequent deploys (FIX-02)
4. Professional startup header — Double-line Unicode box (╔═╗) in dim/gray via `chalk.dim(boxen(...))` showing tool name, project, version
5. Deploy result card — `renderDeployResultCard()` with TTY detection replaces 8-9 verbose `console.log` lines after successful iOS/Android deploys
6. macOS platform guard — `assertMacOS()` in `ios.ts`, `beta.ts`, `release.ts`, and `menu.ts` provides immediate clear error before xcrun failures on Linux/Windows

**Archive:** `.planning/milestones/v1.1-ROADMAP.md`, `.planning/milestones/v1.1-REQUIREMENTS.md`

---

