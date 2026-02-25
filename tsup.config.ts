import { defineConfig } from 'tsup';
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  splitting: false,
  sourcemap: false,
  clean: true,
  shims: true,
  banner: { js: '#!/usr/bin/env node' },
  noExternal: ['terminal-image'],
});
