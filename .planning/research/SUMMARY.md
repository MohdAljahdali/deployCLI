# Project Research Summary

**Project:** Flutter Deploy CLI v1.1 — Polish and Tech Debt Milestone
**Domain:** Node.js TypeScript CLI tool (Flutter deployment automation)
**Researched:** 2026-02-25
**Confidence:** HIGH — all three research files derived from direct codebase inspection and verified npm sources

## Executive Summary

v1.1 is a polish-and-correctness milestone for a shipping CLI tool, not a greenfield build. Every one of the 7 items in scope is a targeted modification to an existing file. There are zero new npm dependencies, zero new directories, and zero architectural risk. The two highest-value changes are version sync (a correctness gap where standalone `fd ios` and `fd android` commands bypass the cross-platform build-number guard that the orchestrator already enforces) and the `fd` short alias (a pure `package.json` change that removes a 14-character typing burden). The remaining 5 items are focused tech debt fixes: a config field stored but silently ignored (`iosUploader`), two config fields missing from the edit TUI (`iosSimulatorUdid`, `androidEmulatorSerial`), a macOS guard exported but never called (`isIosAvailable`), and a Google Play env var that accepts the wrong name silently.

The recommended approach is zero-dependency throughout. Version sync uses config-based tracking — two new optional string fields (`lastDeployedIosVersion`, `lastDeployedAndroidVersion`) added to `ProjectConfig` — rather than querying the App Store Connect API. Config-based tracking is instant, offline-capable, and the infrastructure is already in place: `saveProjectConfig()` is called on every successful upload in both deploy flows. For the enhanced terminal UI, chalk + `String.padEnd()` replaces any table library; all three CJS table packages investigated (`cli-table3`, `tty-table`, `table`) have ESM-incompatibility issues that would require workarounds the existing stack specifically avoids.

The single architectural constraint that governs all of v1.1 is the existing `skipConfirmation` flag pattern. When the combined deploy orchestrator calls a per-platform flow with `skipConfirmation: true`, any new interactive check must warn but not re-prompt. The version sync check must respect this flag. Violating it breaks the combined iOS+Android deploy flow. All other v1.1 changes are isolated to their own files and carry no cross-cutting risk.

---

## Key Findings

### Recommended Stack

The v1.1 stack is identical to v1.0. The only `package.json` change for the entire milestone is adding `"fd": "dist/index.js"` to the `bin` field alongside the existing `"flutter-deploy"` entry. Both entries resolve to the same compiled output; npm creates a separate symlink for each key automatically. No `tsup.config.ts` changes are needed.

For terminal UI improvements, the existing chalk + boxen combination handles all v1.1 needs. All three table libraries investigated are CJS-only and conflict with the project's ESM-first tsup build. Manual column alignment via `String.padEnd()` produces equivalent output with zero dependency overhead. Boxen's `title`, `padding`, `borderStyle`, and `borderColor` options cover welcome header and deploy result card requirements without adding anything new.

**Core technologies (unchanged from v1.0):**
- commander ^14.0.3 — CLI argument parsing; not modified in v1.1
- @inquirer/prompts ^8.3.0 — interactive prompts; used in `promptEditProject` and version sync confirm
- chalk ^5.6.2 — terminal styling; used for column alignment in UI improvements (pin to ^5.6.2 or higher; 5.6.1 was a malicious supply-chain publish on September 8, 2025)
- boxen ^8.0.1 — bordered terminal output; enhanced content in `header.ts`
- execa ^9.6.1 — shell command execution; not modified in v1.1
- fs-extra ^11.3.3 — config file I/O; handles the two new `ProjectConfig` fields automatically
- semver ^7.7.4 — version parsing; not modified in v1.1
- typesafe-i18n ^5.27.1 — bilingual Arabic/English; not modified in v1.1

