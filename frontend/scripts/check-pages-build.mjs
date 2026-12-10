import assert from 'node:assert/strict';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const credentialPatterns = [
  /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/,
  /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|sk-(?:proj-)?[A-Za-z0-9_-]{20,})\b/,
];
let files = 0;
function check(directory) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    const stat = lstatSync(path);
    assert(!stat.isSymbolicLink(), 'Symlinks must not be deployed');
    if (stat.isDirectory()) { check(path); continue; }
    const file = relative(root, path).replaceAll('\\', '/');
    const isFontLicense = ['licenses/manrope-OFL.txt', 'licenses/vazirmatn-OFL.txt'].includes(file);
    assert(['.html', '.js', '.css', '.woff2'].includes(extname(path)) || isFontLicense, `Unexpected public artifact file: ${relative(root, path)}`);
    const bytes = readFileSync(path);
    if (extname(path) === '.woff2') {
      assert(bytes.subarray(0, 4).toString() === 'wOF2', 'Invalid local font artifact');
      assert(relative(root, path).startsWith('assets'), 'Fonts must be bundled assets');
      files++;
      continue;
    }
    const text = bytes.toString('utf8');
    if (isFontLicense) {
      const copyright = name === 'manrope-OFL.txt' ? 'Copyright 2019 The Manrope Project Authors' : 'Copyright 2015 The Vazirmatn Project Authors';
      assert(text.includes(copyright), 'Missing bundled font copyright');
      assert(text.includes('SIL OPEN FONT LICENSE Version 1.1'), 'Missing bundled font license');
      assert(text.includes('PERMISSION & CONDITIONS') && text.includes('DISCLAIMER'), 'The full font license must be bundled');
    }
    assert(!credentialPatterns.some(pattern => pattern.test(text)), `Potential credential in ${relative(root, path)} (value withheld)`);
    assert(!text.includes('sourceMappingURL='), 'Public sourcemaps are disabled');
    files++;
  }
}
check(root);
const html = readFileSync(join(root, 'index.html'), 'utf8');
const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]);
assert(assets.length >= 2, 'Expected generated script and CSS assets');
for (const asset of assets) {
  assert(asset.startsWith('/PULSE/assets/'), 'Asset must use /PULSE/ project base');
  assert(lstatSync(join(root, asset.slice('/PULSE/'.length))).isFile(), 'Referenced asset is missing');
}
console.log(`Validated ${files} public files: /PULSE/ assets, no unexpected files, sourcemaps, or high-confidence credential patterns.`);
