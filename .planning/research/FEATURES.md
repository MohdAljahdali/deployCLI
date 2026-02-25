# Feature Research — v1.1 Polish & Fixes

**Domain:** Flutter deployment CLI — polish milestone adding alias, version sync, terminal UI, and tech debt fixes
**Researched:** 2026-02-25
**Confidence:** HIGH — all four feature areas verified against existing codebase + standard patterns

---

## Scope Note

This document covers only the **v1.1 additions** to the existing Flutter Deploy CLI. v1.0 features are shipped and documented in the prior FEATURES.md. This file focuses on what changes and what to be careful about.

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features that are table stakes for a v1.1 polish release. Missing these = v1.1 doesn't feel like a real improvement.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| `fd` short alias works after `npm install -g` | Every serious CLI has a short alias. `flutter-deploy` is 14 characters. Users won't type it. `gh`, `eas`, `vercel` are all 2-3 chars. | LOW | npm `bin` field supports multiple keys pointing to same entry point — `"fd": "dist/index.js"` alongside existing `"flutter-deploy": "dist/index.js"`. No code change needed, only `package.json`. |
| Version sync: iOS and Android always share the same build number | Deploying iOS then Android in separate sessions currently allows build numbers to diverge (iOS=build 5, then Android=build 6 because it pulled fresh from pubspec). Users expect the tool to enforce version consistency. | MEDIUM | `computeBumpResult()` already uses `Math.max(lastPublishedIosBuildNumber, lastPublishedAndroidBuildNumber)`. The gap: single-platform commands (not orchestrator) read pubspec directly and don't consult the cross-platform max. Fix: pass the max of both platform build numbers into every deploy path. |
| Config field editing covers all editable fields | The `projects edit` prompt only shows 5 fields. `iosSimulatorUdid` and `androidEmulatorSerial` are stored in `ProjectConfig` but not exposed — users must edit `~/.flutter-deploy/{name}.json` manually. | LOW | Add two entries to the `select` in `promptEditProject()`. Pattern is already established — just replicate the input prompt pattern used for `appStoreUrl`. |
| `iosUploader` config field is actually used | The `ProjectConfig.iosUploader` field is saved in config but the upload method is always prompted interactively. Config field is silently ignored — users who set it via edit are confused. | LOW | In `deploy-ios.ts`, the upload method selection block already has `skipConfirmation` short-circuit. Add a second path: if `projectConfig.iosUploader` is set and `!skipConfirmation`, pre-select it and skip the prompt. |

### Differentiators (Competitive Advantage)

