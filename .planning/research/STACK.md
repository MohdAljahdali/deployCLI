# Stack Research

**Domain:** Node.js CLI tool (Flutter deployment automation)
**Researched:** 2026-02-23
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
