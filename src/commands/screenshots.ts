import { Command } from 'commander';
import { select, input, confirm } from '@inquirer/prompts';
import * as path from 'path';
import { getL } from '../i18n/loader.js';
import { theme } from '../ui/theme.js';
import { getStartupContext } from '../startup.js';
import type { ProjectConfig } from '../types/config.js';
import type { ScreenConfig } from '../types/config.js';
import {
  migrateScreenshotScreens,
  buildScreenFilename,
  buildScreenshotDir,
  shouldCaptureScreen,
} from '../utils/screenshot-config.js';
import {
  checkIosSimulatorReady,
  bootAndWaitSimulator,
  captureIosScreenshot,
  checkAndroidEmulatorReady,
  listAvailableAvds,
  launchAndWaitAndroidEmulator,
  captureAndroidScreenshot,
  listAvailableSimulators,
} from '../utils/screenshot-capture.js';
import { renderSessionHeader, runManageScreensTui } from '../ui/screenshot-tui.js';
import { saveProjectConfig } from '../utils/config.js';

// ─── Internal session result types ────────────────────────────────────────────

type ScreenStatus = 'captured' | 'failed' | 'skipped';

interface ScreenResult {
  screen: ScreenConfig;
  status: ScreenStatus;
  filePath?: string;
  error?: string;
}

// ─── Helper: single raw keypress ──────────────────────────────────────────────

async function readSingleKey(): Promise<string> {
  return new Promise((resolve) => {
    const { stdin } = process;
    const wasRaw = (stdin as NodeJS.ReadStream & { setRawMode?: (mode: boolean) => void }).isRaw;
    if ((stdin as NodeJS.ReadStream & { setRawMode?: (mode: boolean) => void }).setRawMode) {
      (stdin as NodeJS.ReadStream & { setRawMode?: (mode: boolean) => void }).setRawMode!(true);
    }
    stdin.resume();
    stdin.once('data', (buf) => {
      if ((stdin as NodeJS.ReadStream & { setRawMode?: (mode: boolean) => void }).setRawMode) {
        (stdin as NodeJS.ReadStream & { setRawMode?: (mode: boolean) => void }).setRawMode!(wasRaw ?? false);
      }
      stdin.pause();
      resolve(buf.toString());
    });
  });
}

// ─── Helper: quit confirmation ─────────────────────────────────────────────────

async function confirmQuit(savedCount: number): Promise<boolean> {
  const L = getL();
  const answer = await confirm({
    message: String(L.screenshot.quitConfirm({ count: savedCount })),
    default: false,
  });
  return answer;
}

// ─── Main flow ─────────────────────────────────────────────────────────────────

