const { execFileSync } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');

const root = resolve(__dirname, '..');
const output = resolve(root, 'src/constants/licenses.ts');

let tree;
try {
  tree = JSON.parse(execFileSync('npm', ['ls', '--json', '--all', '--omit=dev'], { cwd: root }).toString());
} catch (error) {
  const stdout = error && error.stdout ? error.stdout.toString() : '';
  tree = stdout ? JSON.parse(stdout) : { dependencies: {} };
}

const licenses = new Map();

function visit(dependencies = {}) {
  for (const [name, dependency] of Object.entries(dependencies)) {
    const version = dependency.version ? String(dependency.version).replace(/^v/, '') : 'unknown';
    const license = dependency.license || 'See package';
    const key = `${name}@${version}`;
    licenses.set(key, { name, version, license });
    visit(dependency.dependencies);
  }
}

visit(tree.dependencies);

const entries = [...licenses.values()].sort((a, b) =>
  `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`),
);

mkdirSync(resolve(root, 'src/constants'), { recursive: true });
writeFileSync(
  output,
  `export interface ThirdPartyLicense {\n  name: string;\n  version: string;\n  license: string;\n}\n\nexport const THIRD_PARTY_LICENSES: readonly ThirdPartyLicense[] = ${JSON.stringify(entries, null, 2)};\n`,
);

console.log(`Wrote ${entries.length} third-party license entries to ${output}`);
