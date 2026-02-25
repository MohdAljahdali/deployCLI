import { defineConfig } from 'tsup';
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  splitting: false,
  sourcemap: false,
  clean: true,
  shims: true,
  banner: { js: '#!/usr/bin/env node' },
  // terminal-image is ESM-only (v4.x) but its transitive deps (jimp, gifwrap,
  // render-gif) are CJS and use dynamic require() — they cannot be bundled into
  // an ESM output without runtime errors. terminal-image is kept external and
  // imported via dynamic import() in a try/catch in screenshots.ts, providing
  // graceful fallback when thumbnail display is unsupported.
  // @inquirer/core is a direct project dependency (used in screenshot-tui.ts)
  // and is kept external via package.json entry so tsup leaves it as an import.
});
