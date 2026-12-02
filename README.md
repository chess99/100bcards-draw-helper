# 100B Cards 连抽助手

在 [100B Cards](https://100bcards.com/) 连续开包，确认升级弹窗，领取等级宝箱和市场当前可领的卡包。

## 浏览器扩展

扩展的安装目录是 [`extension/`](extension/)，适用于 Chrome 和 Edge。

1. 在浏览器打开 `chrome://extensions` 或 `edge://extensions`。
2. 打开「开发者模式」，点「加载已解压的扩展程序」，选择 `extension/` 目录。
3. 刷新游戏主页，打开右下角的「连抽助手」。

如果曾从仓库根目录加载扩展，先在扩展管理页停用旧版，再选择 `extension/` 加载。

### 使用

- 开包上限填 `0` 会一直运行，填 `200` 会在开完 200 包后停下。一个卡包含多张卡时只计一包。
- 「简化动画」默认开启。开启后会启用原站的简化动画，缩短撕包、出卡和宝箱入库；取消勾选可恢复原版动画节奏。暂停或结束时同样恢复浏览器原有的动画偏好。
- 「姓名包用名」留空会跳过需要姓名的卡包。填写后，助手会用该名字确认游戏的姓名输入框。
- 卡包耗尽后，助手会留在市场领包；默认开启「自动刷新市场」，领完当前货架后无需等待 5 分钟或 15 分钟倒计时即可立即推进下一轮补货。关闭「自动刷新市场」后会恢复按原版倒计时等待。
- 面板底部的「立即刷新市场」可随时手动触发一轮市场补货；「发放」下拉框可直接向本地存档发放黄金名人包、超大稀有包、超稀有包、黄金包、等级宝箱或基础包（写入后自动刷新页面生效）。
- 页面刷新后，同一标签页会恢复连抽任务。切到后台期间等待，切回后继续。遇到需要你处理的其他游戏弹窗，关掉后助手继续运行。

### 控制台全局接口

扩展和油猴脚本均会在页面全局挂载 `window.cards100b`，可在浏览器 DevTools Console 中直接调用：

```js
cards100b.refreshMarket()               // 推进 15 分钟偏移并立即刷新市场货架与基础包冷却
cards100b.addPacks('goldFamous:1', 10)  // 向存档发放 10 个黄金名人包并刷新页面
cards100b.addChests(10)                 // 向存档发放 10 个等级宝箱并刷新页面
cards100b.getSave()                     // 读取当前 localStorage 存档对象
```

常用卡包键名可见 `cards100b.PACKS`（`goldFamous`、`famous`、`gold`、`superRare`、`mega`、`rare`、`base`）。

## 油猴脚本

仓库只维护 [`extension/`](extension/) 这一份单一源码；油猴脚本通过打包命令由同一份源码自动生成，功能、面板 UI 与浏览器扩展完全一致。

执行 `npm run pack`（或 `npm run build:userscript`）后，会在 `dist/` 下产出 `dist/100bcards-draw-helper-v<版本>.user.js`：

1. 在 Tampermonkey / Violentmonkey / Safari Userscripts 中新建脚本，粘贴生成的 `.user.js` 文件内容并保存。
2. 刷新游戏主页，使用右下角的「连抽助手」面板。同一页面只运行浏览器扩展或油猴脚本其中一种，避免重复挂载。

## 维护

站点存档、抽卡和市场机制，以及代码入口和回归场景，见 [站点架构与连抽维护](docs/site-notes.md)。

### 打包

在仓库根目录执行以下命令，可校验语法并在 `dist/` 下同时产出当前版本的浏览器扩展安装包（`.zip`、`.crx`）和单文件油猴脚本（`.user.js`）：

```powershell
npm run pack
```

也可直接运行 `.\scripts\pack.ps1`，或仅用 `npm run build:userscript` 生成油猴脚本。若 `dist/100bcards-draw-helper.pem` 已存在，会自动复用私钥以保持扩展 ID 不变。
