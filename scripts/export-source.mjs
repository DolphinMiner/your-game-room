import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';

// Use a tree, never a working directory or a repository clone. A private
// checkout can contain cartridges in both its history and its current tree.
const git = (...args) => execFileSync('git', args, { maxBuffer: 40 * 1024 * 1024 });
const tree = git('rev-parse', 'HEAD^{tree}').toString().trim();
const required = [
  'LICENSE', 'NOTICE', 'THIRD_PARTY.md', 'README.md', 'README.zh-CN.md',
  'CODE_OF_CONDUCT.md', 'CONTRIBUTING.md', 'SECURITY.md', 'package.json', 'package-lock.json',
  'vite.config.js', 'index.html', '.gitignore', '.gitattributes',
  'game-collection/README.md', 'game-collection/README.zh-CN.md', 'game-collection/gba/.gitkeep',
  'scripts/browser-test.mjs', 'scripts/e2e.mjs', 'scripts/languages.mjs', 'scripts/export-source.mjs',
];
const directories = [
  '.github/', 'src/', 'tests/', 'docs/', 'public/emulator/', 'public/fonts/',
  'public/games/apotris/', 'public/games/blindjump/', 'public/licenses/',
  'public/scenery/', 'public/textures/',
];
const games = new Map([
  ['public/games/apotris/apotris.gba', 'e5e7b124407d97cb1268b3bde4239bd2f018e133b1cb7990a635fc01937e78f6'],
  ['public/games/blindjump/blindjump.gba', '597d11e93567f14f97ba4bc44bf41691b5e0fbac8dd169e6b559bb9086a1739d'],
]);
const tracked = git('ls-tree', '-r', '-z', tree).toString().split('\0').filter(Boolean);
const checkPublic = process.argv.includes('--check-public');
const paths = [];
for (const line of tracked) {
  const path = line.slice(line.indexOf('\t') + 1);
  if (!required.includes(path) && !directories.some(dir => path.startsWith(dir))) {
    if (checkPublic) throw new Error('File outside the public release list: ' + path);
    continue;
  }
  if (!line.startsWith('100') || /(^|\/)\.env|\.(sav|srm|ss\d+|state|rtc|nds|gbc?|pem|key)$/i.test(path))
    throw new Error('Review unexpected file before release: ' + path);
  if (/\.gba$/i.test(path)) {
    if (!games.has(path)) throw new Error('Unexpected cartridge: ' + path);
    const hash = createHash('sha256').update(git('show', tree + ':' + path)).digest('hex');
    if (hash !== games.get(path)) throw new Error('Cartridge hash mismatch: ' + path);
  }
  paths.push(path);
}
for (const path of [...required, ...games.keys()]) {
  if (!paths.includes(path)) throw new Error('Missing committed release file: ' + path);
}
if (checkPublic) {
  console.log('Verified ' + paths.length + ' public files and ' + games.size + ' bundled cartridges.');
  process.exit(0);
}
mkdirSync('releases', { recursive: true });
const output = 'releases/your-game-room-' + tree.slice(0, 10) + '.zip';
git('archive', '--format=zip', '--prefix=your-game-room/', '--output=' + output, tree, '--', ...paths);
console.log(output);
