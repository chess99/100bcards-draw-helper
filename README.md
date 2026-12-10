<p align="center">
  <img src="extension/icons/128.png" width="64" alt="100B Cards 连抽助手图标">
</p>

# 100B Cards 连抽助手

为 100B Cards 原站提供自动开包、自动领奖、快捷发包与跨设备存档备份恢复。

**原站 `100bcards.com` 已关停。** 本仓库保留了社区存档中的原版玩法。下载仓库后，直接用浏览器打开 `archive/original/index.html` 即可离线游玩。相关说明见 [原版存档](archive/original/README.md)。

[Chrome 网上应用店](https://chromewebstore.google.com/detail/ikikklokbpedclkokjddnggjhbccjfdj) · [GitHub Releases](https://github.com/chess99/100bcards-draw-helper/releases) · [隐私政策](docs/privacy.md)

## 效果预览

<p align="center">
  <img src="docs/images/preview-panel.jpg" width="245" alt="100B Cards 连抽助手完整面板预览">
  &nbsp;&nbsp;
  <img src="docs/images/preview-pill.jpg" width="245" alt="100B Cards 连抽助手悬浮胶囊预览">
  &nbsp;&nbsp;
  <img src="docs/images/preview-save.jpg" width="245" alt="100B Cards 连抽助手存档管理与云同步预览">
</p>

> 左：完整控制面板（状态灯、开包设置、快捷发包与存档入口）；中：收起后的悬浮胶囊，贴合 `100bcards.com` 竖屏布局、不遮挡撕包翻卡；右：存档管理与 Chrome 云同步（支持 `.json` 拖拽导入及二进制压缩同步）。

## 核心功能

- **全自动连抽流程**：自动撕包、翻完多张卡包、确认升级弹窗、领取等级宝箱及市场当前可领卡包；支持自定义开包上限与遇到 `UR` / `SSR` 自动暂停。
- **开包加速与零等待补货**：默认开启「简化动画」（接入原站 `prefers-reduced-motion` 分支并缩短过渡）和「自动刷新市场」（无需干等 5 分钟基础包或 15 分钟货架倒计时）；同时提供手动刷新与快捷发包/发宝箱预设。
- **三态悬浮窗与拖动记忆**：支持**完整面板 / 悬浮胶囊 / 隐藏（Toast 提示）**三种形态；整个标题栏与胶囊均可拖动，松手自动吸附最近屏幕象限并记忆位置，收起与展开按钮保持同一锚点不偏移。
- **跨设备存档迁移与同步**：支持本地 `.json` 导出与拖拽导入、恢复前防误覆盖对比（图鉴/开包/等级 Diff）、恢复前自动快照回退，以及 Chrome 账号跨设备同步（二进制紧凑编码支持约 12,000+ 张卡无损同步，超额自动切换透明「精选同步」）。

## 安装方式

以下安装方式适用于连抽助手。扩展和油猴脚本的自动加载仅匹配原站域名 `100bcards.com`。

### 1. Chrome 网上应用店（推荐）

前往 [100B Cards 连抽助手 · Chrome 网上应用店](https://chromewebstore.google.com/detail/ikikklokbpedclkokjddnggjhbccjfdj) 一键安装（同时兼容 Chrome 和 Edge）：

- 商店版使用固定扩展 ID `ikikklokbpedclkokjddnggjhbccjfdj`，在多台设备上安装并登录同一浏览器账号即可直接配合「浏览器账号同步」使用。
- 安装后刷新 `100bcards.com`，页面右下角会出现「连抽助手」面板；点击浏览器右上角扩展图标也可直接切换显隐。

### 2. 手动解压安装（离线 / 开发）

从 [GitHub Releases](https://github.com/chess99/100bcards-draw-helper/releases) 下载 `100bcards-draw-helper-v<版本>.zip` 并解压（开发调试也可直接使用仓库里的 [`extension/`](extension/) 目录）：

1. 在浏览器打开 `chrome://extensions` 或 `edge://extensions`。
2. 打开右上角「开发者模式」，点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的目录。
3. 刷新游戏页面即可使用。

> 解压安装版的固定扩展 ID 与 Chrome 网上应用店版不同；若两台设备间要使用 Chrome 账号同步，请确保两端采用同一种安装方式。

### 3. 油猴脚本（Tampermonkey / 移动端 Userscripts）

仓库以 [`extension/`](extension/) 作为唯一源码，打包时自动拼装为单文件油猴脚本（支持 Tampermonkey、Violentmonkey 及 iOS Safari Userscripts）。UI、连抽逻辑、市场加速和 `.json` 存档导入导出与扩展版完全一致（浏览器账号同步功能仅限扩展版提供）。

1. 从 [GitHub Releases](https://github.com/chess99/100bcards-draw-helper/releases) 下载 `100bcards-draw-helper-v<版本>.user.js`（或本地运行 `npm run build:userscript` 后在 `dist/` 获取）。
2. 在脚本管理器中新建脚本，粘贴文件全部内容并保存。
3. 刷新 `100bcards.com` 即可使用。同一页面请勿同时启用浏览器扩展和油猴脚本，避免重复挂载。

## 使用说明

- **开包上限**：填 `0` 为持续连抽，填正整数（如 `200`）会在开完对应包数后停下；多卡包按一包计数。
- **遇到稀有卡**：默认「UR 时暂停」，也可选「继续开包」或「SSR 及以上时暂停」。
- **姓名包用名**：留空会自动跳过需要填写姓名的卡包；填写后会自动确认姓名输入框。
- **简化动画**：默认开启，运行中可实时切换；暂停或结束连抽时自动恢复浏览器原有的动画偏好。
- **自动刷新市场 & 快捷发放**：默认开启「自动刷新市场」，领完货架后立刻推进下一轮补货；关闭后恢复按原版倒计时等待。面板底部提供「立即刷新市场」以及「发放」预设（黄金名人包、超大稀有包、超稀有包、黄金包、等级宝箱、基础包），写入存档后自动刷新生效。
- **刷新保留进度**：页面刷新后当前标签页会保留连抽进度并处于暂停态，点击「继续连抽」即可接着开包；切到后台标签页时暂停等待，切回后继续。

### 快捷键

| 按键 | 作用 | 说明 |
| --- | --- | --- |
| `Alt + H`（兼容 `Alt + Shift + H`） | 切换面板显隐 | 隐藏期间连抽照常运行，底部弹出 Toast 提示恢复方式；也可直接点扩展工具栏图标 |
| `Alt + S` | 开始 / 暂停连抽 | 在输入框内自动避让；隐藏态触发时会弹出 Toast 提示 |
| `Alt + R` | 立即刷新市场 | 在输入框内自动避让；隐藏态触发时会弹出 Toast 提示 |
| `方向键` / `Shift + 方向键` | 微调面板位置 | 聚焦标题栏或悬浮胶囊时每次移动 `16px` / `48px` 并记忆象限 |
| `Home` | 重置面板位置 | 聚焦标题栏或悬浮胶囊时按 `Home` 回到右下角默认位置 |
| `Esc` | 返回或关闭弹窗 | 存档弹窗预览页按 `Esc` 退回主菜单，再按关闭弹窗；也可点击背景遮罩关闭 |

## 备份、恢复与跨设备同步

点击面板标题栏右上角的存档图标即可打开「存档管理」（打开时若正在连抽会自动暂停）。

### 本地文件备份（`.json`）

1. 弹窗顶部实时展示**当前本机存档**摘要（图鉴张数、开包次数、等级）。
2. 点击「导出备份 (.json)」下载完整存档；在另一台设备或 Chrome / Edge / 油猴脚本之间迁移时，点击「导入备份文件」或**直接将 `.json` 文件拖入存档弹窗**。
3. 确认恢复前会并排对比新旧进度，并用红/绿标签标出**图鉴 / 开包 / 等级增减差值**；若目标进度低于当前会高亮危险提示。除开包结算与弹窗动画期间外，在主页、市场、图鉴或奖杯页均可直接恢复。
4. 每次确认恢复前，浏览器站点数据中都会自动保存一份覆盖前的本地快照，可在「上次恢复前快照」中随时回退。

### Chrome 账号同步

打开「存档管理」时会在后台自动检查同步状态，支持「上传本机到同步」和「从同步恢复」：

- 两台设备需登录同一 Chrome 账号、开启扩展同步，并安装同一扩展 ID（推荐使用同一商店版或同一解压安装方式）。
- Chrome 同步总配额约 `100 KiB`：扩展采用 `v2` 二进制位面紧凑打包与 Base91 编码，单档约 **12,000+ 张卡**以内可**完整无损同步**。
- 当完整存档超出 `100 KiB` 上限时，会自动切换为**精选同步**：保留所有历史名人卡、UR / SSR 稀有卡、手动收藏卡以及礼物 / 前世 / 改名卡的原始精确年龄、对应心愿和全部开包、等级、库存、保底、市场与奖杯进度，省略普通 N / R / SR 卡；上传和恢复前均会明确标出保留与省略张数及容量占用。如需 100% 完整迁移超大存档，请使用「导出备份 (.json)」。 [Chrome 存储配额说明](https://developer.chrome.com/docs/extensions/reference/api/storage)

## 控制台全局接口

扩展和油猴脚本均会在页面全局挂载 `window.cards100b`，可在 DevTools Console 中直接调用：

```js
cards100b.refreshMarket()               // 推进 15 分钟偏移并立即刷新市场货架与基础包冷却
cards100b.addPacks('goldFamous:1', 10)  // 向存档发放 10 个黄金名人包并刷新页面
cards100b.addChests(10)                 // 向存档发放 10 个等级宝箱并刷新页面
cards100b.getSave()                     // 读取当前 localStorage 存档对象
```

常用卡包键名可见 `cards100b.PACKS`（`goldFamous`、`famous`、`gold`、`superRare`、`mega`、`rare`、`base`）。

## 开发、打包与发布

站点架构、抽卡与存档实现细节见 [站点架构与连抽维护](docs/site-notes.md)，扩展数据处理说明见 [隐私政策](docs/privacy.md)。

### 本地校验与打包

在仓库根目录执行以下命令进行语法检查或全量打包，产物输出至 `dist/`：

```powershell
npm run check
npm run pack
```

| 产物 | 用途 |
| --- | --- |
| `dist/100bcards-draw-helper-v<版本>.zip` | Chrome / Edge 解压安装，包含固定开发扩展 ID |
| `dist/100bcards-draw-helper-v<版本>-chrome-web-store.zip` | 上传 Chrome 网上应用店（无 `key` 字段，由商店分配扩展 ID） |
| `dist/100bcards-draw-helper-v<版本>.user.js` | 单文件油猴脚本（也可单独运行 `npm run build:userscript` 生成） |

### 标签发布

确保 `package.json` 与 `extension/manifest.json` 版本号一致，推送到 `main` 后打 `v*` tag 并推送（如 `v1.9.1`）：

```powershell
git tag -a v1.9.1 -m "Release v1.9.1"
git push origin v1.9.1
```

[Release 工作流](.github/workflows/release.yml) 会校验 tag 版本，并自动将解压安装 ZIP 与油猴脚本上传至同名 GitHub Release；Chrome 网上应用店更新可上传本地生成的 `-chrome-web-store.zip`。

如果 tag 已推送但没有出现运行记录，在 GitHub 的 **Actions → Release → Run workflow** 中选择 `main`，填入已有 tag（如 `v1.9.1`）。工作流会从该 tag 对应的提交打包。
