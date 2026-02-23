# Feature Research

**Domain:** Flutter deployment CLI tools (Node.js TypeScript personal tool)
**Researched:** 2026-02-23
**Confidence:** MEDIUM-HIGH — competitor analysis from Fastlane, flutter-automatic-deploy, Codemagic CLI tools, Fastforge/Flutter Distributor. Table stakes confirmed across multiple tools. Differentiator claims verified against what competitors lack.

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume a deployment CLI has. Missing these = product feels broken or incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| iOS build + TestFlight upload | Core purpose of the tool. Any deploy tool that skips iOS is incomplete. | MEDIUM | `flutter build ipa` + `xcrun altool --upload-package`. Use `--upload-package` flag (not deprecated `--upload-app`). Xcode 26 introduces `avtool` naming changes — test carefully. |
| Android build + Google Play upload | Symmetric with iOS. Any deploy tool that skips Android is half a tool. | MEDIUM | `flutter build appbundle` + `fastlane supply` or Google Play Developer API. Requires service account JSON. |
| Beta vs. Release distinction | Users need TestFlight/internal track separately from production. Conflating them is a breaking omission. | LOW | `beta` command → TestFlight/internal track. `release` command → App Store/production track. Standard in every mature deploy tool. |
| Platform selectors (--ios / --android) | Users often deploy to one platform at a time. No way to target → forces deploying both always. | LOW | `ios` and `android` direct commands, plus `--skip-ios` / `--skip-android` flags on combined commands. All comparable tools (flutter-automatic-deploy, Fastlane) support this. |
| Version reading from pubspec.yaml | Flutter's source of truth for app version. Any tool that ignores it forces manual sync errors. | LOW | Parse `version: X.Y.Z+N` from pubspec.yaml using yaml parsing or regex. Semver package handles comparison and bumping. |
| Version bump (build/patch/minor/major) | Releasing without bumping is an error. Users expect the tool to handle version lifecycle. | LOW | Write back to pubspec.yaml after bump. All mature deploy tools (flutter-automatic-deploy, Melos, Codemagic CLI) include this. Use `semver.inc()`. |
| Dry-run mode | Users need to verify what will happen before committing to a real deployment. Missing = trust deficit. | LOW | Gate execa calls behind `if (!dryRun)`. Log would-be commands to stdout. Standard in bump2version, standard-version, Fastlane, flutter-automatic-deploy. |
| Per-project JSON config | Multi-project users cannot work with a single global config. Tool is unusable for second project. | LOW | Store at `~/.flutter-deploy/{projectName}.json`. Typed interface. fs-extra's `readJson`/`outputJson`. |
| Credentials from env vars (fallback to config) | Security best practice. Hardcoded credentials in config files are a liability. Env vars are the CI/CD standard. | LOW | Check `process.env.APP_STORE_CONNECT_KEY_ID` first, then fall back to per-project config. Never log credentials. |
| Error output: actionable messages | Shell command failure with raw stderr is useless. Users need to know what went wrong and what to do. | LOW | Catch execa errors, parse xcrun/fastlane stderr, format with chalk. Include remediation hints. |
| Progress indicators during long ops | `flutter build` takes 30-120 seconds. Blank terminal → user assumes the tool is frozen. | LOW | Wrap build and upload steps in `ora` spinners with `.succeed()` / `.fail()` transitions. |
| Help text for all commands | Standard CLI expectation. Missing help = tool is not self-documenting. | LOW | Commander auto-generates from `.description()` and `.option()` calls. All commands need descriptions. |

---

### Differentiators (Competitive Advantage)