**What NOT to add for v1.1:**

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `jose` / `jsonwebtoken` | App Store Connect API not needed for config-based version sync | Existing fs-extra + ProjectConfig fields |
| `cli-table3` / `tty-table` / `table` | All CJS-only; ESM conflict with tsup output | chalk + `String.padEnd()` |
| `ink` / `blessed` | Full TUI framework; overkill | boxen + chalk for layout |

### Expected Features

**Must have (P1 — blocks v1.1 release):**
- `fd` short alias — users expect 2-3 character aliases; `gh`, `eas`, `vercel` are 2-6 chars; `flutter-deploy` is 14
- Version sync on standalone commands — correctness bug: `fd ios` and `fd android` bypass the cross-platform build-number max that the orchestrator already enforces
- `iosUploader` read from config — stored field is silently ignored; users who set it via `projects edit` get no benefit
- `projects edit` exposes missing fields — currently requires manual JSON editing for `iosSimulatorUdid`, `androidEmulatorSerial`, and credential fields
- macOS guard on iOS commands — `isIosAvailable()` is exported from `checks.ts` but never called from command entry points; `fd ios` on Linux fails deep with an unhelpful error
- Google Play env var unification — two env var names documented; wrong name gives silent credential failure

**Should have (P2 — polish, ship after P1 is done):**
- Enhanced welcome header — show tool version, last deployed date, per-platform build numbers inside existing boxen banner
- Deploy result card — upgrade `renderDeploySummary()` from plain `console.log` lines to a structured boxen card with platform, version, build number, duration, status

**Defer to v1.2+:**
- Per-project language override — `ProjectConfig.language` is a forward-compat stub; no active use case
- Startup version check (npm registry) — adds network call to every startup; not worth the latency for a personal tool
- Database/SQLite for deploy history — scope creep; the four existing `lastPublished*` JSON fields are sufficient

### Architecture Approach

All v1.1 changes are targeted modifications to existing files within the established four-layer architecture: Entry (`index.ts`) → Startup pipeline (`startup.ts`) → Commands (`commands/*.ts` + `ui/menu.ts`) → Utils (`utils/deploy-*.ts`, `ui/*.ts`). The most significant change — version sync — adds two fields to `src/types/config.ts` and modifies `deploy-ios.ts` and `deploy-android.ts` to read/write them, following the exact pattern already established by the existing `lastPublishedIosBuildNumber` / `lastPublishedAndroidBuildNumber` integer fields.

**Files modified in v1.1 (12 files total):**
1. `package.json` — add `fd` bin entry
2. `src/types/config.ts` — add `lastDeployedIosVersion`, `lastDeployedAndroidVersion` optional string fields
3. `src/utils/deploy-ios.ts` — version sync check + write on upload success; `iosUploader` preference as select default
4. `src/utils/deploy-android.ts` — version sync check + write on upload success
5. `src/utils/play-key.ts` — env var alias (conditional on rename decision)
6. `src/ui/prompts.ts` — add missing credential fields to `promptEditProject` select
7. `src/ui/header.ts` — enhanced visual design with tool version, last deployed date, per-platform build numbers
8. `src/startup.ts` — enhanced first-run welcome section
9. `src/commands/ios.ts` — macOS guard at action handler entry
10. `src/commands/beta.ts` — macOS guard before iOS paths
11. `src/commands/release.ts` — macOS guard before iOS paths
12. `src/ui/menu.ts` — macOS guard for iOS menu choices

**Files NOT modified:** android.ts, screenshots.ts, version.ts, changelog.ts, config.ts, ios-build.ts, ios-upload.ts, android-build.ts, android-upload.ts, api-key.ts, checks.ts, pubspec.ts, tsup.config.ts.

