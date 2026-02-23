# Project Research Summary

**Project:** flutter-deploy CLI
**Domain:** Node.js TypeScript CLI — Flutter mobile deployment automation (iOS + Android)
**Researched:** 2026-02-23
**Confidence:** HIGH

## Executive Summary

flutter-deploy is a personal Node.js TypeScript CLI tool that automates the deployment of Flutter mobile applications to TestFlight (iOS) and Google Play (Android). Research across stack, features, architecture, and pitfalls converges on a clear pattern: build a layered TypeScript CLI with Commander for command parsing, @inquirer/prompts for interactive TUI menus, execa for safe subprocess execution, and typesafe-i18n for bilingual Arabic/English support. The project has well-understood precedent in tools like flutter-automatic-deploy, Fastlane, and Codemagic CLI — but can meaningfully differentiate through interactive menus (no competitor has a TUI), incremental duplicate-free changelogs, and smart version bump warnings from conventional commits. The recommended stack is fully verified with live npm versions as of 2026-02-23.

The biggest strategic risk is scope creep. The anti-features research is emphatic: CI/CD pipeline generation, cloud builds, code signing management, web/desktop deployment, and plugin systems are all out of scope. Each would balloon the project into a different product category. The tool should be a sharp single-purpose mobile deploy CLI that calls `flutter build` and uploads to the two mobile stores — everything else is someone else's problem. The second major risk is operational: xcrun altool has known silent failure modes under Xcode 26, pubspec.yaml is commonly parsed incorrectly with regex, and the Google Play API has a first-upload prerequisite that confuses users. These are all avoidable with specific techniques identified in research.

The architecture is well-established: a strict layered structure separating Entry Point, Commands, UI, Utils, and Shell Execution, with the Command-as-Thin-Orchestrator pattern throughout. Implementation should follow the build order in ARCHITECTURE.md — types and i18n first, then data access utils, then shell wrappers, then UI layer, then command orchestrators. Bilingual support and dry-run mode are cross-cutting concerns that must be threaded in from day one; retrofitting either is painful. The MVP is 10 features covering the full iOS + Android beta deploy cycle.

## Key Findings

### Recommended Stack

The stack is a well-curated set of current-generation Node.js CLI libraries, all with full TypeScript support. The key architectural choice is tsup as the bundler — it resolves the ESM-only dependency problem for chalk, ora, and boxen by bundling them into CJS output, which is the cleanest distribution format for a CLI installed via npm. Commander v14 requires Node >=20 and is the right choice for the subcommand structure (`beta`, `release`, `ios`, `android`, `version`, `bump`, `screenshots`). One critical security note: chalk@5.6.1 was a malicious supply-chain package; pin to `^5.6.2` and audit any lockfiles from September 8, 2025.

**Core technologies:**
- **Node.js >=20.5.0**: Required by Commander v14 and execa v9; Node 20 LTS is the target
- **TypeScript ~5.8 + tsup ^8.5.1**: Production type safety; tsup bundles ESM-only deps into CJS output cleanly
- **commander ^14.0.3**: Subcommand parsing with built-in TypeScript types; no @types/commander needed
- **@inquirer/prompts ^8.3.0**: Interactive TUI menus — the primary differentiator over all competitor tools
- **execa ^9.6.1**: Safe subprocess execution with array args (no shell injection); streaming output for flutter build
- **chalk ^5.6.2 + ora ^9.3.0 + boxen ^8.0.1**: Terminal styling, spinners, boxed output (all ESM-only; tsup resolves)
- **fs-extra ^11.3.3**: Config file I/O with readJson/outputJson; no regex/manual parsing
- **semver ^7.7.4**: Canonical semver parsing and bump operations for pubspec.yaml version management
- **typesafe-i18n ^5.27.1**: Compile-time-safe bilingual Arabic + English; ~1kb runtime; must be threaded in from day one
- **vitest ^4.0.18**: TypeScript-native testing; required for unit-testing utils in isolation

### Expected Features

The feature landscape is well-defined with clear priority tiers. All 10 P1 features for v1 are identified with implementation details and dependency ordering. The competitor analysis shows no existing tool combines TUI menus + bilingual support + incremental changelog — these three together define the differentiation.

