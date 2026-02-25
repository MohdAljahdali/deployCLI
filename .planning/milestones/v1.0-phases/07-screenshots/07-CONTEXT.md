# Phase 7: Screenshots - Context

**Gathered:** 2026-02-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Capture screenshots from iOS Simulator and Android emulator for all screens configured per-project, with interactive per-screen control, language-routed output paths, and a TUI for managing the screen list. Screenshot upload to App Store / Play Console is a separate concern and out of scope.

</domain>

<decisions>
## Implementation Decisions

### Screen Configuration Schema

Each screen entry in config supports:
- `name` (string, **required**) — display name and default filename basis
- `delay` (number, optional) — milliseconds to wait after capture command before saving
- `orientation` (string, optional) — `"portrait"` or `"landscape"`
- `description` (string, optional) — shown in CLI session UI for context
- `filename` (string, optional) — overrides default filename pattern if set
- `enabled` (boolean, optional, default `true`) — disabled screens are skipped without being removed
- `platform` (string[], optional, default `["ios", "android"]`) — which platforms this screen applies to; e.g., `["ios"]` for iOS-only screens

### Screen List Management (TUI)

- Screen list is managed via a dedicated TUI menu (not by editing JSON directly)
- Adding a screen via TUI requires **only the name** (all other fields are optional, filled with defaults)
- Screens can be **reordered via drag-and-drop** in the TUI list
- Screens can be **enabled/disabled** (toggled) without deleting them
- Empty screen list → **clear error + instructions** ("No screens configured. Add screens via the manage screens menu."), then exit

### Device Configuration

- iOS Simulator **UDID** and Android emulator **serial** are **mandatory** in per-project config
- Missing config → clear error + instructions before starting session
- No simulator running → offer to boot one; show list of available simulators with the config-stored UDID highlighted as preferred
- Simulator running but wrong UDID → **clear error + instructions** ("Running simulator does not match configured UDID. Boot the correct simulator and retry."), then exit
- Boot wait behavior: Claude's discretion (polling simctl/adb until device becomes available)

### Interactive Session Flow

- At session start: ask user which platform(s) to capture (iOS / Android / Both) — no default, always prompt
- Per screen, capture is **sequential: iOS first, then Android** when both platforms selected
- Per-screen keyboard controls:
  - `Enter` = capture
  - `s` = skip
  - `r` = retry (recapture same screen)
  - `q` = quit (with confirmation: "X screenshots saved so far. Quit? [y/n]")
- After successful capture: show **thumbnail preview** in terminal (sixel/chafa if supported, else skip silently) + auto-advance to next screen
- On capture failure: show error message + options `[r] retry  [s] skip  [q] quit`
- Session end summary: **table showing each screen with status icon** (✓ captured / ✗ failed / — skipped) + thumbnail previews of captured screenshots

### Output File Organization

- Directory structure: `screenshots/ios/{lang}/` and `screenshots/android/{lang}/`
- Default filename: `{index:02d}_{screen_name}.png` (e.g., `01_Home.png`)
- Custom `filename` in screen config overrides the default filename
- Existing file at same path: **auto-overwrite** without prompt
- Language code: any user-defined code (not limited to `ar`/`en`); determined by user's selection at session start

### Platform & Language Selection

- At session start, prompt: "Which platform(s)?" → iOS / Android / Both
- Then prompt: "Which language?" → free text input for locale code (e.g., `ar`, `en`, `fr`)
- Platform-scoped screens (`platform: ["ios"]`) are only captured when iOS is selected

### Claude's Discretion

- Exact spinner/progress display during capture
- Boot polling interval and timeout duration for simulator/emulator startup
- Thumbnail rendering fallback behavior when sixel/chafa unsupported
- TUI drag-and-drop implementation details (inquirer plugin or similar)

</decisions>

<specifics>
## Specific Ideas

- Terminal thumbnail preview after each capture (sixel or chafa) — shows immediately, auto-advances
- The TUI screen manager should feel like editing a to-do list: add, reorder, toggle, delete
- End-of-session summary table should be compact but complete — every screen accounted for

</specifics>

<deferred>
## Deferred Ideas

- None — discussion stayed within phase scope

</deferred>

---

*Phase: 07-screenshots*
*Context gathered: 2026-02-25*
