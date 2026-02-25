# Stack Research

**Domain:** Node.js CLI tool (Flutter deployment automation)
**Researched:** 2026-02-23 (v1.0) | Updated: 2026-02-25 (v1.1 addendum)
**Confidence:** HIGH — all versions verified via npm registry; rationale backed by Context7 docs and official sources

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Node.js | >=20.5.0 | Runtime | Required by execa 9 and commander 14. Node 20 is current LTS; avoid 18 unless needed for CI compatibility. |
| TypeScript | ~5.8 | Type safety, IDE support | Production standard for any non-trivial CLI. Catches mismatched config schemas, shell arg mistakes, and semver logic errors at compile time. |
| tsup | ^8.5.1 | Build / bundling | Zero-config TypeScript bundler backed by esbuild. Handles shebang auto-injection, produces CJS dist, works cleanly with all ESM-only dependencies via bundling. |
| tsx | ^4.21.0 | Dev-time execution | Run `.ts` files directly during development (`tsx src/cli.ts`) with no build step. Faster inner loop than tsc + node. |

### Command Parsing

| Library | Version | Purpose | Why Recommended |
|---------|---------|---------|-----------------|
| commander | ^14.0.3 | CLI argument parsing, subcommands, help generation | Industry standard for Node.js CLIs. v14 requires Node >=20, ships full TypeScript types, supports nested subcommands, env-var option bindings, and `.command()` chaining needed for `beta`, `release`, `ios`, `android`, `screenshots`, `version`, `bump` commands. TypeScript types are built in — no `@types/commander` needed. |

### Interactive TUI / Prompts

| Library | Version | Purpose | Why Recommended |
|---------|---------|---------|-----------------|
| @inquirer/prompts | ^8.3.0 | Interactive menus, keyboard navigation, confirmations | Modern rewrite of inquirer.js with native TypeScript and ESM. Ships as `@inquirer/prompts` monorepo bundle. Provides `select`, `checkbox`, `confirm`, `input`, `password`. Full keyboard navigation out of the box. Actively maintained (published 2026-02-23). |

### Terminal Output / Styling

| Library | Version | Purpose | Why Recommended |
|---------|---------|---------|-----------------|
| chalk | ^5.6.2 | Terminal color and text styling | De-facto standard. v5.6.2 is the safe patched release after the Sep 8 2025 supply-chain incident (5.6.1 was the malicious version; 5.6.2 was published same day as the fix). ESM-only, but tsup bundles it cleanly into CJS output. |
| ora | ^9.3.0 | Terminal spinner / progress indicator | Elegant spinners with `.succeed()`, `.fail()`, `.warn()`, `.info()` state transitions. Perfect for wrapping `flutter build`, `fastlane`, `adb` calls. ESM-only — same tsup bundling approach as chalk resolves this. |
| boxen | ^8.0.1 | Boxed terminal output (banners, summaries) | Clean bordered boxes for dry-run summaries, version info, and deployment success messages. ESM-only; tsup handles it. |

### Shell Command Execution

| Library | Version | Purpose | Why Recommended |
|---------|---------|---------|-----------------|
| execa | ^9.6.1 | Shell command execution (flutter, xcrun, adb, fastlane) | Purpose-built for programmatic subprocess execution. No shell injection risk (args are arrays, not strings). Template literal syntax (`$`), streaming output, piping, cross-platform Windows normalization, and detailed error objects. Far superior to Node's `child_process`. v9 requires Node >=18.19 / >=20.5. |

### File System

| Library | Version | Purpose | Why Recommended |
|---------|---------|---------|-----------------|
| fs-extra | ^11.3.3 | Config file I/O, directory ops, JSON read/write | Drop-in `fs` replacement with `readJson()`, `outputJson()`, `copy()`, `ensureDir()`. Eliminates boilerplate for per-project config management. Stable, CommonJS-compatible — no ESM friction. |

### Version Management

| Library | Version | Purpose | Why Recommended |
|---------|---------|---------|-----------------|
| semver | ^7.7.4 | Parse, compare, and bump semantic versions | The npm-canonical semver parser. Used by npm itself. Clean API: `semver.inc(version, 'patch')`, `semver.valid()`, `semver.gt()`. Essential for the `version` and `bump` commands. |

