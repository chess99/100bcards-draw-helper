import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const extDir = path.join(repoRoot, 'extension');
const distDir = path.join(repoRoot, 'dist');

const readText = filePath => fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n').trim();

const manifest = JSON.parse(readText(path.join(extDir, 'manifest.json')));
const motionJs = readText(path.join(extDir, 'motion-preference.js'));
const fastCss = readText(path.join(extDir, 'fast-motion.css'));
const drawHelperJs = readText(path.join(extDir, 'draw-helper.js'));

const matches = manifest.content_scripts?.[0]?.matches ?? ['https://100bcards.com/*'];
const matchLines = matches.map(pattern => `// @match        ${pattern}`).join('\n');

const output = [
  '// ==UserScript==',
  `// @name         ${manifest.name}`,
  '// @namespace    https://100bcards.com/',
  `// @version      ${manifest.version}`,
  `// @description  ${manifest.description}`,
  matchLines,
  '// @run-at       document-start',
  '// @sandbox      raw',
  '// @grant        none',
  '// @noframes',
  '// ==/UserScript==',
  '',
  '// Auto-generated from extension/ by `npm run pack`. Do not edit directly.',
  '',
  motionJs,
  '',
  '(() => {',
  "  'use strict';",
  '',
  '  function mountHelper() {',
  "    if (!document.getElementById('draw-helper-100b') && !document.getElementById('draw-helper-100b-style')) {",
  "      const style = document.createElement('style');",
  "      style.id = 'draw-helper-100b-style';",
  `      style.textContent = ${JSON.stringify(fastCss)};`,
  '      (document.head || document.documentElement).appendChild(style);',
  '    }',
  '',
  drawHelperJs,
  '  }',
  '',
  "  if (document.readyState === 'loading') {",
  "    document.addEventListener('DOMContentLoaded', mountHelper, { once: true });",
  '  } else {',
  '    mountHelper();',
  '  }',
  '})();',
  '',
].join('\n');

fs.mkdirSync(distDir, { recursive: true });
const outPath = path.join(distDir, `100bcards-draw-helper-v${manifest.version}.user.js`);
fs.writeFileSync(outPath, output, 'utf8');
console.log(`Built userscript: ${outPath} (${Buffer.byteLength(output, 'utf8')} bytes)`);