**Must have (table stakes):**
- iOS beta deploy (flutter build ipa + xcrun altool to TestFlight) — core purpose
- Android beta deploy (flutter build appbundle + fastlane supply to Play internal track) — symmetric coverage
- Per-project JSON config at `~/.flutter-deploy/{projectName}.json` — required by all other features
- Credentials from env vars with config fallback — security baseline for CI/CD use
- Version read/write from pubspec.yaml — Flutter-specific; no deploy without version awareness
- Version bump (build/patch/minor/major using semver) — without this, every deploy has the same version
- Dry-run mode (gate all execa calls; print would-be commands) — trust baseline for first use
- Interactive TUI menus — primary UX differentiator; eliminates memorization burden
- Bilingual Arabic + English interface — cannot be retrofitted; must be in from day one
- Basic changelog generation from git commits — store-ready release notes

**Should have (competitive — v1.x):**
- Incremental changelog with no duplicate entries (SHA-anchored, not tag-anchored) — upgrade over competitors
- Smart bump warning from conventional commits (feat: → suggest minor, BREAKING CHANGE: → suggest major)
- Release (production) commands mirroring beta commands
- Fastlane pilot as configurable iOS upload backend alternative to xcrun altool
- Conventional commits changelog categorization (Added/Fixed/Changed sections)
- Integrated bump + changelog + git tag single-command workflow

**Defer (v2+):**
- Screenshot capture from iOS Simulator + Android emulator (HIGH complexity: device enumeration, UDID selection, concurrent capture)
- CI/CD server integration — out of scope; document how to call the CLI as a CI step
- Code signing management — refer users to fastlane match / Xcode automatic signing
- Web/desktop deployment — entirely different upload toolchains; out of scope

### Architecture Approach

The architecture follows a strict 5-layer separation: Entry Point (`src/index.ts`) → Command orchestrators (`src/commands/`) → UI layer (`src/ui/`) → Utility modules (`src/utils/`) → Shell execution (execa). Commands are thin orchestrators that sequence util calls and delegate all output to the UI layer. Utilities are single-concern modules with no cross-dependencies — each can be unit tested in isolation. The i18n module is accessible from all layers since error messages in `utils/checks.ts` need translations just as much as TUI prompts do.

**Major components:**
1. **`src/commands/`** — Thin orchestrators: load config → validate → build → upload → report. Never call execa directly; never write to stdout directly.
2. **`src/utils/`** — Single-concern modules: config (fs-extra), pubspec (js-yaml), version (semver), git (execa log), flutter (execa build), upload (xcrun/fastlane), checks (pre-run guards), prefs (user preferences).
3. **`src/ui/`** — Isolated presentation: menu (inquirer select), header (chalk + boxen), prompts (reusable inquirer forms). Nothing in ui/ runs shell commands.
4. **`src/i18n/`** — Locale strings for English (base) and Arabic. All user-facing strings go through typesafe-i18n; missing keys are compile-time errors.
5. **`src/types/`** — Shared TypeScript interfaces (ProjectConfig, DeployOptions, BuildTarget). Runtime-free; safe to import from anywhere.

### Critical Pitfalls

Research identified 10 pitfalls, of which 5 are critical enough to shape implementation from the start:

1. **xcrun altool silent failures under Xcode 26** — Always parse `--output-format json` and check `os-status` field; never rely on process exit code alone. Always pass `--apple-id` numerically. Consider fastlane pilot as the primary iOS upload path.

2. **pubspec.yaml parsed with regex instead of js-yaml** — A regex on `version:` breaks on YAML comments near the version line, multi-document files, and the `+` build number separator. Use `js-yaml` or the `yaml` npm package from day one; never prototype with regex.

3. **Android versionCode must strictly increase across ALL tracks** — Before any Android deploy, query the Google Play API for the highest versionCode across internal/alpha/beta/production tracks, not just the target track. A build deployed to internal track counts against all future production deployments.

