<p align="center">
  <img src="extension/icons/128.png" width="64" alt="100B Cards 连抽助手图标">
</p>

# 100B Cards 连抽助手 · 经典离线版

点击浏览器工具栏的扩展图标，即可在独立标签页玩《1000亿分之一》。游戏和连抽助手都内置在扩展中，断网也能开包、收集卡片和管理本机存档。

游戏已打开时，点击图标会回到原来的标签页。在游戏页内再点一次，可隐藏或显示助手面板。关闭标签页后，进度保留在当前浏览器中。

[Chrome 网上应用店](https://chromewebstore.google.com/detail/ikikklokbpedclkokjddnggjhbccjfdj) · [GitHub Releases](https://github.com/chess99/100bcards-draw-helper/releases) · [隐私政策](docs/privacy.md)

## 效果预览

<p align="center">
  <img src="docs/images/preview-panel.jpg" width="245" alt="100B Cards 连抽助手完整面板预览">
  &nbsp;&nbsp;
  <img src="docs/images/preview-pill.jpg" width="245" alt="100B Cards 连抽助手悬浮胶囊预览">
  &nbsp;&nbsp;
  <img src="docs/images/preview-save.jpg" width="245" alt="100B Cards 连抽助手存档管理与云同步预览">
</p>

> 左：完整控制面板（状态灯、开包设置、快捷发包与存档入口）；中：收起后的悬浮胶囊，贴合游戏竖屏布局、不遮挡撕包翻卡；右：存档管理与 Chrome 云同步（支持 `.json` 拖拽导入及二进制压缩同步）。

## 核心功能

- **全自动连抽流程** 自动撕包、翻完多张卡包、确认升级弹窗、领取等级宝箱及市场当前可领卡包；支持自定义开包上限与遇到 `UR` / `SSR` 自动暂停。
- **开包加速与零等待补货** 默认开启「简化动画」（接入游戏的 `prefers-reduced-motion` 分支并缩短过渡）和「自动刷新市场」（无需干等 5 分钟基础包或 15 分钟货架倒计时）；同时提供手动刷新与快捷发包/发宝箱预设。
- **三态悬浮窗与拖动记忆** 支持**完整面板 / 悬浮胶囊 / 隐藏（Toast 提示）**三种形态；整个标题栏与胶囊均可拖动，松手自动吸附最近屏幕象限并记忆位置，收起与展开按钮保持同一锚点不偏移。
- **跨设备存档迁移与同步** 支持本地 `.json` 导出与拖拽导入、恢复前防误覆盖对比（图鉴/开包/等级 Diff）、恢复前自动快照回退，以及 Chrome 账号跨设备同步（二进制紧凑编码支持约 12,000+ 张卡无损同步，超额自动切换透明「精选同步」）。

## 安装方式

### Chrome 网上应用店

在 [Chrome 网上应用店](https://chromewebstore.google.com/detail/ikikklokbpedclkokjddnggjhbccjfdj) 查看版本。经典离线版需要 2.0.0 或更高版本，商店如仍显示 1.x，请使用下方的解压安装包。打开浏览器的扩展菜单，找到「100B Cards 连抽助手」，建议固定到工具栏。

### 手动安装（Chrome / Edge）

1. 从 [GitHub Releases](https://github.com/chess99/100bcards-draw-helper/releases) 下载 `100bcards-draw-helper-v<版本>.zip`，解压到准备长期保留的目录。
2. 打开 `chrome://extensions` 或 `edge://extensions`，开启「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的目录。

### 从旧版迁移

游戏进度与原网站、独立 HTML 文件分开保存。首次进入时，点击游戏左下角的文件图标或助手标题栏的存档图标，导入助手备份、社区归档导出的 JSON 或原始游戏存档。此前通过同一扩展 ID 上传过存档，也可选择「从同步恢复」。

商店版和解压版的扩展 ID 不同。切换安装方式或卸载前，请导出 JSON 备份。浏览器中仅存于旧网站的进度不会自动转入扩展。

## 使用说明

- **开包上限** 填 `0` 为持续连抽，填正整数（如 `200`）会在开完对应包数后停下；多卡包按一包计数。
- **遇到稀有卡** 默认「UR 时暂停」，也可选「继续开包」或「SSR 及以上时暂停」。
- **姓名包用名** 留空会自动跳过需要填写姓名的卡包；填写后会自动确认姓名输入框。
- **简化动画** 默认开启，运行中可实时切换；暂停或结束连抽时自动恢复浏览器原有的动画偏好。
- **自动刷新市场 & 快捷发放** 默认开启「自动刷新市场」，领完货架后立刻推进下一轮补货；关闭后恢复按原版倒计时等待。面板底部提供「立即刷新市场」以及「发放」预设（黄金名人包、超大稀有包、超稀有包、黄金包、等级宝箱、基础包），写入存档后自动刷新生效。
- **刷新保留进度** 页面刷新后当前标签页会保留连抽进度并处于暂停态，点击「继续连抽」即可接着开包；切到后台标签页时暂停等待，切回后继续。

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
2. 点击「导出备份 (.json)」下载完整存档；跨设备或浏览器迁移时，点击「导入备份文件」或**直接将 `.json` 文件拖入存档弹窗**。
3. 确认恢复前会并排对比新旧进度，并用红/绿标签标出**图鉴 / 开包 / 等级增减差值**；若目标进度低于当前会高亮危险提示。除开包结算与弹窗动画期间外，在主页、市场、图鉴或奖杯页均可直接恢复。
4. 每次确认恢复前，扩展本地存储中都会自动保存一份覆盖前的本地快照，可在「上次恢复前快照」中随时回退。

### Chrome 账号同步

打开「存档管理」时会在后台自动检查同步状态，支持「上传本机到同步」和「从同步恢复」：

- 两台设备需登录同一 Chrome 账号、开启扩展同步，并安装同一扩展 ID（推荐使用同一商店版或同一解压安装方式）。
- Chrome 同步总配额约 `100 KiB`：扩展采用 `v2` 二进制位面紧凑打包与 Base91 编码，单档约 **12,000+ 张卡**以内可**完整无损同步**。
- 当完整存档超出 `100 KiB` 上限时，会自动切换为**精选同步**，保留所有历史名人卡、UR / SSR 稀有卡、手动收藏卡以及礼物 / 前世 / 改名卡的原始精确年龄、对应心愿和全部开包、等级、库存、保底、市场与奖杯进度，省略普通 N / R / SR 卡；上传和恢复前均会明确标出保留与省略张数及容量占用。如需 100% 完整迁移超大存档，请使用「导出备份 (.json)」。 [Chrome 存储配额说明](https://developer.chrome.com/docs/extensions/reference/api/storage)

## 控制台全局接口

游戏页面会挂载 `window.cards100b`，可在 DevTools Console 中直接调用：

```js
cards100b.refreshMarket()               // 推进 15 分钟偏移并立即刷新市场货架与基础包冷却
cards100b.addPacks('goldFamous:1', 10)  // 向存档发放 10 个黄金名人包并刷新页面
cards100b.addChests(10)                 // 向存档发放 10 个等级宝箱并刷新页面
cards100b.getSave()                     // 读取当前 localStorage 存档对象
```

常用卡包键名可见 `cards100b.PACKS`（`goldFamous`、`famous`、`gold`、`superRare`、`mega`、`rare`、`base`）。

## 来源与许可

本项目是社区维护的经典离线版。游戏原作来自神户小德（Shenhu Xiaode）的 `100bcards.com`，游戏内容、人物资料、文案和卡面等相关权利归原权利人所有。内置页面基于 [eric-thy/100bcards 的 original 快照](archive/original/README.md)，保留市场轮换和每日礼物上限。社区代码的 [MIT 许可](archive/original/LICENSE) 不涵盖游戏素材。

## 开发与发布

使用 Node.js 24，Windows 使用系统自带的 tar.exe，macOS 和 Linux 使用 zip。无需安装 npm 依赖。

```sh
npm run build
npm run check
npm run pack
```

`npm run build` 根据只读归档生成 `extension/game/`。开发时先构建，再从浏览器加载 [extension/](extension/) 目录。更新归档或生成脚本后需重新构建并重新加载扩展。详见 [游戏架构与连抽维护](docs/site-notes.md)。

`npm run pack` 包含检查及构建，输出两份 ZIP。

| 文件 | 用途 |
| --- | --- |
| `dist/100bcards-draw-helper-v<版本>.zip` | 解压安装，保留固定开发扩展 ID |
| `dist/100bcards-draw-helper-v<版本>-chrome-web-store.zip` | 更新 Chrome 网上应用店的现有条目，不含开发版 key |

确保 `package.json` 与 `extension/manifest.json` 版本一致。推送对应的 `v*` 标签后，[Release 工作流](.github/workflows/release.yml) 会校验版本并发布解压安装包。如需补跑，可在 Actions → Release → Run workflow 中指定已有标签。

旧版油猴脚本仍可通过 `npm run build:userscript` 单独生成，仅适用于原站，不包含离线游戏。