Features in v1.1 that go beyond bug fixes and add competitive quality.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Professional terminal welcome header | CLI tools like `gh`, Vercel CLI, and EAS CLI all open with a polished header (version, project context, status). A bare tool with no identity feels unfinished. The existing `renderHeader()` with boxen is the foundation — improve it. | LOW | Existing: `boxen(title + '\n' + projectLine, { borderStyle: 'round', borderColor: 'cyan' })`. Improvement areas: show tool version from package.json, show last deployed date, show both platform build numbers. No new dependency needed — boxen already installed. |
| Result tables / cards after deploy | Deploy success currently outputs plain `console.log` lines. Professional CLIs render structured summaries: a result card with platform, version, build number, duration, and status. EAS CLI uses tabular output; Vercel CLI uses a clean card format. | LOW | Existing `renderDeploySummary()` in `deploy-confirm.ts` is already structured. Upgrade from plain lines to a boxen card or aligned columns. Use existing `theme` colors. No new library — chalk + manual column alignment or boxen works. |
| macOS guard on iOS commands | Running `flutter-deploy ios` on Linux currently attempts iOS build and fails deep in `flutter build ipa` with an unhelpful error. A proper guard exits early with "iOS deployment requires macOS." `isIosAvailable()` is exported but never called from iOS command entry points. | LOW | `checks.ts` already exports `isIosAvailable(results)` and `runPrerequisiteChecks()`. Guard pattern: `if (process.platform !== 'darwin') { console.error(theme.error('iOS deployment requires macOS')); process.exit(1); }` at the top of iOS command handlers. |
| Google Play env var unified | Two env var names (`GOOGLE_PLAY_KEY_PATH` vs `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY`) exist with split documentation. `resolvePlayKey()` reads only `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY`. Users setting the wrong one get a silent credential-not-found failure. | LOW | Accept both in `resolvePlayKey()`: check `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` first (current behavior), then fall back to `GOOGLE_PLAY_KEY_PATH` as a path-only alias. Log a deprecation hint if the old name is used. |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem like natural v1.1 additions but should be explicitly declined.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| ASCII art / figlet banner in welcome screen | "Make it look more professional." GitHub Copilot CLI did an animated ASCII banner. | ASCII banners consume vertical space (often 6-10 lines) before any content. For a deploy tool run dozens of times per day, this becomes noise. GitHub Copilot CLI's banner was opt-in and for a public product launch, not a personal daily-driver tool. Terminal height is precious. | A clean boxen header with tool name, version, and project context is professional without consuming vertical space. Keep the existing approach, improve the content inside it. |
| Separate per-platform header displays | Show one header for iOS run, different for Android run. | Adds conditional rendering logic that diverges from the single `showHeader()` contract established in startup.ts. The project selection and startup sequence already resolve to a single project context — splitting the header per platform creates two competing code paths. | Show platform names inside the result summary card (already the plan), not in the header. The header shows project context, the result shows platform outcome. |
| Auto-sync versions by querying App Store Connect + Google Play before every run | "Always read the live published version instead of trusting stored config." | App Store Connect and Google Play API calls add 2-5 seconds to startup. The existing `lastPublishedIosBuildNumber` / `lastPublishedAndroidBuildNumber` config fields are updated after each successful deploy. This is the right approach — the stored value is the source of truth. Live API queries belong only at upload time (Android already does `checkVersionCodeAcrossTracks`). | Trust the stored build numbers. They are updated on every successful deploy. If a user deployed outside the tool, they can manually bump via the version command. |
| Database or SQLite for version history | "Store full deploy history, not just last deployed." | This is scope creep for a personal tool. JSON config is simple, portable, and the user can read it. A database adds a new runtime dependency and migration concerns for zero additional user-visible value in this personal use case. | The `lastDeployedAt`, `lastPublishedVersion`, `lastPublishedIosBuildNumber`, and `lastPublishedAndroidBuildNumber` fields in JSON config are sufficient. |
| Interactive field edit for all ProjectConfig fields at once | "Show every field in the edit menu so nothing is hidden." | The config has 17+ fields, many of which should not be touched post-setup (name, path) and some of which are sensitive credentials better managed via env vars. A wall of 17 edit choices is worse UX than the current focused 5+2 approach. | Add only the two missing UX fields (`iosSimulatorUdid`, `androidEmulatorSerial`). Keep credentials in env vars as documented. |

---

## Feature Dependencies

```
[fd short alias]
    └── independent ── package.json bin field only, no code changes

[Version sync]
    └── depends on ── [computeBumpResult() in version.ts]  (already exists)
    └── depends on ── [lastPublishedIosBuildNumber / lastPublishedAndroidBuildNumber] (already in ProjectConfig)
    └── affects ──> [runIosDeployFlow()] (must pass cross-platform max build)
    └── affects ──> [runAndroidDeployFlow()] (must pass cross-platform max build)
    └── affects ──> [version command flow] (single-platform version reads must also cross-check)

[Professional terminal UI]
    └── builds on ── [renderHeader() in ui/header.ts]   (already exists, improve)
    └── builds on ── [renderDeploySummary() in ui/deploy-confirm.ts]  (already exists, improve)
    └── builds on ── [boxen] (already installed)
    └── builds on ── [theme] (already defined)
    └── independent ── no new dependencies needed

[macOS guard for iOS commands]
    └── depends on ── [isIosAvailable() from checks.ts]  (already exported but unused)
    └── depends on ── [getStartupContext() from startup.ts]  (already stores checkResults)
    └── affects ──> [ios command entry point]
    └── affects ──> [runIosDeployFlow() pre-check]

[projects edit: iosSimulatorUdid + androidEmulatorSerial]
    └── depends on ── [promptEditProject() in ui/prompts.ts]  (already exists, extend select choices)
    └── affects ──> [ProjectConfig type]  (fields already defined, no type change needed)

[iosUploader from config]
    └── depends on ── [ProjectConfig.iosUploader]  (already in type and stored in JSON)
    └── affects ──> [deploy-ios.ts upload method selection block]

[Google Play env var unification]
    └── depends on ── [resolvePlayKey() in utils/play-key.ts]
    └── independent ── no type changes, just env var lookup expansion
```