4. **App Store Connect .p8 API key cannot be stored as a raw multiline env var** — The `.p8` file must exist on disk at `~/.appstoreconnect/private_keys/AuthKey_<ID>.p8`. If storing in CI env vars, base64-encode and decode to disk at startup. Storing the multiline PEM content directly in a shell variable corrupts the key.

5. **Changelog deduplication breaks when git tags are missing or inconsistently named** — Store the last-released commit SHA in per-project config after each successful deployment. Use SHA range (`<sha>..HEAD`) as the changelog anchor; treat tags as a secondary fallback. Never rely on tag naming conventions alone.

## Implications for Roadmap

Based on the architecture build order in ARCHITECTURE.md and the feature dependency graph in FEATURES.md, the natural phase structure mirrors the implementation dependency chain. The pitfall-to-phase mapping from PITFALLS.md further refines what each phase must validate before proceeding.

### Phase 1: Foundation — Types, i18n, Config, and Environment Checks

**Rationale:** Every other component depends on these. The bilingual i18n system cannot be retrofitted — threading it in first means every subsequent module can call `L[lang].key()` from the start. Types prevent circular import issues later. The config module is the most-depended-upon utility (5+ other modules pass ProjectConfig as a parameter). Pre-run checks (`utils/checks.ts`) gate all commands; implementing first means they're always present.

**Delivers:** TypeScript project scaffold, typesafe-i18n with English + Arabic locales, per-project JSON config with env var merging, pre-run environment guard (flutter/git/xcrun/adb/fastlane on PATH).

**Addresses features:** Per-project JSON config, credentials from env vars with config fallback, bilingual interface.

**Avoids pitfalls:** Missing i18n causing silent English-only fallback; config read/write scattered across modules.

**Research flag:** Standard patterns — no research phase needed. tsup setup and typesafe-i18n generator configuration are well-documented.

---

### Phase 2: Version Management — pubspec.yaml Read/Write and Semver Bump

**Rationale:** Version management is a foundational dependency for both the bump command and the deploy commands (which must read the current version). Implementing and validating this early prevents the pubspec.yaml parsing pitfall from being discovered mid-deployment flow. The version bump logic also gates the smart bump warning feature.

**Delivers:** `utils/pubspec.ts` (js-yaml-based read/write that preserves formatting), `utils/version.ts` (semver.inc wrappers), `commands/version.ts` (display command), `commands/bump.ts` (bump with confirmation prompt).

**Addresses features:** Version read from pubspec.yaml, version bump (build/patch/minor/major).

**Avoids pitfalls:** Regex parsing of pubspec.yaml (use js-yaml); Android versionCode monotonic increase (surface warnings before writing).

**Research flag:** Standard patterns — js-yaml API is simple; semver.inc is canonical.

---

### Phase 3: iOS Build and Upload

**Rationale:** iOS deploy is the first core deliverable. Building iOS before Android matches the typical Flutter developer workflow (Mac required for iOS; Android can run on any OS). Implementing the xcrun altool JSON output parsing and .p8 key bootstrap logic early — before Android — means the credential patterns are established for reuse.

**Delivers:** `utils/flutter.ts` (flutter build ipa with dry-run gating), `utils/upload.ts` (xcrun altool with JSON output parsing), `commands/ios.ts` (orchestrator with ora spinner and confirmation prompt), `.p8` key file bootstrap from env var.

**Addresses features:** iOS build + TestFlight upload, dry-run mode, progress indicators.

**Avoids pitfalls:** altool silent failures (JSON output parsing + `--apple-id`); altool vs notarytool confusion (document in code); ExportOptions.plist missing for push-notification apps; `--export-method app-store` deprecation (use `app-store-connect`); .p8 key newline corruption (base64 encode/decode pattern).

