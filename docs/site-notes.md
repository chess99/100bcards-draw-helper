# 100B Cards 站点架构与连抽维护

本文适用于维护本仓库的浏览器扩展和油猴脚本。站点行为以 2026 年 12 月 2 日取得的公开首页为准。站点改版后，先核对页面结构和可交互状态，再调整助手。

## 页面和存档

- 首页把主要游戏逻辑和名人数据嵌在 HTML 的 JavaScript 里。开包、出卡、稀有度计算、市场和等级结算都在浏览器中运行。调查时未发现为这些操作单独请求游戏接口。 [首页](https://100bcards.com/)
- 游戏通过 `localStorage` 保存图鉴、开包次数、卡包库存、等级和市场领取进度。同一浏览器配置刷新后会恢复存档。换设备或浏览器配置会使用各自的存档，清除站点数据会清除本地进度。 [隐私政策](https://100bcards.com/privacy) · [使用条款](https://100bcards.com/terms)
- 图鉴的分享和首页的「礼物」按单张卡工作。当前版本每天最多领 3 张分享卡，整份图鉴没有导入或导出入口。 [首页](https://100bcards.com/)

## 存档备份与恢复

- [save-manager.js](../extension/save-manager.js) 定义 `100bcards-save` v1 文件格式和共用弹窗界面：打开即实时展示本机存档摘要、支持本地 `.json` 导出与拖拽导入、恢复前展示图鉴/开包/等级差值（含回退危险提示），并在主页、市场、图鉴或奖杯页（非开包结算与弹窗动画期间）均可直接恢复。文件按当前站点格式保留整个存档，包括 `pending`、`parked` 和未知字段。
- 游戏页持有同源共享 Web Lock。确认恢复时，页面申请独占锁，核对当前存档仍与预览一致，将覆盖前的原始值写入 IndexedDB，再通过游戏页面中的原生存储方法写入存档。刷新前拦截游戏旧状态的写入。使用恢复前快照时沿用同一流程。
- [save-sync.js](../extension/save-sync.js) 由扩展隔离世界加载（油猴打包时传 `cards100bSync = null`，仅保留文件备份和本机恢复）。同步存储只保留一个手动备份，采用 `v2` 二进制位面紧凑打包（每张 `id:age` 占 6 字节，收藏/礼物/心愿使用 LEB128 varint 索引）+ gzip + JSON 安全 Base91 编码，分片带备份 ID 并校验每片 ID 与整体 SHA-256，写入前主动 `storage.remove` 清理多余分片以回收配额，同时向后兼容读取旧版 `v1` Base64 gzipped JSON。
- 超额精选降级：当完整档超出 Chrome 100 KiB 同步配额时，通过 [motion-preference.js](../extension/motion-preference.js) 被动捕获游戏 `trophyMemo` 的 `{ tier, hist }` 精确分类结果（`SAVE_REQUEST` 的 `classify` 动作），自动构建并预览「精选同步」——保留所有历史名人、UR/SSR 稀有卡、手动收藏及礼物/前世/改名卡的原始精确年龄、心愿和全部非卡片进度，省略普通 N/R/SR 卡，并在上传与恢复预览中明确显示保留与省略数量。
- 扩展 ID 说明：Chrome 网上应用店发布版 ID 为 `ikikklokbpedclkokjddnggjhbccjfdj`（上传包 `-chrome-web-store.zip` 已移除 `manifest.json` 中的 `key`）；仓库与解压安装 ZIP 中的 `key` 对应开发/离线解压版的独立固定 ID。跨设备使用浏览器同步时需在两端保持相同安装渠道。
- 回归时用独立游戏配置验证文件往返、取消及确认覆盖、撤销、两个同时打开的游戏标签页和无存档的新设备。检查同步时用同一账号和扩展 ID 的两台设备，测试离线写入、目标端尚未收到备份、超额触发精选同步与手动恢复。

## 人物和稀有度

- `HISTORICAL_ROWS_ALL` 是内置历史人物表，原始表有 2,000 条。排除未进入卡池的记录，再计入单独添加的人物后，按整卡稀有度统计为 UR 111 人、SSR 1,238 人、SR 579 人、R 54 人。
- 档位从低到高是 N、R、SR、SSR、UR。整卡档位看卡片右上角或图鉴筛选。历史人物由游戏给出的成就档位决定整卡稀有度，普通人物根据生成的属性和天赋等计算，名气是卡片的一项属性。
- 普通人物按人物编号和年龄在本地生成，游戏无需预载整个虚拟人口名单。同一个人在不同年龄可以成为不同的收藏条目。名人包也会在选出人物后从其可抽年龄区间中取样。

## 开包和领奖

| 场景 | 页面信号 | 需要处理的状态 |
| --- | --- | --- |
| 开包 | `#homeView`、`#pouch`、`#stage` | 卡包可能正在撕开或切换。库存为空时，舞台有 `no-packs` 类。 |
| 翻下一张或下一包 | `#resultView`、`#againButton`、`#resultProgress` | 一包可以展示多张卡。按钮在出卡和翻卡动画结束后可用。已开包数读 `#homeCount strong`。 |
| 升级和宝箱 | `#levelDialogOk`、`#levelChest` | 回到主页后经验才可能结算并弹出升级窗口。确认后领取宝箱，等宝箱动画完成再开下一包。 |
| 市场 | `#marketButton`、`#marketView`、`#baseTimer`、`#marketTimer` | 市场在 2 级开放。按可用按钮领取，基础包距上次领取满 5 分钟后补货，货架在每刻钟补货。市场页会自行更新倒计时和按钮状态。 |
| 姓名包 | `#dialog` 中的 `#pastInput` | 前世包和同名包需要姓名。手动关掉弹窗后，再点这类包还会要求输入。 |
| 原站基础包连抽 | `#baseBatchButton` | 20 级解锁，只有当前选择基础包且有库存时可用。 |

典型回归场景是从新存档开完第 10 包。库存先变空，经验随后结算，市场随升级开放。看到 `no-packs` 就结束任务会漏掉升级弹窗、宝箱和后续补包。

## 仓库入口

- 仓库采用单一源码架构，唯一源码位于 `extension/` 目录（[manifest.json](../extension/manifest.json)、[background.js](../extension/background.js)、[motion-preference.js](../extension/motion-preference.js)、[fast-motion.css](../extension/fast-motion.css)、[save-manager.js](../extension/save-manager.js)、[save-sync.js](../extension/save-sync.js)、[draw-helper.js](../extension/draw-helper.js)）。
- 扩展主流程在 [draw-helper.js](../extension/draw-helper.js) 的 `step`、`stepHome`、`stepResult` 和 `stepMarket`。扩展以游戏显示的开包总数计算任务进度，将连抽任务保存在同一标签页的 `sessionStorage`；刷新后任务以暂停状态恢复，等用户手动继续。UI 形态（`collapsed`）与按象限锚定的拖动位置保存在 `localStorage['100bcards-draw-helper:ui:v2']`，与游戏存档完全隔离；切换展开/收起时通过按钮中心对齐修正锚点偏移，确保收起和展开按钮位置不漂移；[background.js](../extension/background.js) 支持点击扩展图标切换面板显隐或直达站点。
- [motion-preference.js](../extension/motion-preference.js) 在页面启动时接入 `prefers-reduced-motion`，配合 [fast-motion.css](../extension/fast-motion.css) 缩短页面动画。同时在 `MAIN` 世界劫持 `Date.now`（仅对市场冷却与货架槽位生效，页面动画使用 `performance.now()`、日历/时段奖杯使用 `new Date()`）、捕获 `tickMarket`/`updateMarketDot` 定时器以实现同步刷新，并暴露 `window.cards100b`（`refreshMarket`、`addPacks`、`addChests`、`resetMarket`、`getSave`、`PACKS`）。入口处通过 `if (window.cards100b) return;` 防止扩展与油猴脚本重复挂载。
- 写入保护：由于偏移 `Date.now()` 后领取免费基础包会把偏移后的时间戳写入 `save.market.baseAt`，`Storage.prototype.setItem` 钩子会在序列化写入 `localStorage['human-archive-pixel-2']` 时将大于真实时间的 `market.baseAt` 按 `Math.max(0, Math.min(realNow, baseAt - timeOffsetMs))` 换算回真实时间，既保持冷却剩余时间一致又避免停用脚本或刷新后被锁死在未来；执行快捷发包并调用 `location.reload()` 时还会锁定游戏后续对存档的写入（`reloadingForSaveEdit`），防止刷新瞬间被游戏旧定时器覆盖。
- 油猴脚本产物不再单独手写维护，而是通过 [build-userscript.mjs](../scripts/build-userscript.mjs) 与 [pack.ps1](../scripts/pack.ps1) 从 `extension/` 自动拼装为单文件 `dist/100bcards-draw-helper-v<版本>.user.js`（`@run-at document-start` 注入 `motion-preference.js`，并在 `DOMContentLoaded` 注入 `fast-motion.css` 样式与 `draw-helper.js`）。同一页面只启用扩展或油猴脚本其中一种。

## 重新核对站点

在 PowerShell 下载当前首页，并用 `rg -o` 定位到标记。首页内嵌字体和数据，部分源码行很长，搜索时只输出匹配文本。

```powershell
$siteSource = Join-Path ([IO.Path]::GetTempPath()) '100bcards-home.html'
curl.exe -fsSL --compressed --max-time 120 -o $siteSource https://100bcards.com/
rg -n -o 'HISTORICAL_ROWS_ALL|CARD_SCORE_THRESHOLDS|localStorage|prefers-reduced-motion|homeCount|resultProgress|levelDialogOk|marketTimer' $siteSource
```

扩展 1.1.0 已在独立 Chrome 配置中用首页副本验证 20 包连抽，覆盖升级确认、宝箱领取和市场补包。另用模拟页面验证了 200 包上限，覆盖市场缺货、页面刷新后续跑，以及多卡包在 UR 处暂停再继续。这两项浏览器验证针对扩展。

改动后，可先在仓库根目录执行语法检查，再用 `npm run pack` 生成扩展包与单文件油猴脚本并复测开包、翻完多卡包、升级后补包和市场刷新。

```powershell
npm run check
npm run pack
```