### Internationalization (i18n)

| Library | Version | Purpose | Why Recommended |
|---------|---------|---------|-----------------|
| typesafe-i18n | ^5.27.1 | Bilingual Arabic + English interface | Fully type-safe i18n library with generator that outputs TypeScript definitions from base locale. ~1kb runtime footprint. Supports RTL locales including Arabic. The code-gen approach catches missing translation keys at compile time — valuable for a bilingual CLI where runtime missing-key errors would break UX. |

### Development Tools

| Tool | Version | Purpose | Notes |
|------|---------|---------|-------|
| TypeScript | ~5.8 | Compiler and type checker | Use `tsc --noEmit` in CI for type checking; tsup handles actual build |
| tsx | ^4.21.0 | Dev runner | `tsx watch src/cli.ts` for hot-reload during development |
| vitest | ^4.0.18 | Unit testing | Native TypeScript/ESM support, fast, no separate @types needed |
| prettier | ^3.8.1 | Code formatting | Standard formatter; integrate with ESLint |
| eslint | ^10.0.1 | Linting | Use `@typescript-eslint/eslint-plugin` for TS-specific rules |
| @types/node | ^25.x | Node.js type definitions | Always pin to match your Node.js target version range |
| @types/fs-extra | — | fs-extra types | fs-extra 11 ships its own bundled types; no separate install needed |
| @types/semver | — | semver types | semver 7 ships its own types; no separate install needed |

---

## Installation

```bash
# Core runtime dependencies
npm install commander @inquirer/prompts chalk ora boxen execa fs-extra semver typesafe-i18n

# Dev dependencies
npm install -D typescript tsx tsup vitest prettier eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser @types/node
```

---

## Alternatives Considered

| Category | Recommended | Alternative | When to Use Alternative |
|----------|-------------|-------------|-------------------------|
| CLI parsing | commander | yargs | If you need auto-generated .completion scripts or prefer positional-first API. commander's TypeScript story is cleaner in 2025. |
| CLI parsing | commander | @clack/prompts (as sole UI) | Clack combines prompts + styling into a single opinionated package. Good for wizard-style CLIs only — lacks the subcommand parsing commander provides. |
| Interactive prompts | @inquirer/prompts | enquirer | enquirer is well-built but less actively maintained. @inquirer/prompts is the clear successor to the original inquirer. |
| Interactive prompts | @inquirer/prompts | @clack/prompts | Clack has a more modern aesthetic (spinners, grouped prompts, styled blocks). Worth adding alongside inquirer if you want fancier UX; not a replacement for command routing. |
| Shell execution | execa | child_process (native) | Only if you want zero dependencies. `child_process` lacks streaming helpers, pipe chaining, and cross-platform normalization. Not recommended for this project. |
| Shell execution | execa | zx | Google's zx is good for scripting but adds overhead and a slightly different API. execa is lighter and more composable. |
| Styling | chalk 5 | chalk 4 (CommonJS) | Use chalk 4 only if you're building CJS output without a bundler like tsup. With tsup, chalk 5 works fine. |
| Build | tsup | tsc (plain compiler) | Use tsc-only if you don't need bundling. For a CLI with many dependencies, tsup's single-file output is simpler to distribute. |
| i18n | typesafe-i18n | i18next | i18next is heavier and designed for browser/React. typesafe-i18n is lighter and compile-time safe for a CLI context. |
| i18n | typesafe-i18n | custom JSON + lookup | Valid for 2 locales at small scale. Loses compile-time safety on key names. Fine for a prototype, not for a maintained tool. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| chalk@5.6.1 | Malicious version published during Sep 8 2025 supply chain attack (cryptostealer). Removed from npm but may appear in lockfiles from that window. | chalk@5.6.2 (safe, released same day) |
| `require('child_process').exec` with shell-interpolated strings | Shell injection risk when passing user-supplied project names or paths into commands. | execa (array args, no shell interpolation) |
| Older inquirer (v8 and below) | Pre-rewrite inquirer has poor TypeScript types and uses a callback-heavy API. The new `@inquirer/prompts` package is the modern replacement. | @inquirer/prompts |
| oclif | Overkill framework designed for Heroku-style multi-plugin CLIs. Adds significant boilerplate and a plugin system you don't need. | commander + @inquirer/prompts |
| ink (React for CLI) | React-based TUI renderer. Powerful but excessive for a deployment CLI. Adds React as a runtime dependency, complicates build, and has no benefit over inquirer for menu-driven flows. | @inquirer/prompts |
| shelljs | Synchronous API, does not stream output, older codebase. | execa |
| node-i18n / i18n (npm) | Designed for Express web servers (app.use() middleware). Wrong abstraction for a CLI. | typesafe-i18n |
| Bun as runtime | Bun support for Flutter toolchain (fastlane, xcrun, adb) is untested; execa's cross-platform guarantees are tested against Node. Stick with Node for maximum toolchain compatibility. | Node.js >=20 |