Features that set this tool apart. Not assumed, but meaningfully valuable.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Interactive TUI menus with keyboard navigation | Most deploy CLIs are command-only. An interactive menu means zero memorization burden — pick from a list, press Enter. First-run experience is dramatically better. | MEDIUM | `@inquirer/prompts` select + checkbox. Makes the tool usable without reading docs. Fastlane and Codemagic CLI have no TUI. flutter-automatic-deploy has no TUI. |
| Incremental changelog from git commits (no duplicates) | Competitors either skip changelog or regenerate from scratch (duplicate entries). Incremental generation = clean release notes every time without manual editing. | MEDIUM | Track last-released commit SHA in per-project config. `git log <last_sha>..HEAD --pretty=format:...` → parse conventional commits. Write only new entries to CHANGELOG.md. Competitors: flutter-automatic-deploy regenerates all commits each time (HIGH duplicate risk). Fastlane has no built-in git-based changelog. |
| Bilingual Arabic + English interface | No existing Flutter deploy CLI has i18n, let alone RTL support. For Arabic-speaking Flutter developers this is uniquely valuable. | MEDIUM | `typesafe-i18n` with English base locale + Arabic translations. RTL rendering is terminal-dependent; the tool provides correct strings. Type-safe key lookup catches missing translations at compile time. |
| Smart version bump warning from conventional commits | Most tools bump blindly. This tool analyzes unreleased commits and warns if the chosen bump level is insufficient (e.g., "you chose patch but there are `feat:` commits — suggest minor"). | MEDIUM | Parse `git log` for `feat:`, `fix:`, `BREAKING CHANGE:`. Recommend semantic bump level. Show warning, let user override. No competitor does this. |
| Screenshot capture from iOS Simulator + Android emulator | Deployment flow naturally includes updating App Store screenshots. Fastlane snapshot exists but is a separate, complex Ruby setup. A unified TypeScript CLI that handles screenshots natively is simpler for the target user. | HIGH | `xcrun simctl io <device-id> screenshot <path>` for iOS. `adb exec-out screencap -p > <path>` for Android. Requires running simulator/emulator. Device selection needed. |
| Multiple upload backends for iOS (xcrun altool default, Fastlane pilot configurable) | xcrun altool works without Ruby/Fastlane installed — lowers barrier dramatically. Fastlane pilot for users who already have Fastlane. No other TypeScript deploy tool offers this choice. | LOW | Config field: `iosUploader: "altool" | "fastlane"`. Default to altool. Branch at upload step. altool: `xcrun altool --upload-package`. Fastlane: `fastlane pilot upload`. |
| Conventional commits parsing for changelog categorization | Raw git log is noise. Parsing `feat:`, `fix:`, `chore:`, `refactor:` into changelog sections (Added / Fixed / Changed) produces store-ready release notes. | LOW | Regex-based conventional commit parser. No need for a library. Map: `feat` → Added, `fix` → Fixed, `refactor|perf|style|chore` → Changed. |
| Integrated version + changelog + git tag workflow | Competitors make users chain multiple tools (bump version, generate changelog, commit, tag, push). One command does all steps in correct order. | LOW | Sequence: bump pubspec.yaml → append CHANGELOG.md → `git commit` → `git tag vX.Y.Z` → optionally `git push`. Orchestrated in a single `bump` command with confirmation prompts. |

