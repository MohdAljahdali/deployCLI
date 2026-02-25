# Roadmap: Flutter Deploy CLI

## Milestones

- ✅ **v1.0 Flutter Deploy CLI MVP** — Phases 1-7 (shipped 2026-02-25)
- 🚧 **v1.1 Polish & Fixes** — Phases 8-10 (in progress)

## Phases

<details>
<summary>✅ v1.0 Flutter Deploy CLI MVP (Phases 1-7) — SHIPPED 2026-02-25</summary>

- [x] Phase 1: Foundation (3/3 plans) — completed 2026-02-23
- [x] Phase 2: Version Management (2/2 plans) — completed 2026-02-24
- [x] Phase 3: iOS Build and Upload (3/3 plans) — completed 2026-02-24
- [x] Phase 4: Android Build and Upload (3/3 plans) — completed 2026-02-24
- [x] Phase 5: TUI and Deployment Flows (3/3 plans) — completed 2026-02-24
- [x] Phase 6: Changelog (2/2 plans) — completed 2026-02-24
- [x] Phase 7: Screenshots (4/4 plans) — completed 2026-02-25

Full details: `.planning/milestones/v1.0-ROADMAP.md`

</details>

### 🚧 v1.1 Polish & Fixes (In Progress)

**Milestone Goal:** Fix four tech debt items and add three UX improvements (short alias, version sync, professional UI) for a polished production experience.

- [x] **Phase 8: Config Foundation** - Add config type fields for version sync and register the `deploy` bin alias (completed 2026-02-25)
- [x] **Phase 9: Version Sync & Deploy Fixes** - Cross-platform version coherence on standalone commands and `iosUploader` read from config (completed 2026-02-25)
- [x] **Phase 10: Guards, Edit & UI Polish** - macOS guard, projects edit fields, Google Play env var unification, and professional terminal UI (completed 2026-02-25)

## Phase Details

### Phase 8: Config Foundation
**Goal**: Users can type `deploy` as a short alias, and the config type schema is ready for version tracking across platforms
**Depends on**: Phase 7 (v1.0 complete)
**Requirements**: ALIAS-01, SYNC-03
**Success Criteria** (what must be TRUE):
  1. User can run `deploy` from any terminal directory and the CLI starts (in addition to `flutter-deploy`)
  2. The `ProjectConfig` type includes `lastDeployedIosVersion` and `lastDeployedAndroidVersion` optional string fields that TypeScript accepts without errors
  3. Both bin entries resolve to the same compiled output with no duplicate code
**Plans**: 1 plan

Plans:
- [ ] 08-01-PLAN.md — bin alias + SyncState type + sync writes + legacy notice

### Phase 9: Version Sync & Deploy Fixes
**Goal**: iOS and Android standalone deploy commands share the same version+build number, and the saved `iosUploader` preference is honored without re-prompting
**Depends on**: Phase 8
**Requirements**: SYNC-01, SYNC-02, FIX-02
**Success Criteria** (what must be TRUE):
  1. Running `deploy ios` after a previous Android deploy automatically picks up the higher of the two platform versions (no manual reconciliation needed)
  2. Running `deploy android` after a previous iOS deploy automatically picks up the higher of the two platform versions
  3. After a successful deploy, the deployed version+build is saved to config so the next deploy of either platform reads it
  4. When a user has previously selected altool or fastlane as the iOS upload method and saved it, the next `deploy ios` run skips the upload method prompt and uses the saved preference directly
**Plans**: 3 plans

Plans:
- [ ] 09-01-PLAN.md — sync-check.ts utility + i18n keys (compareFlutterVersions, checkSyncState, sync namespace)
- [ ] 09-02-PLAN.md — iOS deploy flow: sync check injection + iosUploader default + sync write
- [ ] 09-03-PLAN.md — Android deploy flow: sync check injection + sync write

### Phase 10: Guards, Edit & UI Polish
**Goal**: Non-macOS users get a clear error instead of a confusing failure, all relevant fields are editable via the TUI, Google Play env var works under both names, and the terminal output looks professional
**Depends on**: Phase 8
**Requirements**: FIX-01, FIX-03, FIX-04, UI-01, UI-02, UI-03
**Success Criteria** (what must be TRUE):
  1. Running `deploy ios`, `deploy beta`, or `deploy release` on a Linux machine displays a clear error message and exits immediately (no deep xcrun failure)
  2. Running `projects edit` shows `iosSimulatorUdid` and `androidEmulatorSerial` as selectable fields the user can update without manually editing the JSON file
  3. Google Play deployment succeeds whether the user has set `GOOGLE_PLAY_KEY_PATH` or `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` in their environment
  4. On startup, the user sees a professional boxed header displaying the tool name, current project name, and current app version
  5. After a deploy completes, the result is shown in a structured card/table format (not plain text lines), and the layout adjusts correctly when output is piped or the terminal is narrow
**Plans**: 3 plans

Plans:
- [ ] 10-01-PLAN.md — startup header rewrite (double-line dim box) + edit fields (iosSimulatorUdid, androidEmulatorSerial) + Google Play dual env var
- [ ] 10-02-PLAN.md — deploy result card (renderDeployResultCard) + replace plain-text success output in iOS and Android flows
- [ ] 10-03-PLAN.md — macOS platform guard (assertMacOS utility + injection into ios/beta/release/menu)

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Foundation | v1.0 | 3/3 | Complete | 2026-02-23 |
| 2. Version Management | v1.0 | 2/2 | Complete | 2026-02-24 |
| 3. iOS Build and Upload | v1.0 | 3/3 | Complete | 2026-02-24 |
| 4. Android Build and Upload | v1.0 | 3/3 | Complete | 2026-02-24 |
| 5. TUI and Deployment Flows | v1.0 | 3/3 | Complete | 2026-02-24 |
| 6. Changelog | v1.0 | 2/2 | Complete | 2026-02-24 |
| 7. Screenshots | v1.0 | 4/4 | Complete | 2026-02-25 |
| 8. Config Foundation | v1.1 | 1/1 | Complete | 2026-02-25 |
| 9. Version Sync & Deploy Fixes | v1.1 | 3/3 | Complete | 2026-02-25 |
| 10. Guards, Edit & UI Polish | 3/3 | Complete    | 2026-02-25 | - |
