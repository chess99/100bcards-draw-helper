import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const extension = path.join(root, 'extension');
const dist = path.join(root, 'dist');
const manifest = JSON.parse(readFileSync(path.join(extension, 'manifest.json')));
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json')));
const tag = 'v' + pkg.version;
if (pkg.version !== manifest.version || (process.argv.length > 2 &&
    (process.argv[2] !== '-ReleaseTag' || process.argv[3] !== tag))) {
  throw new Error('请核对发布标签、package.json 和 manifest.json 的版本号');
}

const files = [
  'manifest.json', 'background.js', 'motion-preference.js', 'fast-motion.css',
  'save-manager.js', 'save-sync.js', 'draw-helper.js', ...Object.values(manifest.icons),
  'game/index.html', 'game/game.js', 'game/LICENSE',
];

mkdirSync(dist, { recursive: true });
const stage = mkdtempSync(path.join(dist, 'pack-'));
function zip(suffix) {
  const name = pkg.name + '-' + tag + suffix + '.zip';
  const output = path.join(dist, name);
  const windows = process.platform === 'win32';
  // 覆盖旧包而不保留已删除的文件；Windows 自带的 bsdtar 按扩展名选用 ZIP。
  const args = windows ? ['-acf', name, ...files] : ['-Xq', name, ...files];
  execFileSync(windows ? 'tar.exe' : 'zip', args, { cwd: stage });
  copyFileSync(path.join(stage, name), output);
  console.log(output);
}

try {
  for (const file of files) {
    const target = path.join(stage, file);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(path.join(extension, file), target);
  }
  zip('');
  delete manifest.key;
  writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  zip('-chrome-web-store');
} finally {
  rmSync(stage, { recursive: true, force: true });
}