---

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem reasonable but create maintenance burden, scope creep, or architectural debt beyond the tool's purpose.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| CI/CD server integration (GitHub Actions, Bitrise, etc.) | Developers want full pipeline automation. | Out of scope for a personal local CLI. CI configuration is declarative YAML per-project, not something a TypeScript CLI should generate or manage. Every CI platform has different syntax. Maintaining N integrations is a full-time job. | Document how to call `flutter-deploy beta` from a CI step. The CLI is the CI step — don't build the pipeline. |
| Cloud build (remote compilation) | Local builds can be slow; cloud builds offload compute. | Requires server infrastructure, authentication, billing, and maintenance. Codemagic and Bitrise already solve this. Out of scope for a personal tool. | Use Codemagic or Bitrise for cloud builds. This tool calls local `flutter build`. |
| Code signing management (certificates, provisioning profiles) | Code signing is painful. Fastlane Match solves it via git-stored certs. | Managing signing identities requires a trust store, team coordination, and platform-specific tooling (Keychain, Android keystore). This is its own product category. Match's Ruby+git approach is mature — don't rebuild it. | Document that users should use `fastlane match` or Xcode's automatic signing. This tool assumes signing is already configured. |
| Web or desktop Flutter deployment | Completeness instinct says: Flutter supports 6 platforms, support all 6. | iOS + Android is the mobile deploy use case. Web deployment is `flutter build web` + hosting-platform-specific upload (Netlify, Firebase Hosting, etc.) — entirely different auth, infrastructure, and tooling. Desktop deployment requires macOS notarization (notarytool, not altool), Windows Store, or Linux packaging. Each is its own vertical. | Keep scope to mobile (iOS + Android). Add a clear note that web/desktop are out of scope. If users ask, document the `flutter build web` command they need. |
| Plugin/extension system | Power users always want extensibility. | A plugin architecture for a personal CLI adds a registry, versioning, and hook system that dwarfs the tool itself. No competing personal deploy tool has plugins (Fastlane plugins are optional Ruby gems — that complexity is a known pain point). | Keep it a single-purpose tool. If extensibility is needed, the source is TypeScript and the user can fork. |
| Team/multi-user collaboration features | Shared config, role-based access, audit logs. | This is enterprise CI/CD territory. Codemagic, Bitrise, and Appcircle solve this. A personal CLI has one user. | Personal tools should be personal. If team use is needed, recommend Codemagic. |
| GUI / Web dashboard | Some developers prefer non-terminal interfaces. | A web UI for a CLI deployment tool is a separate product category. The TUI menus give discoverability without a browser. Building a dashboard introduces a server, frontend framework, and ongoing maintenance. | Stick with the TUI. @inquirer/prompts provides keyboard-driven menus that cover the discoverability need. |
| Automatic test execution before deploy | Feels safe: run tests, then deploy. | Test execution (flutter test, integration tests) is already handled by CI systems or pre-commit hooks. Running tests inside the deploy step couples two concerns and makes deploy commands slow. | Document a pattern: run tests first as a separate step, then run `flutter-deploy`. |
| Real-time notifications (Slack, email, webhooks) | Users want to know when deploys finish. | Notification routing is per-team infrastructure. Slack webhooks require workspace setup. Email requires SMTP config. Building N notification backends is a maintenance sink. | Output the result to stdout where CI can capture it. If notification is needed, pipe stdout to a notification tool. |

---

## Feature Dependencies

```
[Per-project JSON config]
    └──required by──> [Multi-project management]
    └──required by──> [Credentials fallback (config → env)]
    └──required by──> [Incremental changelog (stores last SHA)]

[Version reading from pubspec.yaml]
    └──required by──> [Version bump (patch/minor/major/build)]
    └──required by──> [Smart bump warning from conventional commits]
                           └──required by──> [Integrated bump + changelog + tag workflow]

[Git log parsing]
    └──required by──> [Incremental changelog generation]
    └──required by──> [Conventional commits categorization]
    └──required by──> [Smart bump warning]

[iOS build (flutter build ipa)]
    └──required by──> [TestFlight upload via xcrun altool]
    └──required by──> [TestFlight upload via Fastlane pilot]

[Android build (flutter build appbundle)]
    └──required by──> [Google Play upload via fastlane supply]

[Interactive TUI menus]
    └──enhances──> [Beta command]
    └──enhances──> [Release command]
    └──enhances──> [Screenshot command]

[Screenshot capture]
    └──requires──> [Running iOS Simulator (iOS screenshots)]
    └──requires──> [Running Android emulator (Android screenshots)]

[Bilingual (Arabic + English) interface]
    └──required by──> [All user-facing strings, menus, errors, confirmations]

[Dry-run mode]
    └──threads through──> [All commands that run shell commands or write files]
```

### Dependency Notes