**Key patterns to maintain:**
- `skipConfirmation` flag propagation — version sync check must warn but not gate when `skipConfirmation: true`
- Anti-circular via duplication — if mismatch detection logic is shared, put it in a new thin `src/utils/version-sync.ts` that imports only from `src/types/config.ts`; never create cross-imports between `deploy-ios.ts` and `deploy-android.ts`
- Env-var overlay at load time — `loadProjectConfig` in `config.ts` already merges env vars at read time; access config data through `projectConfig` passed to deploy flows, never via raw `fs.readJson` bypassing the overlay

**Anti-patterns explicitly identified:**
- Do not add iOS guard to `startup.ts` — startup runs for every command including Android-only flows; an iOS guard there incorrectly blocks Android on Linux CI
- Do not create `src/ui/welcome.ts` — it would be called from one place in `startup.ts`; enhance `header.ts` directly
- Do not read config directly in deploy flows — use the `projectConfig` object already passed to each flow

### Critical Pitfalls

1. **`skipConfirmation` flag not respected in version sync check** — The most likely regression point. When the orchestrator calls a per-platform flow with `skipConfirmation: true`, the version sync check must warn but not re-prompt. Pattern: `if (mismatch && !skipConfirmation) { const proceed = await confirm(...); } else if (mismatch) { console.log(theme.warning(...)); }`. Violating this breaks the combined iOS+Android deploy flow silently.

2. **`fd` naming conflict with `fd-find`** — The `fd` bin entry conflicts with the popular `fd-find` Rust file-finder tool installed on most developer machines. This is a known, acceptable tradeoff with no code mitigation possible. Document in README and first-run output. No architectural impact.

3. **Version sync edge cases on first deploy** — If only iOS has ever been deployed, `lastDeployedAndroidVersion` is undefined. The sync check must not fire. Only trigger when both fields are set and differ. Guard: `if (lastAndroid && lastIos && lastAndroid !== lastIos)`. A first deploy of either platform sets its field without comparison.

4. **Arabic text width in padded terminal tables** — Arabic characters have variable terminal column widths. Using `String.padEnd()` with Arabic locale strings will misalign columns. Apply column padding only to English-locale strings in table output, or compute padding after stripping ANSI codes. This affects the version sync summary display specifically.

5. **Config backward compatibility** — Existing `~/.flutter-deploy/{project}.json` files do not have `lastDeployedIosVersion` or `lastDeployedAndroidVersion`. The config loading code already handles missing optional fields gracefully (TypeScript optional fields + `fs-extra` `readJson` returns `undefined` for absent keys). No migration script needed — treat `undefined` fields as "no prior deploy," not as an error.

---

## Implications for Roadmap

The implementation dependency graph is clear and deterministic. `src/types/config.ts` must be updated first because both deploy flow files reference the new types. Everything else is independent.

### Phase 1: Config Foundation — Type Schema and bin Entry

**Rationale:** `src/types/config.ts` is the dependency anchor for the entire v1.1 milestone. Both `deploy-ios.ts` and `deploy-android.ts` in Phase 2 reference `lastDeployedIosVersion` and `lastDeployedAndroidVersion` — these types must exist before those files are modified or TypeScript will fail to compile. The `fd` bin entry in `package.json` has zero dependencies and can be done simultaneously.

**Delivers:** Short alias published and working; type schema updated; all downstream files can reference the new fields without TypeScript errors.

**Addresses:** `fd` short alias (P1), type foundation for version sync (P1 prerequisite)

**Avoids:** TypeScript compile errors in Phase 2 caused by modifying deploy flows before adding the types they reference

**Research flag:** None — standard patterns. npm bin multi-entry is documented; TypeScript optional field addition is trivial.

---

### Phase 2: Core Deploy Flow Fixes — Version Sync and iosUploader

**Rationale:** Version sync is the highest-complexity change and the only one that requires Phase 1 to be complete. Grouping it with `iosUploader` makes sense because both changes live in `deploy-ios.ts` and `deploy-android.ts`, minimizing the number of times these files are touched and ensuring the `skipConfirmation` flag is handled consistently across both changes in a single review pass.

