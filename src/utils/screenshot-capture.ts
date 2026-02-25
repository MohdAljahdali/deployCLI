import { execa } from 'execa';
import fs from 'fs-extra';
import * as path from 'path';
import os from 'os';
import ora from 'ora';

// ─── iOS Types ───────────────────────────────────────────────────────────────

interface SimctlDevice {
  name: string;
  udid: string;
  state: string;        // "Booted" | "Shutdown" | other
  isAvailable: boolean;
}

// ─── iOS: Device Discovery ────────────────────────────────────────────────────

/**
 * Runs `xcrun simctl list --json devices` and returns all available simulators
 * (isAvailable === true) flattened across all runtime groups.
 */
export async function listAvailableSimulators(): Promise<SimctlDevice[]> {
  const result = await execa('xcrun', ['simctl', 'list', '--json', 'devices']);
  const parsed = JSON.parse(result.stdout) as {
    devices: Record<string, Array<{ name: string; udid: string; state: string; isAvailable: boolean }>>;
  };

  const all: SimctlDevice[] = [];
  for (const runtimeDevices of Object.values(parsed.devices)) {
    for (const device of runtimeDevices) {
      if (device.isAvailable) {
        all.push({
          name: device.name,
          udid: device.udid,
          state: device.state,
          isAvailable: device.isAvailable,
        });
      }
    }
  }
  return all;
}

/**
 * Returns the first booted simulator, or undefined if none is booted.
 */
async function findBootedSimulator(): Promise<SimctlDevice | undefined> {
  const devices = await listAvailableSimulators();
  return devices.find((d) => d.state === 'Booted');
}

// ─── iOS: Readiness Check ─────────────────────────────────────────────────────

export type IosSimulatorReadyResult =
  | { ready: true }
  | { ready: false; reason: 'none_running' | 'wrong_udid'; bootedUdid?: string };

/**
 * Checks whether the configured iOS simulator UDID is the currently booted one.
 * Returns a discriminated union with ready boolean and optional reason/bootedUdid.
 */
export async function checkIosSimulatorReady(udid: string): Promise<IosSimulatorReadyResult> {
  const booted = await findBootedSimulator();
  if (!booted) {
    return { ready: false, reason: 'none_running' };
  }
  if (booted.udid === udid) {
    return { ready: true };
  }
  return { ready: false, reason: 'wrong_udid', bootedUdid: booted.udid };
}

// ─── iOS: Boot and Wait ───────────────────────────────────────────────────────

/**
 * Boots the given simulator UDID and polls until it reaches Booted state.
 * Shows an ora spinner. Throws on 120s timeout.
 * If the simulator is already booted, treats the boot command error as success.
 */
export async function bootAndWaitSimulator(udid: string): Promise<void> {
  const spinner = ora('Booting simulator...').start();

  try {
    await execa('xcrun', ['simctl', 'boot', udid]);
  } catch (err) {
    // If error message includes "Booted", the simulator was already running — treat as success
    const message = err instanceof Error ? err.message : String(err);
    if (!message.includes('Booted')) {
      spinner.fail('Failed to boot simulator');
      throw err;
    }
  }

  const POLL_INTERVAL = 2000;
  const TIMEOUT = 120000;
  const started = Date.now();

  while (true) {
    const booted = await findBootedSimulator();
    if (booted && booted.udid === udid) {
      spinner.succeed('Simulator is ready.');
      return;
    }

    if (Date.now() - started >= TIMEOUT) {
      spinner.fail('Simulator boot timed out');
      throw new Error('Simulator boot timed out');
    }

    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
  }
}

// ─── iOS: Screenshot Capture ──────────────────────────────────────────────────

/**
 * Captures a screenshot from the specified iOS simulator UDID.
 * Uses `xcrun simctl io {udid} screenshot` — never the 'booted' alias.
 */
export async function captureIosScreenshot(udid: string, outputPath: string): Promise<void> {
  await fs.ensureDir(path.dirname(outputPath));
  await execa('xcrun', ['simctl', 'io', udid, 'screenshot', outputPath]);
}

// ─── Android Types ────────────────────────────────────────────────────────────

interface AdbDevice {
  serial: string;
  state: string;  // "device" | "offline" | other
}

// ─── Android: Device Discovery ───────────────────────────────────────────────

/**
 * Runs `adb devices` and returns all connected devices with state === 'device'.
 */