- **Incremental changelog requires per-project config**: The last-released commit SHA must be persisted across runs. The per-project JSON config is the storage mechanism.
- **Smart bump warning requires git log parsing**: Both share the same git log traversal. Build once, use twice.
- **Screenshot capture has external state dependency**: The tool cannot start simulators/emulators — they must already be running. This is a constraint, not a bug.
- **Bilingual interface is pervasive**: Every user-facing string must go through the i18n layer. This is not a feature you add later — it must be threaded in from the start.
- **Dry-run mode is cross-cutting**: Must be threaded into every command at the execa call level. Easy if designed in from the start; painful to retrofit.
- **xcrun altool vs. Fastlane pilot are mutually exclusive upload backends**: Choose one per invocation via config. They do not compose.

---

## MVP Definition

### Launch With (v1)

Minimum viable product — validates that the tool is usable for real deployments.

- [ ] **iOS beta deploy** (flutter build ipa + xcrun altool to TestFlight) — core purpose
- [ ] **Android beta deploy** (flutter build appbundle + fastlane supply to internal track) — symmetric coverage
- [ ] **Per-project JSON config** — required for multi-project use; everything else depends on it
- [ ] **Credentials from env vars with config fallback** — security baseline; without this credentials are mismanaged
- [ ] **Version read/write from pubspec.yaml** — Flutter-specific requirement; no deploy should happen without version awareness
- [ ] **Version bump (build/patch/minor/major)** — without bumping, every deploy would be the same version
- [ ] **Dry-run mode** — required for safe initial use; users need to verify before committing
- [ ] **Interactive TUI menus** — reduces onboarding friction significantly; the key differentiator over raw CLI tools
- [ ] **Bilingual (Arabic + English) interface** — built in from day one; cannot be retrofitted without touching all strings
- [ ] **Basic changelog generation from git commits** — store-ready release notes; table stakes for app store submission flow

### Add After Validation (v1.x)

Features to add once the core deploy flow is confirmed working end-to-end.

- [ ] **Incremental changelog (no duplicates)** — refine changelog to track last SHA; add after basic changelog is working and limitations are clear
- [ ] **Smart bump warning from conventional commits** — analyze commits before bump; only valuable once bump workflow is in daily use
- [ ] **Release (production) commands** — mirror of beta commands targeting production tracks; defer until beta is stable
- [ ] **Fastlane pilot as alternative iOS uploader** — configurable backend; add when xcrun altool limitations are hit

### Future Consideration (v2+)

Features to defer until the core tool is proven.

- [ ] **Screenshot capture from simulators/emulators** — high complexity (device enumeration, concurrent capture, framing); valuable but not needed for initial validation
- [ ] **Conventional commits changelog categorization** — refining changelog into Added/Fixed/Changed sections; polish feature
- [ ] **Integrated bump + changelog + git tag workflow** — single command orchestration; convenient but can be done manually until refined

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| iOS build + TestFlight upload | HIGH | MEDIUM | P1 |
| Android build + Google Play upload | HIGH | MEDIUM | P1 |
| Per-project JSON config | HIGH | LOW | P1 |
| Credentials from env vars + config fallback | HIGH | LOW | P1 |
| Version read/write from pubspec.yaml | HIGH | LOW | P1 |
| Version bump (build/patch/minor/major) | HIGH | LOW | P1 |
| Dry-run mode | HIGH | LOW | P1 |
| Interactive TUI menus | HIGH | MEDIUM | P1 |
| Bilingual Arabic + English interface | HIGH | MEDIUM | P1 |
| Basic changelog from git commits | HIGH | LOW | P1 |
| Incremental changelog (no duplicates) | HIGH | MEDIUM | P2 |
| Smart bump warning from conventional commits | MEDIUM | MEDIUM | P2 |
| Release (production) commands | HIGH | LOW | P2 |
| Fastlane pilot iOS upload backend | MEDIUM | LOW | P2 |
| Screenshot capture (iOS Simulator + Android emulator) | MEDIUM | HIGH | P3 |
| Conventional commits changelog categorization | MEDIUM | LOW | P2 |
| Integrated bump + changelog + git tag workflow | MEDIUM | LOW | P2 |

**Priority key:**
- P1: Must have for v1 launch
- P2: Should have, add in v1.x
- P3: Nice to have, v2+