### Dependency Notes

- **Version sync is the riskiest change**: it touches the core deploy flow in both `deploy-ios.ts` and `deploy-android.ts`, plus the standalone `version` command. The sync must happen at **version bump time** (before build), not at upload time. Expo EAS's approach confirms: version source is set when the build starts, not when it uploads. This aligns with the existing orchestrator pattern in `deploy-orchestrator.ts` which already reads `Math.max(lastPublishedIosBuildNumber, lastPublishedAndroidBuildNumber)`. The gap is single-platform standalone commands (`fd ios`, `fd android`) which bypass the orchestrator.

- **UI improvements are the safest changes**: `renderHeader()` and `renderDeploySummary()` are pure render functions with no side effects. Improving them cannot break deploy flows.

- **fd alias requires zero code changes**: The npm `bin` field supports multiple keys pointing to the same file. `"fd": "dist/index.js"` alongside `"flutter-deploy": "dist/index.js"` is the complete implementation. HIGH confidence — official npm docs confirm this pattern.

- **Tech debt fixes are isolated**: `promptEditProject()`, `resolvePlayKey()`, and the iOS command macOS guard are each contained within their respective files. None require type changes.

---

## Version Sync: When Does It Happen?

Research finding: The correct moment is **at version bump time, before the build starts**, not at upload time.

**Evidence:**
1. Expo EAS uses remote version source — version is resolved when the build starts. The store upload uses whatever was set at build start. (HIGH confidence — official Expo docs)
2. Fastlane plugins for Flutter (`flutter_version_manager`) read pubspec.yaml at the start of the lane, before building. (MEDIUM confidence — dev.to article verified against official Fastlane docs)
3. The existing orchestrator (`deploy-orchestrator.ts`) already does this correctly: it reads `Math.max(lastPublishedIosBuildNumber, lastPublishedAndroidBuildNumber)` in Step 1 (version bump) before any build begins.

**The current gap:**
When user runs `fd ios` (standalone, not through orchestrator), `runIosDeployFlow()` calls `readPubspecVersion()` but does NOT call `computeBumpResult()` with cross-platform max. If `lastPublishedIosBuildNumber=5` and `lastPublishedAndroidBuildNumber=7`, a standalone `fd ios` would accept build number 5 from pubspec.yaml even though Android already has build 7 on the store.

**The fix:** Before building, standalone platform commands must check `Math.max(lastPublishedIosBuildNumber, lastPublishedAndroidBuildNumber)` and warn/update pubspec if the current build number would be less than or equal to that max.

---

## MVP Definition for v1.1

### Must Ship (blocking v1.1 release)

- [ ] **`fd` alias** — Zero memorization: user types `fd` not `flutter-deploy`. 5-minute implementation: add to `package.json` bin.
- [ ] **Version sync** — Prevents iOS+Android build number divergence. The existing `lastPublished*BuildNumber` fields and `computeBumpResult()` logic already exist; close the gap in standalone command paths.
- [ ] **`iosUploader` from config** — Config field is stored but silently ignored. This is a bug masquerading as missing polish. Users who set it are confused.
- [ ] **`projects edit` adds iosSimulatorUdid + androidEmulatorSerial** — Currently requires manual JSON editing. The screenshot flow needs these fields at session start — they must be editable via the TUI.
- [ ] **macOS guard** — `isIosAvailable()` is exported but never called. Running `fd ios` on Linux fails deep with an unhelpful error. Guard must be at command entry point, not buried in the build step.
- [ ] **Google Play env var unified** — Two names documented in two places. Accept both in `resolvePlayKey()`, deprecation hint for old name.

### Should Ship (polish, not blocking)

- [ ] **Enhanced welcome header** — Show tool version, last deployed date, per-platform build numbers. Boxen already used — upgrade content.
- [ ] **Deploy result card** — Upgrade `renderDeploySummary()` from plain lines to a structured card with platform, version, build number, duration, status.

