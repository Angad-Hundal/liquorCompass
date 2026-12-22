const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');

const root = resolve(__dirname, '..');
const output = resolve(root, 'src/constants/licenses.ts');
const lockfile = JSON.parse(readFileSync(resolve(root, 'package-lock.json'), 'utf8'));

const licenses = new Map();

// The lockfile includes optional packages for every platform, unlike npm ls on a single runner.
for (const [packagePath, dependency] of Object.entries(lockfile.packages ?? {})) {
  if (!packagePath.includes('node_modules/') || dependency.dev === true) continue;

  const packageName = packagePath.slice(packagePath.lastIndexOf('node_modules/') + 13);
  const version = dependency.version
    ? String(dependency.version).replace(/^v/, '')
    : 'unknown';
  const license = dependency.license || 'See package';
  const key = `${packageName}@${version}`;
  licenses.set(key, { name: packageName, version, license });
}

const entries = [...licenses.values()].sort((a, b) => {
  const left = `${a.name}@${a.version}`;
  const right = `${b.name}@${b.version}`;
  return left < right ? -1 : left > right ? 1 : 0;
});

mkdirSync(resolve(root, 'src/constants'), { recursive: true });
writeFileSync(
  output,
  `export interface ThirdPartyLicense {\n  name: string;\n  version: string;\n  license: string;\n}\n\nexport const THIRD_PARTY_LICENSES: readonly ThirdPartyLicense[] = ${JSON.stringify(entries, null, 2)};\n`,
);

console.log(`Wrote ${entries.length} third-party license entries to ${output}`);
