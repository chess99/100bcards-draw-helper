import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';

const archive = new URL('../archive/original/', import.meta.url);
const game = new URL('../extension/game/', import.meta.url);
const html = readFileSync(new URL('index.html', archive), 'utf8');

// 只处理固定快照。脚本注释也含有 <script> 字样，不能按所有出现位置分割。
const start = html.indexOf('<script>');
const end = html.indexOf('</script>');
if (start < 0 || end <= start || html.includes('</script>', end + 9)) {
  throw new Error('归档脚本结构有变，请核对游戏入口');
}

let js = html.slice(start + 8, end);
function replaceSection(from, until, replacement) {
  const left = js.indexOf(from);
  const right = js.indexOf(until, left + from.length);
  if (left < 0 || right < 0) throw new Error('归档缺少预期片段 ' + from);
  js = js.slice(0, left) + replacement + js.slice(right);
}

replaceSection('document.title=tr(', ';', "document.title=tr('1000亿分之一')+' · '+(LANG==='en'?'Classic Offline':'经典离线版')");
replaceSection('const ABOUT_INFO=', 'function showAbout()', `const ABOUT_INFO={
  zh:{title:'经典离线版',body:[
    '<b>1000亿分之一</b> · 原作 神户小德（Shenhu Xiaode）',
    '基于 eric-thy 的社区归档，保留原版市场轮换和每日礼物上限。游戏内容与卡面归原作者所有。',
    '游戏进度保存在此扩展中。更换设备或卸载前，请在「存档管理」中备份。'
  ]},
  en:{title:'Classic Offline',body:[
    '<b>1 in 100 Billion</b> by Shenhu Xiaode',
    'Based on the community archive by eric-thy. Game content and artwork belong to the original creator.',
    'Progress is stored in this extension. Back up your save before switching devices or uninstalling.'
  ]}
};
`);
// 保留游戏原有存档图标，两个入口共用助手的预览、写入保护和回退流程。
replaceSection('let dataClearArmed=', '\npaintDataButton();', '');
new Script(js, { filename: 'game.js' });

const page = html.slice(0, start).replace('</head>', `<link rel="icon" href="../icons/48.png">
<link rel="stylesheet" href="../fast-motion.css">
</head>`) + `<script src="../motion-preference.js"></script>
<script src="game.js"></script>
<script src="../save-manager.js"></script>
<script src="../save-sync.js"></script>
<script src="../draw-helper.js"></script>` + html.slice(end + 9);

mkdirSync(game, { recursive: true });
writeFileSync(new URL('index.html', game), page);
writeFileSync(new URL('game.js', game), js);
copyFileSync(new URL('LICENSE', archive), new URL('LICENSE', game));
