# Phase 3: iOS Build and Upload - Context

**Gathered:** 2026-02-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Build a Flutter iOS IPA and upload it to TestFlight with one command. Includes progress feedback, error handling, upload method selection (xcrun altool or Fastlane pilot), .p8 API key management, and dry-run mode. The build step uses `flutter build ipa --release`. Combined deployment flows and the main TUI menu belong to Phase 5.

</domain>

<decisions>
## Implementation Decisions

### Build progress and output
- Spinner with phase text that updates per stage (compiling -> signing -> packaging) during `flutter build ipa`
- Each completed stage shows elapsed time (e.g., "compiling ✓ 3:24")
- After successful build: brief summary showing IPA path + file size + total build time
- Flutter warnings (deprecated APIs, etc.) displayed in a separate section after successful build
- Confirmation screen before build starts: shows version + platform + target, user presses Enter to proceed
- After build success, confirmation prompt before upload starts ("proceed to upload?") — since it sends to App Store
- Terminal bell sound (\a) on build/upload completion to alert the user if they switched tabs
- Upload progress: spinner with phases (validating -> uploading -> confirming) plus percentage if the upload tool provides it

### Upload completion summary
- Full summary after successful upload: version, platform, build time, upload time, IPA size, TestFlight link/status

### Error handling and recovery
- Build failure: show full Flutter output (not truncated) for complete diagnosis
- Upload failure: show the error and ask user "retry or cancel?" — no automatic retry
- xcrun altool silent failures (exit code 0 but failed): treat as a full error, same error screen as explicit failures
- Error messages include actionable suggestions based on error type (e.g., signing failure -> "check provisioning profile", network -> "check connection")
- On any failure: save complete build/upload output to a log file for later reference

### Upload method selection
- User chooses upload method each time they upload (xcrun altool or Fastlane pilot)
- Both options always shown regardless of whether Fastlane is installed
- If user picks Fastlane pilot and it's not installed: clear error with installation instructions, stop (no fallback)

### API key and authentication
- .p8 key resolution: check environment variable first (base64 encoded), then check file path in project config
- If key from env var (base64): decode and save to .flutter-deploy/ folder inside the project
- Temporary .p8 file cleanup: Claude's discretion
- If key not found anywhere: show error with instructions on how to create one from App Store Connect, then prompt user to enter the file path directly
- Validate that the key is usable before starting the build — don't waste build time on invalid credentials
- Support App-Specific Password as an alternative authentication method (in addition to .p8 API Key)

### Claude's Discretion
- Exact spinner library and animation style
- Log file naming convention and location
- .p8 temporary file cleanup strategy (delete after upload or keep)
- Percentage tracking implementation details (depends on what xcrun altool / Fastlane pilot expose)
- App-Specific Password storage and resolution pattern (follow same env var + config precedence as .p8)

</decisions>

<specifics>
## Specific Ideas

- Build stages should feel like watching a pipeline: each step completes with a checkmark and timing
- The confirmation before upload is important — building is local and reversible, uploading is not
- Log file on failure is for debugging later, not for showing to the user immediately (the full output is already shown)

</specifics>

<deferred>
## Deferred Ideas

- None — discussion stayed within phase scope

</deferred>

---

*Phase: 03-ios-build-and-upload*
*Context gathered: 2026-02-24*