---

## Competitor Feature Analysis

| Feature | Fastlane | flutter-automatic-deploy | Codemagic CLI tools | Fastforge/Flutter Distributor | flutter-deploy (this project) |
|---------|----------|--------------------------|---------------------|-------------------------------|-------------------------------|
| iOS TestFlight upload | Yes (pilot) | Yes (altool) | Yes (App Store Connect API) | Yes | Yes (altool default, pilot configurable) |
| Android Play upload | Yes (supply) | Yes (service account) | Yes | Yes | Yes |
| Interactive TUI menus | No | No | No | No | Yes (differentiator) |
| Per-project config | Fastfile per project (Ruby) | YAML per project | codemagic.yaml | distribute_options.yaml | JSON per project |
| Bilingual interface | No | No | No | No | Yes (Arabic + English, differentiator) |
| Dry-run mode | No (would need custom lane) | Yes (--dry-run flag) | No | No | Yes |
| Changelog from git commits | No built-in | Yes (all commits, no dedup) | No | No | Yes (incremental, no duplicates) |
| Smart bump warning | No | No | No | No | Yes (differentiator) |
| Screenshot capture | Yes (snapshot, frameit — complex setup) | No | No | No | Yes (simulator/emulator direct) |
| Version bump | Yes (increment_build_number, etc.) | Yes (major/minor/patch/build) | No | No | Yes |
| pubspec.yaml version management | No (native to Xcode/Gradle) | Yes | No | Partial | Yes |
| Language | Ruby | Python | Python | Dart | TypeScript |
| Requires Ruby/rbenv | Yes | No | No | No | No |
| Requires Dart/Flutter SDK for tool itself | No | No | No | Yes | No |

**Source confidence:** MEDIUM — competitor features verified via official docs and GitHub READMEs. Fastlane features HIGH confidence (official docs). flutter-automatic-deploy features HIGH confidence (GitHub README + source). Codemagic CLI features MEDIUM confidence (docs + GitHub). Fastforge MEDIUM confidence (official site + docs).

---

## Sources

- [Fastlane official docs — actions overview](https://docs.fastlane.tools/) — HIGH confidence
- [Fastlane iOS screenshots: snapshot, frameit, capture_screenshots](https://docs.fastlane.tools/getting-started/ios/screenshots/) — HIGH confidence
- [Flutter official CD guide — fastlane + CI integration](https://docs.flutter.dev/deployment/cd) — HIGH confidence
- [flutter-automatic-deploy GitHub — features, flags, changelog generation](https://github.com/filippkowalski/flutter-automatic-deploy) — HIGH confidence (README verified)
- [Fastforge (Flutter Distributor) — getting started](https://fastforge.dev/getting-started) — MEDIUM confidence
- [Codemagic CLI tools GitHub — app-store-connect, google-play commands](https://github.com/codemagic-ci-cd/cli-tools) — MEDIUM confidence
- [altool deprecation status — upload-package still works, upload-app deprecated](https://github.com/fastlane/fastlane/discussions/21347) — MEDIUM confidence (community discussion, multiple sources agree)
- [xcrun altool Xcode 26 issues](https://github.com/fastlane/fastlane/issues/29743) — MEDIUM confidence (active issues, current)
- [Conventional Commits specification](https://www.conventionalcommits.org/en/about/) — HIGH confidence
- [standard-version changelog generation](https://github.com/conventional-changelog/standard-version) — HIGH confidence
- [Automating versioning and changelog in Flutter projects](https://medium.com/fludev/automating-versioning-and-changelog-in-flutter-projects-755274f4499b) — LOW confidence (single blog source)
- [RTL localization terminal limitation — Windows Terminal lacks RTL support](https://github.com/microsoft/terminal/issues/19076) — MEDIUM confidence (official Microsoft repo issue)

---

*Feature research for: flutter-deploy CLI (Node.js TypeScript, iOS + Android, Flutter deployment)*
*Researched: 2026-02-23*