**Delivers:** Cross-platform version coherence on all deploy paths (not just the orchestrator); `iosUploader` preference honored from config and saved back when changed.

**Addresses:** Version sync correctness bug (P1), `iosUploader` from config (P1)

**Avoids:** `skipConfirmation` regression (pitfall 1); first-deploy `undefined` edge case (pitfall 3)

**Implementation notes:**
- Version sync check inserts between confirmation block and build subprocess in each deploy flow
- Write-back of `lastDeployedIosVersion` / `lastDeployedAndroidVersion` goes in the upload success block
- `iosUploader` becomes the `default` value of the upload method `select` prompt; save back if changed
- For simple string comparison, inline the mismatch check in each file — a shared `version-sync.ts` module is only warranted if the logic becomes non-trivial

**Research flag:** None — ARCHITECTURE.md provides exact insertion points, line references, and code patterns for both changes. The `checkVersionCodeAcrossTracks` existing pattern is the established model.

---

### Phase 3: Guards, Edit TUI, and UI Polish (Parallel Batch)

**Rationale:** All remaining items are fully independent of each other and of Phases 1 and 2. They touch separate files and have no shared state. Grouping them in one phase keeps the deploy flow changes (Phase 2) cleanly isolated and separately reviewable. Within this phase, any sub-ordering is acceptable.

**Delivers:**
- macOS guard prevents confusing deep errors when running `fd ios` on Linux
- `projects edit` exposes all relevant credential and device fields via TUI (no more manual JSON editing)
- Google Play env var accepts both `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` and `GOOGLE_PLAY_KEY_PATH` in `resolvePlayKey()`
- Enhanced welcome header (P2 polish)
- Deploy result card upgrade from plain lines to structured boxen card (P2 polish)

**Addresses:** macOS guard (P1), prompts edit expansion (P1), Google Play env var unification (P1), header polish (P2), result card (P2)

**Avoids:** iOS guard in `startup.ts` anti-pattern — guard must be at command entry point, not startup (pitfall: would block Android on Linux); Arabic text padding issue — apply `padEnd()` to English strings only (pitfall 4)

**Open decision in this phase:** Whether `projects edit` should expose 2 fields (`iosSimulatorUdid`, `androidEmulatorSerial`) or 7 fields (all missing credential fields). Research recommends 7 — adding only 2 now means touching `prompts.ts` again in v1.2. The pattern is established and the cost is low.

**Research flag:** None — `isIosAvailable()` is already exported from `checks.ts` with no changes needed there. Prompt extension follows the existing `appStoreUrl` case pattern. UI improvements use only already-imported chalk and boxen.

---

### Phase Ordering Rationale

- Phase 1 before Phase 2: TypeScript type changes must precede deploy flow modifications that reference those types.
- Phase 2 before Phase 3 (soft): No hard technical dependency, but Phase 2 is the highest-risk change and benefits from being reviewed in isolation. Phase 3 items are all low-risk and do not interact with Phase 2 changes.
- All items within Phase 3 are independent — any sub-ordering is acceptable and they can be executed in parallel by a single developer.
- The `fd` bin entry (Phase 1) and all Phase 3 items are technically implementable before Phase 2; the phase structure is for review hygiene, not technical necessity.

### Research Flags

No phases require `/gsd:research-phase`. All implementation paths are fully specified in ARCHITECTURE.md with exact file locations, insertion points, and representative code patterns. The codebase was inspected directly during research.