export async function listAdbDevices(): Promise<AdbDevice[]> {
  const result = await execa('adb', ['devices']);
  const lines = result.stdout.split('\n');

  // Skip the first line ("List of devices attached") and filter empty lines
  const deviceLines = lines.slice(1).filter((line) => line.trim() !== '');

  return deviceLines
    .map((line) => {
      const [serial, state] = line.split('\t');
      return { serial: serial?.trim() ?? '', state: state?.trim() ?? '' };
    })
    .filter((d) => d.state === 'device');
}

// ─── Android: Readiness Check ─────────────────────────────────────────────────

export type AndroidEmulatorReadyResult =
  | { ready: true }
  | { ready: false; reason: 'none_running' | 'wrong_serial'; foundSerial?: string };

/**
 * Checks whether the configured Android emulator serial is currently connected.
 * Returns a discriminated union with ready boolean and optional reason/foundSerial.
 */
export async function checkAndroidEmulatorReady(serial: string): Promise<AndroidEmulatorReadyResult> {
  const devices = await listAdbDevices();

  if (devices.length === 0) {
    return { ready: false, reason: 'none_running' };
  }

  if (devices.some((d) => d.serial === serial)) {
    return { ready: true };
  }

  return { ready: false, reason: 'wrong_serial', foundSerial: devices[0]?.serial };
}

// ─── Android: AVD Discovery ───────────────────────────────────────────────────

/**
 * Resolves the emulator binary and lists available AVDs via `emulator -list-avds`.
 */
export async function listAvailableAvds(): Promise<string[]> {
  const sdkRoot = process.env['ANDROID_SDK_ROOT'] ?? `${os.homedir()}/Library/Android/sdk`;
  const emulatorBin = `${sdkRoot}/emulator/emulator`;

  const result = await execa(emulatorBin, ['-list-avds']);
  return result.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

// ─── Android: Launch and Wait ─────────────────────────────────────────────────

/**
 * Launches an Android emulator by AVD name (detached) and polls until fully booted.
 * Returns the actual adb serial of the newly-launched emulator — which may differ
 * from `expectedSerial` due to emulator serial instability across relaunches.
 *
 * Shows an ora spinner. Throws on 120s timeout.
 */
export async function launchAndWaitAndroidEmulator(
  avdName: string,
  expectedSerial: string
): Promise<string> {
  const sdkRoot = process.env['ANDROID_SDK_ROOT'] ?? `${os.homedir()}/Library/Android/sdk`;
  const emulatorBin = `${sdkRoot}/emulator/emulator`;

  const spinner = ora('Launching emulator...').start();

  // Launch emulator detached — do NOT await; it runs in the background
  const child = execa(emulatorBin, ['-avd', avdName], { detached: true, stdio: 'ignore' });
  child.unref();

  const POLL_INTERVAL = 2000;
  const TIMEOUT = 120000;
  const started = Date.now();

  // Poll boot_completed via adb
  while (true) {
    try {
      const result = await execa('adb', ['-s', expectedSerial, 'shell', 'getprop', 'sys.boot_completed']);
      if (result.stdout.trim() === '1') {
        break;
      }
    } catch {
      // Device may not yet be registered with adb — ignore and continue polling
    }

    if (Date.now() - started >= TIMEOUT) {
      spinner.fail('Emulator launch timed out');
      throw new Error('Android emulator launch timed out');
    }

    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
  }

  // After boot, do a fresh scan to find the actual connected serial
  const devices = await listAdbDevices();

  if (devices.some((d) => d.serial === expectedSerial)) {
    spinner.succeed('Emulator is ready.');
    return expectedSerial;
  }

  // Serial changed (common case) — return the only found emulator serial
  if (devices.length === 1 && devices[0]) {
    spinner.succeed('Emulator is ready.');
    return devices[0].serial;
  }

  spinner.succeed('Emulator is ready.');
  // Fallback: return expectedSerial and let caller handle
  return expectedSerial;
}

// ─── Android: Screenshot Capture ─────────────────────────────────────────────

/**
 * Captures a screenshot from the specified Android emulator serial.
 * Uses `adb -s {serial} exec-out screencap -p` with stdout piped to disk.
 *
 * CRITICAL: Always use exec-out (not shell screencap) — exec-out avoids pty line
 * discipline that would corrupt the PNG binary by converting \n to \r\n.
 * execa v9's `stdout: { file: outputPath }` writes binary directly to disk.
 */
export async function captureAndroidScreenshot(serial: string, outputPath: string): Promise<void> {
  await fs.ensureDir(path.dirname(outputPath));
  await execa('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], {
    stdout: { file: outputPath },
  });
}
