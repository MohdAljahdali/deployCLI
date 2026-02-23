import { execa } from 'execa';
import { getL } from '../i18n/loader.js';
import type { CheckResult } from '../types/checks.js';

interface ToolSpec {
  name: string;
  binary: string;
  args: string[];
  mandatory: boolean;
  macOsOnly: boolean;
  installHint: string;
}

const TOOLS: ToolSpec[] = [
  {
    name: 'Flutter',
    binary: 'flutter',
    args: ['--version'],
    mandatory: true,
    macOsOnly: false,
    installHint: 'https://flutter.dev/docs/get-started/install',
  },
  {
    name: 'Git',
    binary: 'git',
    args: ['--version'],
    mandatory: true,
    macOsOnly: false,
    installHint: 'https://git-scm.com/downloads',
  },
  {
    name: 'Xcode CLI Tools',
    // IMPORTANT: Use xcode-select -p, NOT xcrun --version (xcrun --version is unreliable across Xcode versions)
    binary: 'xcode-select',
    args: ['-p'],
    mandatory: false,
    macOsOnly: true,
    installHint: 'xcode-select --install',
  },
  {
    name: 'Android Debug Bridge',
    binary: 'adb',
    args: ['--version'],
    mandatory: false,
    macOsOnly: false,
    installHint: 'Install Android SDK Platform-Tools',
  },
  {
    name: 'fastlane',
    binary: 'fastlane',
    args: ['--version'],
    mandatory: false,
    macOsOnly: false,
    installHint: 'gem install fastlane',
  },
];

export async function runPrerequisiteChecks(): Promise<CheckResult[]> {
  const isMac = process.platform === 'darwin';
  const results: CheckResult[] = [];

  for (const tool of TOOLS) {
    if (tool.macOsOnly && !isMac) {
      results.push({
        tool: tool.name,
        status: 'skip',
        message: String(getL().checks.macOsOnly()),
      });
      continue;
    }

    try {
      const result = await execa(tool.binary, tool.args);
      const output = result.stdout + result.stderr;
      const versionMatch = output.match(/\d+\.\d+[\.\d]*/);
      const version = versionMatch?.[0] ?? 'installed';
      results.push({
        tool: tool.name,
        status: 'pass',
        version,
      });
    } catch {
      if (tool.mandatory) {
        results.push({
          tool: tool.name,
          status: 'fail',
          message: tool.installHint,
        });
      } else {
        results.push({
          tool: tool.name,
          status: 'warn',
          message: tool.installHint,
        });
      }
    }
  }

  return results;
}

export function hasMandatoryFailures(results: CheckResult[]): boolean {
  return results.some((r) => r.status === 'fail');
}

export function isIosAvailable(results: CheckResult[]): boolean {
  return results.some((r) => r.tool === 'Xcode CLI Tools' && r.status === 'pass');
}