### Defer to v1.2+

- [ ] **Per-project language override** — `ProjectConfig.language` field exists but is a forward-compat stub. Currently language is global. Defer until there is an actual use case.
- [ ] **Startup version check** — Check npm registry for newer version of the tool. Nice to have but adds a network call to every startup. Not worth the latency for a personal tool.

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| `fd` short alias | HIGH (daily QoL) | LOW (package.json only) | P1 |
| Version sync (standalone commands) | HIGH (correctness bug) | MEDIUM (touches deploy flows) | P1 |
| `iosUploader` from config | HIGH (broken config field) | LOW (deploy-ios.ts only) | P1 |
| `projects edit`: iosSimulatorUdid/androidEmulatorSerial | HIGH (manual JSON edit required) | LOW (add 2 choices to select) | P1 |
| macOS guard for iOS commands | HIGH (confusing error on Linux) | LOW (3-line guard per command) | P1 |
| Google Play env var unification | MEDIUM (silent failure for wrong name) | LOW (resolvePlayKey() only) | P1 |
| Enhanced welcome header | MEDIUM (polish) | LOW (boxen content only) | P2 |
| Deploy result card | MEDIUM (polish) | LOW (renderDeploySummary() only) | P2 |

**Priority key:**
- P1: Must have for v1.1 — bug fix or missing functionality
- P2: Polish — quality improvement, safe to include if P1 is done

---

## Competitor Feature Analysis (v1.1 specifics)

| Pattern | gh CLI | Vercel CLI | EAS CLI | flutter-deploy v1.0 | flutter-deploy v1.1 |
|---------|--------|------------|---------|---------------------|---------------------|
| Short alias | `gh` (2 chars) | `vercel` (6 chars) | `eas` (3 chars) | `flutter-deploy` (14 chars) | `fd` (2 chars) |
| Cross-platform version sync | n/a | n/a | Yes (autoIncrement at build time) | No (orchestrator only, standalone broken) | Yes (all paths) |
| Welcome header with project context | Yes | Yes | Yes | Yes (boxen) | Yes (improved content) |
| Result summary card/table | Yes (structured output) | Yes (clean card format) | Yes (tabular) | Plain console.log lines | Card format |
| macOS guard on platform-specific commands | n/a | n/a | n/a | Missing | Added |
| Config field edit coverage | n/a | n/a | n/a | 5 fields (missing 2) | 7 fields |

**Source confidence:** MEDIUM — CLI patterns observed from official docs and community articles. EAS version sync: HIGH (official Expo docs). npm bin alias: HIGH (official npm docs).

---

## Sources

- [npm official docs — bin field](https://docs.npmjs.com/files/package.json/) — HIGH confidence (official)
- [Expo EAS app versions — version source at build time](https://docs.expo.dev/build-reference/app-versions/) — HIGH confidence (official)
- [UX patterns for CLI tools — Lucas F. Costa](https://lucasfcosta.com/2022/06/01/ux-patterns-cli-tools.html) — MEDIUM confidence (community article)
- [GitHub Copilot CLI ASCII banner engineering](https://github.blog/engineering/from-pixels-to-characters-the-engineering-behind-github-copilot-clis-animated-ascii-banner/) — MEDIUM confidence (official GitHub blog, but for a different use case than personal tool)
- [Automating Flutter App Versioning — Fastlane Plugin](https://dev.to/rubicon_dev/automating-flutter-app-versioning-using-fastlane-plugin-1d6) — MEDIUM confidence (dev.to, verified approach matches Expo pattern)
- [EAS CLI GitHub — command reference](https://github.com/expo/eas-cli) — MEDIUM confidence (GitHub, official repo)
- Codebase inspection: `src/utils/version.ts`, `src/utils/deploy-orchestrator.ts`, `src/utils/deploy-ios.ts`, `src/utils/deploy-android.ts`, `src/utils/play-key.ts`, `src/utils/checks.ts`, `src/ui/prompts.ts`, `src/ui/header.ts`, `src/ui/table.ts`, `src/types/config.ts` — HIGH confidence (direct source)

---

*Feature research for: flutter-deploy CLI v1.1 (polish and tech debt milestone)*
*Researched: 2026-02-25*