**Research flag:** NEEDS RESEARCH PHASE — xcrun altool Xcode 26 behavioral changes are actively evolving (fastlane issues #29739, #29743 are unresolved as of research date). Verify current altool JSON output format against a live Xcode 26 build environment before finalizing the JSON parsing implementation.

---

### Phase 4: Android Build and Upload

**Rationale:** Android deploy mirrors iOS but with different tooling concerns. fastlane supply has the first-upload prerequisite and cross-track versionCode constraint. Implementing after iOS means the dry-run pattern, spinner lifecycle, and config-loading pattern are already established and can be reused directly.

**Delivers:** `flutter build appbundle` wrapper, fastlane supply integration, versionCode cross-track validation via Google Play API, first-upload prerequisite detection, `commands/android.ts` orchestrator.

**Addresses features:** Android build + Google Play upload, platform-specific deploy commands.

**Avoids pitfalls:** Google Play first-upload prerequisite (detect 404, surface clear message); versionCode must increase across all tracks (query all tracks before building); service account JSON not committed to git (validate path, add to .gitignore).

**Research flag:** NEEDS RESEARCH PHASE — Google Play API pagination for querying max versionCode across all tracks needs verification. fastlane supply authentication with service account JSON has multiple documented gotchas.

---

### Phase 5: Interactive TUI and Combined Beta/Release Commands

**Rationale:** With iOS and Android both working as individual commands, the interactive menu and combined beta/release commands can be built on top. The TUI is the primary differentiator but requires both platform commands to be functional before it adds value. The beta command is an orchestration of phases 2+3+4.

**Delivers:** `ui/menu.ts` (inquirer select main menu), `ui/header.ts` (boxen branded header), `ui/prompts.ts` (reusable confirm/select helpers), `commands/beta.ts` (iOS + Android beta in sequence with platform selector), `commands/release.ts` (production tracks with explicit confirmation guard).

**Addresses features:** Interactive TUI menus with keyboard navigation, beta/release distinction, platform selectors (--ios/--android), production deploy confirmation prompt.

**Avoids pitfalls:** Inquirer launched when stdin is not a TTY (check `process.stdin.isTTY`); spinner hiding build output on failure (stream to log file, print last N lines on failure); no confirmation for production deploy (require explicit --yes or interactive confirm for release commands).

**Research flag:** Standard patterns — inquirer and Commander integration is well-documented in Context7.

---

### Phase 6: Changelog Generation

**Rationale:** Changelog generation depends on git log parsing (`utils/git.ts`) and the per-project config's stored commit SHA anchor. Implementing after the deploy commands means the anchor-writing logic naturally hooks into a real deployment cycle. Basic changelog (Phase 6a) first; incremental deduplication (Phase 6b) after validation.

**Delivers:** `utils/git.ts` (git log parsing, commit SHA anchor read/write), basic changelog appended to CHANGELOG.md during bump/deploy, incremental SHA-anchored changelog with no duplicates, conventional commit parsing (feat/fix/chore categorization for Added/Fixed/Changed sections).

**Addresses features:** Basic changelog from git commits (v1), incremental changelog with no duplicates (v1.x), conventional commit categorization (v1.x), smart bump warning (v1.x), integrated bump + changelog + git tag workflow (v1.x).

**Avoids pitfalls:** Changelog deduplication with missing/inconsistent tags (use stored commit SHA, not tag, as anchor); changelog including merge commits (filter with `--no-merges`).

**Research flag:** Standard patterns — git log range syntax is well-established. Conventional commit regex parsing is simple; no library needed.

---

### Phase 7: Screenshot Capture

**Rationale:** Screenshot capture is deferred to v2+ per FEATURES.md because of HIGH complexity: device enumeration, UDID/serial selection, concurrent capture across platforms, and the external-state dependency on running simulators/emulators. Implementing last means the CLI core is stable before adding the highest-complexity feature.

**Delivers:** `commands/screenshots.ts` (iOS Simulator UDID-based capture + Android emulator serial-based capture), device enumeration, `--device` flag for manual selection.

**Addresses features:** Screenshot capture from iOS Simulator + Android emulator.

**Avoids pitfalls:** Multiple booted simulators breaking screenshot capture (enumerate with simctl list, select by UDID from config; never use `booted` shorthand); multiple connected Android devices (run adb devices, filter to emulators, use `-s <serial>`).

**Research flag:** NEEDS RESEARCH PHASE — xcrun simctl device enumeration JSON format and adb emulator serial selection have known edge cases (multiple simulator versions, physical device connected alongside emulator). Verify current behavior before implementation.

---

### Phase Ordering Rationale

- **Foundation before everything**: bilingual i18n and per-project config are depended upon by all other modules — building them first prevents the most expensive retrofitting problems.
- **Version management before deploy**: deploy commands read pubspec.yaml version; implementing version management first means deploy commands have a tested version API to call.
- **iOS before Android**: matches macOS development workflow; establishes credential patterns (execa array args, dry-run gating, altool JSON parsing) that Android phase can reuse.
- **TUI after both platforms work**: interactive menus only add value once they wrap functional commands; building the TUI shell first would require mocking the underlying commands.
- **Changelog after deploy infrastructure**: the SHA anchor that prevents changelog duplicates is written after a successful deployment; the deploy infrastructure must exist first.
- **Screenshots last**: highest complexity, lowest MVP necessity, external state dependency on running simulators.

### Research Flags

Phases needing deeper research during planning:

- **Phase 3 (iOS Upload):** xcrun altool behavior under Xcode 26 is actively changing (unresolved fastlane GitHub issues as of research date). Before finalizing the JSON output parsing implementation, verify the actual output format with a live Xcode 26 environment. The `--use-old-altool` workaround may or may not be needed.
- **Phase 4 (Android Upload):** Google Play API for querying max versionCode across all tracks needs hands-on API verification. fastlane supply service account setup has multiple documented failure modes that require validation against a real Play Console account.
- **Phase 7 (Screenshots):** xcrun simctl and adb device enumeration edge cases need empirical testing. The behavior with mixed physical + virtual devices is not fully documented.

Phases with standard patterns (can skip research-phase):

- **Phase 1 (Foundation):** tsup config, typesafe-i18n generator, and per-project JSON config patterns are all well-documented with official sources.
- **Phase 2 (Version Management):** js-yaml API is simple and stable; semver.inc is canonical and well-tested.
- **Phase 5 (TUI):** Commander + @inquirer/prompts integration is well-documented in Context7 with verified TypeScript examples.
- **Phase 6 (Changelog):** git log range syntax and conventional commit regex parsing are established patterns; no third-party library needed.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All version numbers verified live against npm registry 2026-02-23. Rationale backed by Context7 official documentation for commander, execa, inquirer, chalk, tsup. One supply-chain note (chalk@5.6.1) corroborated by multiple security vendors. |
| Features | MEDIUM-HIGH | Competitor feature analysis verified via official docs and GitHub READMEs (Fastlane HIGH, flutter-automatic-deploy HIGH, Codemagic MEDIUM). Differentiator claims confirmed as absent from all competitors. One blog source (Medium, LOW confidence) for changelog automation pattern — discounted in recommendations. |
| Architecture | HIGH | Layer separation patterns verified against Context7 commander.js documentation, real-world CLI repos (mobilecli, cli-typescript-starter), and Node.js official docs for subprocess security. Anti-patterns are grounded in observed real-world mistakes. |
| Pitfalls | HIGH for tooling pitfalls | xcrun altool silent failure and Xcode 26 changes are verified against active fastlane GitHub issues (#29739, #29743, #29698). pubspec.yaml YAML parsing pitfall backed by official Dart pubspec docs. Google Play first-upload prerequisite backed by official fastlane docs. .p8 key handling backed by official fastlane App Store Connect API docs. Screenshot device selection backed by Android official docs and NSHipster. |

**Overall confidence:** HIGH

### Gaps to Address

- **xcrun altool Xcode 26 behavior**: The fastlane issues (#29739, #29743) are unresolved as of research date. The exact JSON output format altool uses under Xcode 26 (vs. older Xcode) needs empirical verification with a live Xcode 26 environment before the iOS upload implementation is finalized. This is the single highest-risk unknown in the project.

- **Google Play API versionCode query scope**: Research confirmed the requirement to query all tracks, but the specific API endpoint pagination behavior for accounts with many historical builds needs validation against a real Play Console account. fastlane supply abstracts this but its underlying behavior is MEDIUM-confidence.

- **RTL terminal rendering for Arabic**: typesafe-i18n provides correct Arabic strings, but actual RTL layout rendering is terminal-emulator-dependent. Windows Terminal has a documented open issue (#19076) for RTL support. The tool should document this constraint: Arabic text is correct but visual RTL direction may not render in all terminals. This is a known limitation, not a bug to fix.

- **altool deprecation timeline**: Apple has not announced a hard EOL date for altool iOS distribution. If altool is removed before a replacement is documented, the iOS upload path breaks. Mitigation: implement Fastlane pilot as the configurable alternative (v1.x feature) before altool is removed. Monitor fastlane repo for announcements.

## Sources

### Primary (HIGH confidence)
- Context7 `/tj/commander.js` — Commander v14 TypeScript API, subcommand registration, option binding
- Context7 `/sboudrias/inquirer.js` — @inquirer/prompts TypeScript examples, select/checkbox/confirm
- Context7 `/sindresorhus/execa` — execa v9 array args, streaming, `$` template syntax
- Context7 `/chalk/chalk` — chalk v5 ESM status, color levels
- Context7 `/sindresorhus/ora` — ora spinner lifecycle, succeed/fail/warn
- Context7 `/jprichardson/node-fs-extra` — readJson, outputJson API
- Context7 `/websites/tsup_egoist_dev` — tsup CLI build, shebang, entry points
- npm registry (live, 2026-02-23) — all version numbers verified
- [fastlane/fastlane Issue #29743](https://github.com/fastlane/fastlane/issues/29743) — altool Xcode 26 silent failures
- [fastlane/fastlane Issue #29739](https://github.com/fastlane/fastlane/issues/29739) — fastlane failure detection broken Xcode 26
- [fastlane/fastlane Issue #29698](https://github.com/fastlane/fastlane/issues/29698) — altool wrong app selection with multiple bundle IDs
- [Apple TN3147](https://developer.apple.com/documentation/technotes/tn3147-migrating-to-the-latest-notarization-tool) — notarytool scope (macOS notarization only, NOT iOS upload)
- [Flutter Issue #149369](https://github.com/flutter/flutter/issues/149369) — `--export-method app-store` deprecated, use `app-store-connect`
- [Flutter Issue #177853](https://github.com/flutter/flutter/issues/177853) — flutter build ipa ExportOptions.plist for push notifications
- [Flutter docs: Build and release iOS app](https://docs.flutter.dev/deployment/ios) — official iOS deployment guidance
- [fastlane docs: upload_to_play_store](https://docs.fastlane.tools/actions/upload_to_play_store/) — supply prerequisites
- [fastlane docs: App Store Connect API .p8 key handling](https://docs.fastlane.tools/app-store-connect-api/) — base64 key content
- [Dart docs: pubspec file — version format](https://dart.dev/tools/pub/pubspec) — `version: X.Y.Z+N` format specification
- [Android ADB docs — device selection -s flag](https://developer.android.com/tools/adb) — multi-device selection

### Secondary (MEDIUM confidence)
- [Fastlane official docs](https://docs.fastlane.tools/) — competitor feature analysis
- [flutter-automatic-deploy GitHub](https://github.com/filippkowalski/flutter-automatic-deploy) — competitor feature comparison, changelog deduplication issue
- [Codemagic CLI tools GitHub](https://github.com/codemagic-ci-cd/cli-tools) — competitor App Store Connect integration
- [Fastforge (Flutter Distributor) docs](https://fastforge.dev/getting-started) — competitor multi-platform approach
- [NSHipster simctl](https://nshipster.com/simctl/) — `booted` selector behavior with multiple simulators
- mobilecli GitHub (`mobile-next/mobilecli`) — real-world mobile CLI file structure pattern
- kucherenko/cli-typescript-starter — TypeScript CLI commands/utils separation pattern
- WebSearch: chalk supply chain incident Sep 2025 — corroborated by Semgrep, Wiz, Sonatype
- [Microsoft Terminal Issue #19076](https://github.com/microsoft/terminal/issues/19076) — RTL support limitation

### Tertiary (LOW confidence)
- [Medium/fludev: Automating versioning and changelog in Flutter projects](https://medium.com/fludev/automating-versioning-and-changelog-in-flutter-projects-755274f4499b) — changelog automation pattern (single source; recommendations discounted)

---
*Research completed: 2026-02-23*
*Ready for roadmap: yes*
