# Phase 9: Version Sync & Deploy Fixes - Context

**Gathered:** 2026-02-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Cross-platform version coherence for standalone `deploy ios` / `deploy android` commands: when one platform was deployed before, the other picks up the higher version automatically. Plus: saved `iosUploader` preference is shown pre-selected (not skipped entirely). Creating new sync infrastructure, editing projects, or UI polish are separate phases.

</domain>

<decisions>
## Implementation Decisions

### Version sync notification style
- Clear, detailed notification — NOT silent. Shows both platform versions explicitly.
- Example: "آخر نشر Android: 1.2.5+10 — آخر نشر iOS: 1.2.3+8. سيُستخدم 1.2.5+10"
- In normal mode: **requires user confirmation** before proceeding
- In `skipConfirmation` mode: shows the notification but auto-continues without prompting

### Version sync rejection flow
- If user rejects the suggested sync version: show **ready-made options** with both saved versions
- The recommended (higher) version is **visually marked** as "موصى به"
- User can also choose "إدخال يدوي" which follows the existing version flow (bump/keep/set prompts)

### iosUploader preference recall
- Prompt is **NOT skipped** — it still shows the upload method question
- The saved preference is **pre-selected as the default** in the prompt
- User can change it if they want
- After any selection, the new choice is **always saved automatically** for next time
- If saved preference becomes unavailable (e.g., altool removed in newer Xcode): show prompt with **no pre-selection** (ask fresh)

### First-ever deploy edge case
- No sync data exists → deploy proceeds **without any sync check**, no notification
- After successful deploy: sync data is written automatically (Phase 8 already does this)

### Partial sync data edge case
- Only one platform has been deployed before (e.g., iOS deployed, Android never deployed)
- When the other platform (Android) is deployed next: show informational notice "لا يوجد سجل Android سابق — آخر iOS: 1.2.3+8"
- **Requires confirmation** before proceeding (user acknowledges they're deploying fresh)

### Manual pubspec.yaml edit after last deploy
- pubspec version differs from sync data → **follow pubspec, no warning**
- Manual edits are intentional; sync data is treated as historical reference only
- pubspec is the source of truth for current version

### Manual version override (bypass sync)
- Available via **"إدخال إصدار يدوياً"** option in the sync resolution prompt
- Follows the existing version flow (same bump/keep/set prompts as normal deploy)
- When user selects a different version from sync: **clear warning** is shown before proceeding ("ستنشر بإصدار مختلف عن المنصة الأخرى")
- After a manual override deploy: sync data is **NOT updated** — sync retains the last synced version
  - Rationale: manual override is intentionally out-of-band; future synced deploys should still reference the last known sync point

### Claude's Discretion
- Exact wording of notifications and warnings (maintain existing CLI tone)
- Whether to show platform icons/emoji in the sync prompt
- Internal logic for determining "higher" version (semver comparison)
- Error state if config file is corrupted or unreadable

</decisions>

<specifics>
## Specific Ideas

- The sync prompt when versions differ should feel like a clear decision point, not a buried warning — user must acknowledge before deploy proceeds
- The "pre-selected" iosUploader preference should be obvious at a glance (highlighted or marked as current/saved)
- Partial data notice should be informational and non-alarming — user deployed iOS before, this is their first Android, that's fine

</specifics>

<deferred>
## Deferred Ideas

- None — discussion stayed within phase scope

</deferred>

---

*Phase: 09-version-sync-deploy-fixes*
*Context gathered: 2026-02-25*
