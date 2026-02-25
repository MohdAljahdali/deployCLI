# Requirements: Flutter Deploy CLI

**Defined:** 2026-02-25
**Milestone:** v1.1 Polish & Fixes
**Core Value:** One command deploys a Flutter app to both stores with correct versioning, smart warnings, and a clear record of what changed

## v1.1 Requirements

### Command Alias (ALIAS)

- [x] **ALIAS-01**: User can run the tool with `deploy` command (in addition to existing `flutter-deploy`)

### Version Sync (SYNC)

- [x] **SYNC-01**: When deploying to iOS, the tool reads the last deployed Android version from config and automatically uses the higher version (no divergence between platforms)
- [x] **SYNC-02**: When deploying to Android, the tool reads the last deployed iOS version from config and automatically uses the higher version
- [x] **SYNC-03**: After each successful deployment, the tool saves the deployed version+build to a per-platform config field (`lastDeployedIosVersion`, `lastDeployedAndroidVersion`)

### Professional UI (UI)

- [x] **UI-01**: On startup, user sees a professional boxed header displaying tool name, current project, and current version
- [x] **UI-02**: Deployment results are displayed in a structured table/card format (not plain text list)
- [x] **UI-03**: Display layout respects terminal width with 80-char fallback when output is piped

### Tech Debt Fixes (FIX)

- [x] **FIX-01**: `projects edit` command includes `iosSimulatorUdid` and `androidEmulatorSerial` as editable fields
- [x] **FIX-02**: iOS deploy reads `iosUploader` preference from project config and uses it as default (skips interactive prompt when already saved)
- [x] **FIX-03**: iOS commands (`ios`, `beta`, `release`, TUI menu) display a clear error message and exit immediately on non-macOS systems
- [x] **FIX-04**: Google Play deployment accepts both `GOOGLE_PLAY_KEY_PATH` and `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` env vars (supporting both names, documented under a single canonical name)

## Future Requirements (v1.2+)

### UX Improvements

- **UX-01**: Dedicated `fdd` or named alias for users who prefer shorter command
- **UX-02**: `projects edit` exposes `iosUploader` field (altool vs fastlane select)
- **UX-03**: RTL-aware table layout for Arabic mode

### Platform

- **PLAT-01**: Linux support for Android-only deployments (no iOS)

## Out of Scope

| Feature | Reason |
|---------|--------|
| App Store Connect API query | Config-based version tracking is sufficient; ASC API adds auth complexity |
| Automated testing of deployed builds | Deploy only, not validate |
| CI/CD integration | Manual CLI usage only |
| Windows/Linux iOS deployment | iOS requires macOS |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| ALIAS-01 | Phase 8 | Complete |
| SYNC-01 | Phase 9 | Complete |
| SYNC-02 | Phase 9 | Complete |
| SYNC-03 | Phase 8 | Complete |
| UI-01 | Phase 10 | Complete |
| UI-02 | Phase 10 | Complete |
| UI-03 | Phase 10 | Complete |
| FIX-01 | Phase 10 | Complete |
| FIX-02 | Phase 9 | Complete |
| FIX-03 | Phase 10 | Complete |
| FIX-04 | Phase 10 | Complete |

**Coverage:**
- v1.1 requirements: 11 total
- Mapped to phases: 11 (complete)
- Unmapped: 0

---
*Requirements defined: 2026-02-25*
*Last updated: 2026-02-25 — traceability mapped after roadmap creation (Phases 8-10)*
