import * as yaml from 'js-yaml';
import * as fs from 'fs-extra';
import * as path from 'path';

interface PubspecData {
  name?: string;
  version?: string | number;
}

export async function readPubspecVersion(
  projectPath: string
): Promise<{ version: string; buildNumber: string; fullVersion: string } | null> {
  const pubspecPath = path.join(projectPath, 'pubspec.yaml');
  const exists = await fs.pathExists(pubspecPath);
  if (!exists) {
    return null;
  }
  const content = await fs.readFile(pubspecPath, 'utf8');
  const doc = yaml.load(content) as PubspecData;
  if (doc.version === undefined) {
    return null;
  }
  // js-yaml can parse `version: 1.0` as a JavaScript number — coerce to string first
  const versionStr = String(doc.version);
  const [version, buildNumber = '1'] = versionStr.split('+');
  return { version: version ?? versionStr, buildNumber, fullVersion: versionStr };
}

export async function writePubspecVersion(
  projectPath: string,
  newVersion: string  // e.g. "1.2.4+6"
): Promise<void> {
  const pubspecPath = path.join(projectPath, 'pubspec.yaml');
  // Read raw UTF-8 text — NOT through yaml.load (would corrupt Flutter-specific YAML formatting)
  const content = await fs.readFile(pubspecPath, 'utf8');
  // Replace only the version line using regex — preserves all other pubspec.yaml content
  const updated = content.replace(/^([ \t]*version:[ \t]*)\S+/m, '$1' + newVersion);
  if (updated === content) {
    throw new Error('version: line not found in pubspec.yaml');
  }
  // Atomic write: write to tmp then rename — same pattern as saveProjectConfig in config.ts
  const tmp = pubspecPath + '.tmp';
  await fs.writeFile(tmp, updated, 'utf8');
  await fs.rename(tmp, pubspecPath);
}