export async function runScreenshotsFlow(projectConfig: ProjectConfig): Promise<void> {
  const L = getL();

  // Step 1-2: Migrate and validate screens
  const screens = migrateScreenshotScreens(projectConfig.screenshotScreens);
  const activeScreens = screens.filter((s) => s.enabled !== false);
  if (activeScreens.length === 0) {
    console.log(theme.error(String(L.screenshot.noScreensConfigured())));
    return;
  }

  // Step 3: Platform selection
  type Platform = 'ios' | 'android' | 'both';
  const platform = await select<Platform>({
    message: String(L.screenshot.selectPlatform()),
    choices: [
      { name: String(L.screenshot.platformIos()), value: 'ios' as const },
      { name: String(L.screenshot.platformAndroid()), value: 'android' as const },
      { name: String(L.screenshot.platformBoth()), value: 'both' as const },
    ],
  });
  const captureIos = platform === 'ios' || platform === 'both';
  const captureAndroid = platform === 'android' || platform === 'both';

  // Step 4: Language input
  const lang = await input({ message: String(L.screenshot.enterLang()) });

  // Step 5: iOS device readiness
  if (captureIos) {
    const udid = projectConfig.iosSimulatorUdid;
    if (!udid) {
      console.log(theme.error(String(L.screenshot.noUdidConfigured())));
      return;
    }
    const check = await checkIosSimulatorReady(udid);
    if (!check.ready) {
      if (check.reason === 'wrong_udid') {
        console.log(theme.error(String(L.screenshot.wrongSimulatorRunning())));
        return;
      }
      // reason === 'none_running' — offer to boot
      const sims = await listAvailableSimulators();
      console.log(theme.warning(String(L.screenshot.noSimulatorRunning())));
      for (const sim of sims) {
        const marker = sim.udid === udid ? ' * (preferred)' : '';
        console.log(theme.dim(`  ${sim.name} (${sim.udid})${marker}`));
      }
      const doBoot = await confirm({
        message: String(L.screenshot.bootSimulatorPrompt({ udid })),
        default: false,
      });
      if (!doBoot) return;
      await bootAndWaitSimulator(udid);
    }
  }

  // Step 6: Android device readiness
  let androidSerial = projectConfig.androidEmulatorSerial ?? '';
  if (captureAndroid) {
    if (!androidSerial) {
      console.log(theme.error(String(L.screenshot.noSerialConfigured())));
      return;
    }
    const check = await checkAndroidEmulatorReady(androidSerial);
    if (!check.ready) {
      if (check.reason === 'wrong_serial') {
        // Serial mismatch — use found serial if only one emulator running
        if (check.foundSerial) {
          androidSerial = check.foundSerial;
          console.log(theme.warning(`Using found emulator serial: ${androidSerial}`));
        } else {
          console.log(theme.error(String(L.screenshot.noEmulatorRunning())));
          return;
        }
      } else {
        // none_running — offer to launch
        const avds = await listAvailableAvds();
        if (avds.length === 0) {
          console.log(theme.error(String(L.screenshot.noEmulatorRunning())));
          return;
        }
        console.log(theme.warning(String(L.screenshot.noEmulatorRunning())));
        const doLaunch = await confirm({
          message: String(L.screenshot.launchEmulatorPrompt()),
          default: false,
        });
        if (!doLaunch) return;
        // Use first available AVD (most common case)
        const avd = avds[0]!;
        const actualSerial = await launchAndWaitAndroidEmulator(avd, androidSerial);
        androidSerial = actualSerial;
      }
    }
  }

  // Step 7: Per-screen session loop
  const results: ScreenResult[] = [];
  let savedCount = 0;
  let quit = false;

  const platformList: Array<'ios' | 'android'> = [];
  if (captureIos) platformList.push('ios');
  if (captureAndroid) platformList.push('android');

  for (let i = 0; i < activeScreens.length && !quit; i++) {
    const screen = activeScreens[i]!;
    const screenIndex = i + 1;

    for (const plt of platformList) {
      if (!shouldCaptureScreen(screen, plt)) continue;

      renderSessionHeader(screenIndex, activeScreens.length, screen.name, screen.description);

      // Orientation prompt only for landscape
      if (screen.orientation === 'landscape') {
        console.log(theme.warning(String(L.screenshot.orientationPrompt({ orientation: 'landscape' }))));
      }

      const filename = buildScreenFilename(screen, screenIndex);
      const dir = buildScreenshotDir(projectConfig.path, plt, lang);
      const filePath = path.join(dir, filename);

      let retrying = true;

      while (retrying) {
        console.log(theme.dim(String(L.screenshot.capturePrompt())));

        const key = await readSingleKey();

        if (key === '\r' || key === '\n' || key === '') {
          // Enter — capture
          const oraModule = await import('ora');
          const spinner = oraModule.default(String(L.screenshot.capturing())).start();
          try {
            if (screen.delay && screen.delay > 0) {
              await new Promise<void>((r) => setTimeout(r, screen.delay));
            }
            if (plt === 'ios') {
              await captureIosScreenshot(projectConfig.iosSimulatorUdid!, filePath);
            } else {
              await captureAndroidScreenshot(androidSerial, filePath);
            }
            spinner.succeed(String(L.screenshot.captured({ filename })));
            savedCount++;
            retrying = false;
            results.push({ screen, status: 'captured', filePath });

            // Thumbnail preview — silent fallback
            try {
              const ti = await import('terminal-image');
              const preview = await ti.default.file(filePath, { width: '30%', preserveAspectRatio: true });
              console.log(preview);
            } catch {
              // Terminal does not support image display — skip silently
            }
          } catch (err: unknown) {
            spinner.fail(String(L.screenshot.captureFailed({ error: String(err) })));
            console.log(theme.dim(String(L.screenshot.captureFailedOptions())));
            // Wait for r/s/q
            const failKey = await readSingleKey();
            if (failKey === 'r') continue; // retry
            if (failKey === 'q') {
              const doQuit = await confirmQuit(savedCount);
              if (doQuit) {
                quit = true;
                retrying = false;
              }
              // else: loop back to show captureFailedOptions again
            } else {
              // s or anything else = skip
              results.push({ screen, status: 'failed', error: String(err) });
              retrying = false;
            }
          }
        } else if (key === 's') {
          console.log(theme.dim(String(L.screenshot.skipped())));
          results.push({ screen, status: 'skipped' });
          retrying = false;
        } else if (key === 'r') {
          // retry — loop continues
          continue;
        } else if (key === 'q') {
          const doQuit = await confirmQuit(savedCount);
          if (doQuit) {
            quit = true;
            retrying = false;
          }
        }
      }

      if (quit) break;
    }
  }

  // Step 8: Session summary
  console.log('');
  console.log(theme.value(String(L.screenshot.sessionSummary())));
  console.log('');

  const colWidths: [number, number, number] = [30, 15, 40];
  const header = [
    String(L.screenshot.summaryScreen()).padEnd(colWidths[0]),
    String(L.screenshot.summaryStatus()).padEnd(colWidths[1]),
    String(L.screenshot.summaryFile()).padEnd(colWidths[2]),
  ].join(' ');
  console.log(theme.dim(header));
  console.log(theme.dim('─'.repeat(colWidths[0] + colWidths[1] + colWidths[2] + 2)));

  for (const result of results) {
    const statusStr =
      result.status === 'captured'
        ? theme.success(String(L.screenshot.statusCaptured()))
        : result.status === 'failed'
        ? theme.error(String(L.screenshot.statusFailed()))
        : theme.dim(String(L.screenshot.statusSkipped()));

    const fileStr = result.filePath ? path.basename(result.filePath) : '';
    console.log(
      [
        result.screen.name.padEnd(colWidths[0]),
        statusStr.padEnd(colWidths[1]),
        theme.dim(fileStr).padEnd(colWidths[2]),
      ].join(' ')
    );
  }

  console.log('');
  console.log(theme.success(String(L.screenshot.totalCaptured({ count: savedCount }))));

  // Show thumbnails for captured screenshots in summary
  for (const result of results) {
    if (result.status === 'captured' && result.filePath) {
      try {
        const ti = await import('terminal-image');
        const preview = await ti.default.file(result.filePath, { width: '25%', preserveAspectRatio: true });
        console.log(theme.dim(result.screen.name));
        console.log(preview);
      } catch {
        // Silent fallback
      }
    }
  }
}

// ─── CLI command factory ───────────────────────────────────────────────────────

export function makeScreenshotsCommand(): Command {
  const cmd = new Command('screenshots');
  cmd.description('Capture app screenshots from iOS Simulator and Android emulator');
  cmd.option('--manage', 'Manage the screen list (add, reorder, toggle, delete)');
  cmd.action(async (opts: { manage?: boolean }) => {
    const { projectConfig } = getStartupContext();
    if (!projectConfig) {
      console.error(theme.error('No project selected.'));
      process.exit(1);
    }
    if (opts.manage) {
      await runManageScreensTui(projectConfig);
      return;
    }
    await runScreenshotsFlow(projectConfig);
  });
  return cmd;
}
