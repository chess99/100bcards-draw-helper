# 100B Cards 连抽助手

在 [100B Cards](https://100bcards.com/) 连续开包，确认升级弹窗，领取等级宝箱和市场当前可领的卡包。

## 浏览器扩展

扩展适用于 Chrome 和 Edge。从 [GitHub Releases](https://github.com/chess99/100bcards-draw-helper/releases) 下载 `100bcards-draw-helper-v<版本>.zip` 并解压。开发时也可直接加载源码中的 [`extension/`](extension/) 目录。

1. 在浏览器打开 `chrome://extensions` 或 `edge://extensions`。
2. 打开「开发者模式」，点「加载已解压的扩展程序」，选择含有 `manifest.json` 的目录。
3. 刷新游戏主页，打开右下角的「连抽助手」。

如果曾从仓库根目录加载扩展，先在扩展管理页停用旧版，再选择 `extension/` 加载。

### 使用

- 开包上限填 `0` 会一直运行，填 `200` 会在开完 200 包后停下。一个卡包含多张卡时只计一包。
- 「简化动画」默认开启。开启后会启用原站的简化动画，缩短撕包、出卡和宝箱入库；取消勾选可恢复原版动画节奏。暂停或结束时同样恢复浏览器原有的动画偏好。
- 「姓名包用名」留空会跳过需要姓名的卡包。填写后，助手会用该名字确认游戏的姓名输入框。
- 卡包耗尽后，助手会留在市场领包；默认开启「自动刷新市场」，领完当前货架后无需等待 5 分钟或 15 分钟倒计时即可立即推进下一轮补货。关闭「自动刷新市场」后会恢复按原版倒计时等待。
- 面板底部的「立即刷新市场」可随时手动触发一轮市场补货；「发放」下拉框可直接向本地存档发放黄金名人包、超大稀有包、超稀有包、黄金包、等级宝箱或基础包（写入后自动刷新页面生效）。
- 页面刷新后，同一标签页会保留连抽进度。点「继续连抽」才会重新开包。切到后台期间等待，切回后继续。遇到需要你处理的其他游戏弹窗，关掉后助手继续运行。
- 用标题栏右侧的点状手柄拖动面板。按 `Alt+Shift+H` 切换面板显示，点标题栏的「−」也可隐藏。隐藏时连抽照常运行，拖动位置只在当次页面停留期间保留。

### 备份与恢复存档

打开「连抽助手」里的「存档」。打开存档管理时，正在运行的连抽会暂停。

1. 在旧设备点「导出备份」，把下载的 `.json` 文件带到新设备。文件包含完整的游戏进度，可在 Chrome、Edge 和油猴脚本之间迁移。
2. 在新设备点「导入备份」，核对图鉴张数、已开包数和等级。回到游戏主页并关闭其他游戏标签页后，可以确认恢复。恢复会覆盖本机进度并刷新游戏。
3. 恢复后，可在「查看恢复前备份」里取回覆盖前的本机存档。这份副本保存在当前浏览器的站点数据中。

Chrome 扩展还可手动「保存同步备份」。两台设备需使用同一 Chrome 账号、开启扩展同步，并安装同一 ID 的扩展。在旧设备保存后，到新设备点「查看同步备份」，核对进度并确认恢复。浏览器允许先保存到本机，待联网后再同步，可在新设备查看是否已到达。同步存储约有 100 KiB 的容量，超出时使用备份文件。 [Chrome 存储说明](https://developer.chrome.com/docs/extensions/reference/api/storage)

从早期的解压版升级时，扩展 ID 可能因本版固定 ID 而变化。若旧条目无法重载，可停用旧条目，再加载本版 `extension/` 目录。不同设备自行打包时，建议两边都用解压安装以取得相同 ID。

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

仓库在 [`extension/`](extension/) 维护共同源码，打包命令生成油猴脚本。连抽、存档文件和本机恢复共用代码，浏览器同步由扩展提供。

从 [GitHub Releases](https://github.com/chess99/100bcards-draw-helper/releases) 下载 `100bcards-draw-helper-v<版本>.user.js`，或在本地运行 `npm run build:userscript` 后去 `dist/` 取文件。

1. 首次安装时，在 Tampermonkey / Violentmonkey / Safari Userscripts 中新建脚本，粘贴生成的 `.user.js` 文件内容并保存。升级时，直接替换原「100B Cards 自动开包」条目的内容。如果列表中还有之前生成的「100B Cards 连抽助手」，先停用那个条目。
2. 刷新游戏主页，使用右下角的「连抽助手」面板。同一页面只运行浏览器扩展或油猴脚本其中一种，避免重复挂载。

## 维护

站点存档、抽卡和市场机制，以及代码入口和回归场景，见 [站点架构与连抽维护](docs/site-notes.md)。

### 打包

在仓库根目录执行 `npm run pack`。打包会校验版本和脚本语法，在 `dist/` 下生成浏览器扩展 ZIP 和 `.user.js`。同一个 ZIP 可用于解压安装，也可上传到 Chrome Web Store。

```powershell
npm run pack
```

### 发布

让 `package.json` 和 `extension/manifest.json` 的版本一致，将发布提交推送到 `main` 后，对该提交打 tag 并推送。例如，发布 `1.7.0` 时执行以下命令。

```powershell
git tag -a v1.7.0 -m "Release v1.7.0"
git push origin v1.7.0
```

推送 `v*` tag 后，[Release 工作流](.github/workflows/release.yml) 会再次核对版本，并把 ZIP 和油猴脚本上传到同名 GitHub Release。工作流使用自带的 `GITHUB_TOKEN`，签名私钥无需上传。