---

## Stack Patterns by Variant

**For the ESM-only dependency problem (chalk 5, ora 9, boxen 8):**
- Use tsup with `format: ['cjs']` (or `['cjs', 'esm']`) — tsup/esbuild bundles ESM imports into the CJS output
- Set `"type": "module"` in package.json only if you want to ship ESM. Otherwise omit it and let tsup output CJS for maximum compatibility
- Do NOT use `ts-node` with ESM-only packages — it handles ESM poorly; use `tsx` instead

**For the dry-run mode pattern:**
- Thread a `dryRun: boolean` option through your command context (Commander's `.opts()`)
- In execa wrappers, gate actual execution: `if (!dryRun) await $\`flutter build...\``
- Log the command that would have run using chalk regardless

**For per-project JSON config:**
- Use fs-extra's `readJson` / `outputJson` with a typed interface
- Store at `~/.flutter-deploy/{projectName}.json` (XDG-style) or project-local `.flutter-deploy.json`
- Validate shape with a simple Zod schema (optional but catches corruption)

**For bilingual (Arabic + English) with typesafe-i18n:**
- Define English as the base locale (typesafe-i18n derives all types from it)
- Arabic is the second locale; RTL rendering in terminal depends on terminal emulator — typesafe-i18n just provides strings, not layout
- Run the generator as a `postinstall` script or as part of dev build

---

## Version Compatibility

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| commander@14 | Node >=20.0.0 | Node 18 → use commander@13 |
| execa@9 | Node >=18.19.0 or >=20.5.0 | Template literal `$` API stable since v8 |
| ora@9 | Node >=20 | ESM-only; tsup resolves this |
| chalk@5.6.2 | Node >=12.17 | ESM-only; use tsup to bundle or chalk@4 for CJS-only output |
| @inquirer/prompts@8 | Node >=18 | Full TypeScript; replaces legacy inquirer |
| boxen@8 | Node >=18 | ESM-only; tsup resolves this |
| tsup@8 | Node >=18 | Requires esbuild internally |
| typesafe-i18n@5 | Node >=16 | Generator is a dev-time script |
| fs-extra@11 | Node >=14.14 | CommonJS; no ESM friction |
| semver@7 | Node >=10 | CommonJS; no ESM friction |

---

## Security Note: chalk Supply Chain Incident (September 2025)

On September 8, 2025, chalk@5.6.1 was published as a malicious version containing cryptostealer malware. It was live for ~2 hours. The safe patched version chalk@5.6.2 was published the same day.

**Action:** Pin `chalk` to `^5.6.2` or higher in package.json. Audit any lockfiles (`package-lock.json` or `yarn.lock`) created between 2025-09-08T13:00Z and 2025-09-08T15:30Z for the compromised version.

The same incident affected: debug, color-name, color-string, color-convert, strip-ansi, and several others. All have since been patched. Verify your lockfile does not contain any of those packages at versions published during that window.

---

## Sources

- Context7 `/tj/commander.js` — commander API, subcommands, TypeScript usage
- Context7 `/sboudrias/inquirer.js` — @inquirer/prompts TypeScript examples, checkbox, select
- Context7 `/sindresorhus/execa` — execa v9 TypeScript API, streaming, `$` template syntax
- Context7 `/chalk/chalk` — chalk v5 ESM status, color levels, custom instances
- Context7 `/sindresorhus/ora` — ora instance methods, spinner lifecycle
- Context7 `/jprichardson/node-fs-extra` — readJson, outputJson, copy API
- Context7 `/websites/tsup_egoist_dev` — tsup CLI build, shebang handling, entry points
- Context7 `/bombshell-dev/clack` — @clack/prompts as alternative considered
- npm registry (live) — all version numbers verified 2026-02-23
  - commander@14.0.3, execa@9.6.1, ora@9.3.0, chalk@5.6.2, boxen@8.0.1, fs-extra@11.3.3, semver@7.7.4, @inquirer/prompts@8.3.0, tsup@8.5.1, tsx@4.21.0, typesafe-i18n@5.27.1, vitest@4.0.18, prettier@3.8.1, eslint@10.0.1, @types/node@25.3.0
- WebSearch: chalk supply chain incident Sep 2025 — Semgrep, Wiz, Sonatype, Vercel blog posts (MEDIUM confidence, corroborated across multiple security vendors)
- WebSearch: ESM-only chalk/ora with tsup workaround — chalk/chalk issue #613, xjavascript.com blog (MEDIUM confidence)
- WebSearch: typesafe-i18n for Node.js CLI bilingual use — typesafe-i18n GitHub, npm page (MEDIUM confidence)

---

*Stack research for: flutter-deploy CLI (Node.js TypeScript)*
*Researched: 2026-02-23*

---
---

# v1.1 Stack Addendum

**Scope:** Stack additions and clarifications for v1.1 features only.
**Researched:** 2026-02-25
**Confidence:** HIGH

Existing stack (commander, inquirer, chalk, ora, boxen, googleapis, xcrun altool, typesafe-i18n, fs-extra, semver) is validated and unchanged. This section answers only what is new or different for v1.1.

---

## Feature 1: `fd` Command Alias (Second npm bin Entry)

### How Multiple bin Entries Work

The `bin` field in `package.json` accepts an object. Each key becomes a globally-installed command name. Multiple keys can point to the same file — npm creates a separate symlink for each entry.

**Current `package.json`:**
```json
"bin": {
  "flutter-deploy": "dist/index.js"
}
```

**v1.1 change — add `fd` alias, no other changes:**
```json
"bin": {
  "flutter-deploy": "dist/index.js",
  "fd": "dist/index.js"
}
```

Both names resolve to the same `dist/index.js`. The `#!/usr/bin/env node` shebang already in that file (via `banner: { js: '#!/usr/bin/env node' }` in `tsup.config.ts`) applies to both entry points automatically.

### tsup Changes Required

**None.** The existing `tsup.config.ts` already:
- Outputs `dist/index.js` from `src/index.ts`
- Injects `#!/usr/bin/env node` shebang via `banner`
- Uses `format: ['esm']` with `shims: true`

The `fd` alias is purely a `package.json` concern — tsup does not need to know about it.

### Naming Conflict Note

`fd` conflicts with `fd-find`, a popular Rust-based file-finder tool installed on many developer machines. This is a UX concern, not a stack concern. The CLI should document that `fd` is the short alias for `flutter-deploy` and note potential conflicts. No code change is needed beyond the `package.json` entry.

**Confidence: HIGH** — npm bin mechanics verified via official npm docs pattern and direct inspection of TypeScript CLI examples; `tsup.config.ts` inspected directly.

---

## Feature 2: Version Sync (Cross-Platform Deployed Version Awareness)

### Decision: Config-Based Tracking — No New Packages

`ProjectConfig` (`src/types/config.ts`) already declares:

```typescript
lastPublishedVersion?: string;              // e.g. "1.2.2+4"
lastPublishedIosBuildNumber?: number;       // e.g. 7
lastPublishedAndroidBuildNumber?: number;   // e.g. 5
```

These fields are stored in `~/.flutter-deploy/{project}.json` via `fs-extra` (already a dependency). Version sync for v1.1 means:

1. Before deploying iOS: read `lastPublishedAndroidBuildNumber` from config and surface it in the pre-deploy summary.
2. Before deploying Android: read `lastPublishedIosBuildNumber` from config and surface it in the pre-deploy summary.
3. On successful upload (either platform): write back the updated build number for that platform via `saveProjectConfig()`.

**No new packages.** The config schema already has the right fields. The deploy flows already call `saveProjectConfig()`. This is wiring work only.

### Why Not the App Store Connect REST API

The App Store Connect REST API can query builds Apple has processed. It requires:
- JWT generation (ES256 algorithm, 20-minute expiry, audience `appstoreconnect-v1`) using a new package (`jose` v6.1.3 — pure ESM — or `jsonwebtoken` — CJS)
- The user's Issuer ID, Key ID, and `.p8` private key (already stored for altool, but adds an API call dependency)
- A network round-trip to `api.appstoreconnect.apple.com` on every invocation

Config-based tracking is strictly better for the v1.1 use case:

| Concern | App Store Connect API | Config file |
|---------|-----------------------|-------------|
| What it shows | Version Apple has processed | Version we last submitted |
| Fit for purpose | Checking Apple's server state | Cross-platform awareness before upload |
| New dependencies | `jose` or `jsonwebtoken` | Zero — fs-extra already handles config I/O |
| Offline support | Fails without network | Always works |
| Added latency | 1-3 seconds per invocation | Instant |
| Setup burden | Requires API permissions | None |

The config fields already exist. Use them.

### If App Store Connect API Is Needed in a Future Milestone

Should a future milestone require querying Apple's processed builds (TestFlight status, release readiness):

| Library | Version | Module Type | Notes |
|---------|---------|-------------|-------|
| `node-app-store-connect-api` | 5.0.6 | ESM (`main: index.mjs`) | Wraps REST calls cleanly; handles pagination and relationship resolution; depends on `jose@^4.x` |
| `jose` | 6.1.3 | Pure ESM (`type: module`) | JWT generation for ES256 signing; works natively with tsup ESM output |

Auth pattern: issuer ID + key ID + `.p8` private key → ES256 JWT (20-minute expiry, audience `appstoreconnect-v1`) → `Authorization: Bearer <token>` on all API calls.

**Do not add these packages for v1.1.** Flag for future research if version-sync scope expands to Apple-side verification.

**Confidence: HIGH** — Config fields verified directly in `src/types/config.ts`; `saveProjectConfig()` verified in `src/utils/deploy-ios.ts` and `src/utils/deploy-android.ts`; npm info verified for `node-app-store-connect-api` and `jose`.

---

## Feature 3: Professional Terminal UI (Tables, Welcome Screen)

### Decision: No New Library — Use chalk + boxen Natively

#### Why Not cli-table3

`cli-table3` (v0.6.5, ~19M weekly downloads) is **CJS-only**: `main: index.js`, no `type: module`, no `exports` field. Verified via `npm pack` + package inspection. While tsup can import CJS packages, the project already has one documented workaround for a CJS-in-ESM compatibility issue (`terminal-image` — kept external via dynamic import + try/catch). Adding another CJS dependency for layout is unnecessary.

The table use case for this CLI is narrow: a fixed-column version comparison summary showing iOS and Android last-deployed build numbers alongside the current pubspec version. This does not require a table library.

#### Recommended Approach: chalk + template strings

```typescript
// Fixed-column table using existing chalk dependency
const col1 = (s: string) => chalk.dim(s.padEnd(22));
const col2 = (s: string) => chalk.cyan(s.padEnd(18));
const col3 = (s: string) => chalk.green(s);

console.log(col1('Platform') + col2('Last deployed') + col3('Current'));
console.log(col1('iOS')      + col2('1.2.1 (build 7)') + col3('1.2.2 (build 8)'));
console.log(col1('Android')  + col2('1.2.0 (build 5)') + col3('1.2.2 (build 8)'));
```

For bordered output, `boxen` (v8.0.1, already a dependency) supports `title`, `padding`, `borderStyle`, and `borderColor` options:

```typescript
import boxen from 'boxen';

const content = [
  `  ${chalk.bold('Version:')}  ${chalk.cyan('1.2.2+8')}`,
  `  ${chalk.bold('iOS:')}      ${chalk.dim('last: build 7')}`,
  `  ${chalk.bold('Android:')}  ${chalk.dim('last: build 5')}`,
].join('\n');

console.log(boxen(content, {
  title: 'Deploy Summary',
  padding: 1,
  borderStyle: 'round',
  borderColor: 'cyan',
}));
```

Unicode box-drawing characters (`─`, `│`, `┌`, `┐`, `└`, `┘`, `├`, `┤`, `┬`, `┴`, `┼`) are available directly in TypeScript string literals for manual table drawing if needed — no library required.

#### Why Not tty-table

`tty-table` (485K weekly downloads — 40x less than cli-table3) has a CJS core despite CDN ESM availability. Lower adoption, not worth the dependency.

#### Why Not `table` (npm package v6.9.0)

`table` has no `exports` field and no `type: module`. CJS output only. Same problem as cli-table3 with significantly lower adoption.

### Welcome / Header Screen

`boxen` v8.0.1 handles all reasonable welcome screen needs. The `title`, `padding`, `margin`, `borderStyle`, and `borderColor` options cover a professional header. Combining with chalk's `bold`, `cyan`, and `dim` styling produces clean, consistent output matching the existing CLI aesthetic.

**No new packages needed for UI.**

**Confidence: HIGH** — cli-table3 module type verified via direct package inspection; boxen options verified via existing usage in project + npm documentation.

---

## Feature 4: Tech Debt Fixes

No new packages. Tech debt fixes are code-level changes within the existing validated stack.

---

## v1.1 Stack Change Summary

### New Packages Required

**None.**

### package.json Changes for v1.1

```json
"bin": {
  "flutter-deploy": "dist/index.js",
  "fd": "dist/index.js"
}
```

This is the only `package.json` change needed for the entire v1.1 milestone.

### tsup.config.ts Changes

**None.**

### What NOT to Add for v1.1

| Avoid | Why | What to Do Instead |
|-------|-----|-------------------|
| `jose` | Not needed until App Store Connect API querying is required | Use config-based version tracking |
| `node-app-store-connect-api` | Not needed for v1.1 version sync | Config tracking with existing fs-extra |
| `cli-table3` | CJS-only; adds bundling risk; overkill for fixed-column layout | chalk + `String.padEnd()` |
| `tty-table` | Lower adoption; CJS core | chalk + `String.padEnd()` |
| `table` (npm) | CJS-only, no exports field | chalk + `String.padEnd()` |
| `ink` or `blessed` | Full React/ncurses TUI framework; overkill | boxen + chalk for layout |
| `jsonwebtoken` | CJS module; the ESM equivalent is `jose` | If JWT ever needed, use `jose@6` |

---

## v1.1 Sources

- `package.json` and `tsup.config.ts` — inspected directly; HIGH confidence
- `src/types/config.ts` — `lastPublishedIosBuildNumber`, `lastPublishedAndroidBuildNumber` verified directly; HIGH confidence
- `src/utils/deploy-ios.ts`, `src/utils/deploy-android.ts` — `saveProjectConfig()` call pattern verified; HIGH confidence
- `cli-table3@0.6.5` — CJS-only confirmed via `npm pack` + package inspection (`main: index.js`, no `type`, no `exports`); HIGH confidence
- `node-app-store-connect-api@5.0.6` — ESM (`main: index.mjs`), deps on `jose@^4`; verified via `npm info`; HIGH confidence
- `jose@6.1.3` — Pure ESM (`type: module`); verified via `npm info`; HIGH confidence
- App Store Connect API JWT pattern: [Felix Paradis guide](https://www.felixparadis.com/posts/authenticating-to-apples-app-store-connect-api-from-node.js-using-jwt/) + [node-app-store-connect-api GitHub](https://github.com/dfabulich/node-app-store-connect-api); MEDIUM confidence
- npm bin multi-entry pattern: [npm docs](https://docs.npmjs.com/files/package.json/) + [bin linking explainer](https://www.jonathancreamer.com/how-bin-linking-works-in-node-js-npm-and-yarn-and-monorepos/); HIGH confidence

---

*v1.1 addendum for: flutter-deploy CLI*
*Researched: 2026-02-25*
