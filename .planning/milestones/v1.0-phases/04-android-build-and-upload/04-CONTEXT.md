# Phase 4: Android Build and Upload - Context

**Gathered:** 2026-02-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Build a Flutter Android AAB and upload it to Google Play with one command. Includes progress feedback, error handling, versionCode cross-track validation, upload track selection (internal/alpha/beta/production), upload method selection (fastlane supply or direct Google Play API), Service Account JSON key management, first-time upload guidance, and dry-run mode. The build step uses `flutter build appbundle --release`. Combined deployment flows and the main TUI menu belong to Phase 5.

</domain>

<decisions>
## Implementation Decisions

### Build progress and output
- Same pattern as iOS: multi-stage spinner (compiling → bundling → packaging) with elapsed time per stage and ✓ on completion
- After successful build: brief summary showing AAB path + file size + total build time
- Gradle/Flutter warnings (deprecated APIs, lint) displayed in a separate section after successful build
- Confirmation screen before build starts: shows version + platform + target track, user presses Enter to proceed
- After build success, confirmation prompt before upload starts ("proceed to upload?") — uploading is irreversible
- Terminal bell sound (\a) on build/upload completion
- Upload progress: spinner with phases plus percentage if the upload tool provides it
- Full upload completion summary: version, versionCode, track, build time, upload time, AAB size

### Error handling and recovery
- Same pattern as iOS throughout
- Build failure: show full Flutter/Gradle output (not truncated) for complete diagnosis
- Upload failure: show the error and ask user "retry or cancel?" — no automatic retry
- Error messages include actionable suggestions based on error type (e.g., signing failure → "check keystore", network → "check connection", auth → "check Service Account permissions")
- On any failure: save complete build/upload output to a log file for later reference

### versionCode cross-track validation
- Check BEFORE build — don't waste build time on an invalid versionCode
- Query max versionCode across ALL Google Play tracks (internal, alpha, beta, production)
- If current versionCode ≤ max across tracks: show warning with the conflict details, suggest the correct number (max + 1), user accepts or cancels
- Claude's discretion on showing per-track breakdown vs just the max
- If Google Play API is unreachable for versionCode check: BLOCK and stop — no upload without verification

### Upload track selection
- Support all tracks: internal, alpha, beta, production
- Default track when running `android` directly (no beta/release context): internal
- Context-driven: beta → internal, release → production (Phase 5 provides context)
- Optional `--track` flag overrides context default
- Upload method selection prompt each time (fastlane supply or Google Play API direct)
- If user picks fastlane supply and it's not installed: clear error with installation instructions, stop (no fallback)

### First-time upload guidance
- When Play API returns 404 (app not yet on Google Play): show detailed step-by-step instructions for uploading first AAB manually via Play Console web interface
- Include actionable steps, not just a generic message

### Authentication and Google Play setup
- Service Account JSON key resolution: env var (auto-detect path vs base64) → config path → error with instructions + prompt for path
- Env var auto-detection: if value starts with `/` or `.` it's a path; otherwise treat as base64 content
- Base64 decoded JSON saved to {projectPath}/.flutter-deploy/ with mode 0o600
- Temp JSON file deleted after upload (same as iOS .p8 cleanup)
- Validate credentials before build — don't waste build time on invalid auth
- If key not found anywhere: show error with instructions on how to create a Service Account in Google Play Console, then prompt user to enter the file path
- Save JSON key path to project config after first manual entry
- Env var name: Claude's discretion (choose the most conventional name)

### Claude's Discretion
- Exact env var name for Service Account JSON
- Per-track versionCode breakdown display format (table vs single max line)
- Exact spinner library and animation style
- Log file naming convention and location
- Percentage tracking implementation details (depends on what fastlane supply / Google Play API expose)
- Google Play API direct upload implementation approach (googleapis npm package or raw HTTP)

</decisions>

<specifics>
## Specific Ideas

- The flow should feel identical to the iOS command — same pipeline stages, same confirmation gates, same summary layout
- versionCode validation before build is critical — Google Play rejects duplicate versionCodes and the error message is not always clear
- First-time upload (404) guidance should be genuinely helpful, not just "go to Play Console"

</specifics>

<deferred>
## Deferred Ideas

- None — discussion stayed within phase scope

</deferred>

---

*Phase: 04-android-build-and-upload*
*Context gathered: 2026-02-24*