Standard patterns (all phases can skip research):
- **Phase 1:** npm bin multi-entry is documented in official npm docs; TypeScript optional field addition is standard.
- **Phase 2:** Version sync follows the `checkVersionCodeAcrossTracks` existing pattern in the codebase. `saveProjectConfig()` call sites are verified present in both deploy files.
- **Phase 3:** `isIosAvailable()` guard pattern is documented with exact code in ARCHITECTURE.md. Prompt extension follows the established `appStoreUrl` case. UI improvements use only chalk and boxen, both already imported.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All package versions verified via npm registry; `tsup.config.ts` and `package.json` inspected directly; CJS incompatibility of all three table libraries confirmed via `npm pack` + package inspection |
| Features | HIGH | All 7 features verified against actual source files; gaps confirmed by direct inspection of `deploy-ios.ts` (iosUploader not read), `checks.ts` (isIosAvailable not called from commands), `prompts.ts` (fields absent from select union) |
| Architecture | HIGH | All integration points, file paths, and insertion points derived from direct source inspection on 2026-02-25; every claim is traceable to a specific file and approximate line range |
| Pitfalls | MEDIUM-HIGH | `skipConfirmation` pattern verified from existing code; `fd-find` conflict is well-known; first-deploy edge case is a standard optional-field pattern; Arabic text width is a known terminal rendering limitation with no fix in scope, just awareness |

**Overall confidence:** HIGH

### Gaps to Address

- **Google Play env var rename decision:** ARCHITECTURE.md establishes that both `GOOGLE_PLAY_KEY_PATH` (handled in `config.ts` overlay) and `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` (handled in `resolvePlayKey()` directly) currently work. The v1.1 scope is to unify `resolvePlayKey()` to accept both. Whether to rename one env var to a new canonical name is a product decision not resolved in research. Flag as a decision point during planning: rename or just document both?

- **`projects edit` field count:** FEATURES.md specifies adding 2 fields (`iosSimulatorUdid`, `androidEmulatorSerial`). ARCHITECTURE.md identifies 7 fields currently missing from the TUI. The research is internally inconsistent. Recommendation: align on 7 fields during planning and implement all of them — adding half now means touching `prompts.ts` again in v1.2 for no architectural reason.

- **Arabic text in padded table columns:** No code fix is specified in current research. If the enhanced header or version sync summary uses padded columns, manual testing with Arabic locale is required. Mitigation options (locale-conditional padding, `get-east-asian-width` package) are deferred until testing confirms the issue appears in practice.

---

## Sources

### Primary (HIGH confidence)
- Direct codebase inspection — `src/types/config.ts`, `src/utils/deploy-ios.ts`, `src/utils/deploy-android.ts`, `src/utils/play-key.ts`, `src/utils/checks.ts`, `src/ui/prompts.ts`, `src/ui/header.ts`, `src/ui/menu.ts`, `src/commands/ios.ts`, `src/commands/projects.ts`, `package.json`, `tsup.config.ts` — 2026-02-25
- npm registry (live) — all version numbers verified; cli-table3@0.6.5 CJS-only confirmed via `npm pack` + package inspection
- npm official docs — bin field multi-entry pattern
- Expo EAS docs — app version source resolved at build time (official)
- Context7 `/tj/commander.js`, `/sindresorhus/execa`, `/sboudrias/inquirer.js`, `/chalk/chalk`, `/sindresorhus/ora`, `/jprichardson/node-fs-extra`, `/websites/tsup_egoist_dev`

### Secondary (MEDIUM confidence)
- App Store Connect REST API JWT pattern — Felix Paradis guide + node-app-store-connect-api GitHub (rationale for why API approach was rejected)
- Fastlane Flutter versioning pattern — dev.to article (matches Expo pattern; confirms build-time version lock)
- EAS CLI GitHub — CLI UX patterns for alias and header conventions
- UX patterns for CLI tools — Lucas F. Costa community article

### Tertiary (LOW confidence)
- Chalk supply chain incident (September 2025) — corroborated by Semgrep, Wiz, Sonatype; LOW only because secondary reporting, not Apple/npm first-party disclosure
- Arabic terminal width behavior — general terminal rendering knowledge; not validated against typesafe-i18n output in this specific codebase

---

*Research completed: 2026-02-25*
*Ready for roadmap: yes*
