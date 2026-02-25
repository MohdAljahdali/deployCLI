import * as os from 'os';

/**
 * Asserts that the current platform is macOS (darwin).
 * If not, prints a clear error box and exits with code 1.
 *
 * Must be called AFTER platforms array is built in beta/release commands
 * so that --platform android bypasses this guard correctly.
 *
 * Callsites:
 * - src/commands/ios.ts: top of action() — always iOS
 * - src/commands/beta.ts: after platforms built — only if platforms.includes('ios')
 * - src/commands/release.ts: after platforms built — only if platforms.includes('ios')
 * - src/ui/menu.ts: top of iOS-including case blocks
 */
export function assertMacOS(): void {
  if (process.platform !== 'darwin') {
    const osType = os.type(); // 'Linux', 'Windows_NT', 'Darwin'

    // Double-line error box — 64 chars wide (matches CONTEXT.md design)
    const width = 64;
    const top    = '╔' + '═'.repeat(width - 2) + '╗';
    const errRow = '║  ERROR' + ' '.repeat(width - 2 - 7) + '║';
    const bottom = '╚' + '═'.repeat(width - 2) + '╝';

    console.error(top);
    console.error(errRow);
    console.error(bottom);
    console.error('');
    console.error('iOS deployment requires macOS with Xcode.');
    console.error(`Detected: ${osType}. xcrun and altool are not available on ${osType}.`);
    process.exit(1);
  }
}
