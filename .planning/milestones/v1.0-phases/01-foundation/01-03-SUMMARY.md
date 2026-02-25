---
phase: 01-foundation
plan: 03
subsystem: infra
tags: [commander, startup-pipeline, first-run, i18n, projects, config, typescript]

# Dependency graph
requires:
  - 01-01 (getL()/initLocale() i18n singleton, ProjectConfig/GlobalConfig/CheckResult interfaces, theme module)
  - 01-02 (config CRUD, pubspec reader, prerequisite checks, header/table/prompts UI)
provides:
  - Commander CLI program with preAction startup hook
  - Startup pipeline: color → locale → first-run → header → prereq checks → project selection
  - First-run wizard: language selection → first project setup → checks → header
  - selectOrResolveProject: bypass for 'add' subcommand, path validation with re-prompt
  - StartupContext interface and getStartupContext() for command access
  - projects command: add/list/remove/edit subcommands
  - config command: --lang flag for language switching
affects:
  - All subsequent phases (startup pipeline runs before every command, getStartupContext() provides project)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "preAction hook on Commander program — runs startup() before every command with thisCommand.opts() and actionCommand.name()"
    - "CRITICAL bypass: actionCommandName === 'add' short-circuits selectOrResolveProject — prevents exit(1) when zero projects registered"
    - "module-level _startupContext var — persists resolved project across startup and command action invocations"
    - "getStartupContext() export — commands call this to get resolved ProjectConfig without re-loading"

key-files:
  created:
    - src/startup.ts
    - src/commands/projects.ts
    - src/commands/config.ts
  modified:
    - src/index.ts

key-decisions:
  - "isDefault:true menu command used for default action (not deprecated '*' glob syntax per Commander research)"
  - "startup() returns immediately after first-run wizard completes — no project selection needed after wizard"
  - "selectOrResolveProject bypasses exit(1) when actionCommandName === 'add' — only way for new users to add first project"
  - "Header shown before prereq checks so user sees context even if checks fail — better UX than blank terminal"

patterns-established:
  - "Pattern: Commander preAction hook for global startup — opts() flows into startup(), actionCommand.name() identifies sub-subcommands"
  - "Pattern: module-level context for shared state — avoids threading ProjectConfig through every command manually"

requirements-completed: [FOUND-01, FOUND-02, FOUND-03, PROJ-01, PROJ-02, PROJ-05]

# Metrics
duration: 3min
completed: 2026-02-24
---

# Phase 1 Plan 03: Startup Pipeline, CLI Entry Point, and Project Commands Summary

**Commander CLI with preAction startup pipeline (color, locale, first-run wizard, header, prereq checks, project selection), projects CRUD (add/list/remove/edit), config --lang switching, and 'add' bypass guard for zero-project state**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-02-23T20:59:55Z
- **Completed:** 2026-02-24T21:03:00Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- `src/startup.ts`: Full startup pipeline with 6 ordered steps — chalk.level disable, locale init, first-run detection, header render, prerequisite checks with mandatory-failure exit, and project selection. First-run wizard guides through language → first project → checks → header → success message. selectOrResolveProject validates stored paths and handles moved projects with re-prompt.
- `src/index.ts`: Full Commander program replacing placeholder — preAction hook wires startup() to every command, global --project and --no-color options, isDefault menu command, projects and config commands registered.
- `src/commands/projects.ts`: makeProjectsCommand with add (promptAddProject, dedup check, saveProjectConfig), list (version + time-ago display), remove (select → confirm → deleteProjectConfig), edit (select → promptEditProject → saveProjectConfig, covers App Store + Play Console URLs per PROJ-05).
- `src/commands/config.ts`: makeConfigCommand with --lang flag validation (en|ar), saveGlobalConfig, initLocale re-init, languageSwitched message. No flags shows current config.

## Task Commits

Each task was committed atomically:

1. **Task 1: Build startup pipeline and CLI entry point with Commander** - `4b2a394` (feat)
2. **Task 2: Implement projects command (add/list/remove/edit) and config command (--lang)** - `0f10ced` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified

- `src/startup.ts` — StartupContext interface, startup(), runFirstRunWizard(), selectOrResolveProject(), getStartupContext()
- `src/index.ts` — Commander program with preAction hook, commands registered, isDefault menu
- `src/commands/projects.ts` — makeProjectsCommand() with add/list/remove/edit subcommands
- `src/commands/config.ts` — makeConfigCommand() with --lang flag

## Decisions Made

- `isDefault: true` used for the default menu command per Commander research (not the deprecated `'*'` glob syntax which was removed in Commander v10+).
- `startup()` returns immediately after `runFirstRunWizard()` completes — no further project selection step needed since the wizard sets up the first project and context.
- The `actionCommandName === 'add'` bypass in `selectOrResolveProject` is critical for zero-project state. Without it, `listProjectNames()` returns empty, prints "no projects", and `process.exit(1)` fires before the `add` action runs — making the zero-project recovery impossible.
- Header is shown before prerequisite checks (Step 4 before Step 5). This ensures the user sees the CLI identity even if checks fail, giving context to the error messages that follow.

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

None. TypeScript type check passed on first compile with zero errors. Build succeeded immediately.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- Phase 1 is functionally complete: CLI boots, displays header, checks prerequisites, manages projects (CRUD), supports bilingual output, first-run wizard works
- All Phase 1 requirements met: FOUND-01, FOUND-02, FOUND-03, PROJ-01, PROJ-02, PROJ-05
- Phase 2 (Build Automation) can begin — getStartupContext() provides ProjectConfig with path/name/appStoreUrl/playConsoleUrl/iosUploader
- Startup pipeline is extensible — subsequent phases add commands via program.addCommand(), all get startup pipeline for free via preAction hook

---
*Phase: 01-foundation*
*Completed: 2026-02-24*

## Self-Check: PASSED

All required files exist and commits verified:
- `4b2a394` feat(01-03): implement startup pipeline and CLI entry point - FOUND
- `0f10ced` feat(01-03): implement projects and config commands - FOUND
- All 4 source files found on disk
- 01-03-SUMMARY.md found on disk
