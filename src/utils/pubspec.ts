import * as yaml from 'js-yaml';
import * as fs from 'fs-extra';
import * as path from 'path';

interface PubspecData {
  name?: string;
  version?: string;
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
  const [version, buildNumber = '1'] = doc.version.split('+');
  return { version: version ?? doc.version, buildNumber, fullVersion: doc.version };
}
