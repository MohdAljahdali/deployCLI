# Phase 10: Guards, Edit & UI Polish - Context

**Gathered:** 2026-02-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Add a macOS platform guard for iOS commands, expose `iosSimulatorUdid` and `androidEmulatorSerial` as editable fields in `projects edit`, make Google Play env var work under both names, add a professional boxed startup header, and replace plain-text deploy output with a structured result card.

New capabilities (analytics, notifications, remote config) are out of scope.

</domain>

<decisions>
## Implementation Decisions

### Startup Header
- **Content:** Three items — tool name (`flutter-deploy`) + current project name + current app version, displayed on two lines inside the box
- **Style:** Double-line box (`╔═╗` Unicode) — matches professional CLI aesthetic
- **Color:** Dim/gray (`theme.dim`) — non-intrusive, secondary to main content
- **No project selected:** Show header with "No project selected" placeholder instead of hiding it
- **Example:**
  ```
  ╔══════════════════════════╗
  ║  flutter-deploy          ║
  ║  MyApp · v2.1.0+15       ║
  ╚══════════════════════════╝
  ```
  When no project: `No project selected` in place of project/version line

### Deploy Result Card
- **Content:** Platform + version + duration — single compact card
  ```
  ╔══════════════════════════╗
  ║  ✔ iOS Deploy — Success  ║
  ║  v2.1.0+15 · 3m 42s      ║
  ╚══════════════════════════╝
  ```
- **Style:** Same double-line box as startup header
- **Placement:** Replaces current plain-text lines at the end of the deploy flow (not added after them)
- **Failure:** Card shown for both success and failure — green/success indicator vs red/error indicator
- **Concurrent deploy (iOS + Android):** Two separate cards shown in sequence, one per platform
- **Narrow terminal / pipe (TTY detection):** Falls back to plain text line:
  `iOS Deploy: SUCCESS v2.1.0+15 (3m 42s)` — no box characters

### macOS Platform Guard
- **Trigger:** At command execution time — when user runs `deploy ios`, `deploy beta`, or `deploy release` on a non-macOS system
- **Scope:** Only iOS-related commands are guarded; `deploy android`, `deploy version`, `deploy projects`, etc. work normally on Linux/Windows
- **Message style:** Error box with detailed reason — show detected OS name
  ```
  ╔══════════════════════════════════════════════════════════════╗
  ║  ERROR                                                       ║
  ╚══════════════════════════════════════════════════════════════╝

  iOS deployment requires macOS with Xcode.
  Detected: Linux. xcrun and altool are not available on Linux.
  ```
- **Exit:** Exits immediately after showing the error (no deep xcrun failure)

### Projects Edit Fields
- **New fields to add:** `iosSimulatorUdid` and `androidEmulatorSerial` — currently missing from the edit menu
- **Edit UX:** When user selects a field to edit, show current value pre-filled as default (user can accept or overwrite)
- **Edit flow:** All fields displayed at once — user picks which to edit, modifies it, then can edit more or exit
- **Empty input:** If user submits empty string, keep the old value unchanged (do not delete the field)

### Google Play Env Var (FIX-03)
- **Claude's Discretion:** Accept both `GOOGLE_PLAY_KEY_PATH` and `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` — check both, use whichever is set. No user-facing behavior change needed.

</decisions>

<specifics>
## Specific Ideas

- Header should visually separate itself from the deploy output that follows — the dim color achieves this without adding blank lines
- The deploy result card should feel like a summary receipt: clear, compact, complete
- The macOS error box should match the existing error box pattern already used in the app
- TTY detection for card vs plain text: use `process.stdout.isTTY` — standard Node.js approach

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 10-guards-edit-ui-polish*
*Context gathered: 2026-02-25*
