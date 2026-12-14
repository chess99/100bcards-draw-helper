# 100B Cards 连抽助手隐私政策

更新于 2026 年 12 月 15 日。

100B Cards 连抽助手是由 chess99 发布的第三方浏览器扩展，内置《1000亿分之一》经典离线版。游戏在扩展自己的标签页中运行，不向其他网站注入脚本，不读取浏览历史。

## 扩展处理的数据

扩展在游戏页面读取界面状态和游戏存档，用于连抽、管理卡包和备份恢复。存档可能包括收藏卡片、等级、开包记录、卡包库存和用户在游戏中填写的姓名。面板位置、操作选项和连抽进度保存在扩展的本地存储或当前标签页会话中。

导出备份会在本机生成 JSON 文件。导入时，扩展只读取用户主动选择的备份文件，并在确认后恢复游戏进度。恢复前的本机进度会保存在扩展的本地数据库中，供用户回退。

## 浏览器同步

用户主动选择「上传本机到同步」并确认后，扩展会把当前游戏存档写入 Chrome 的扩展同步存储。Chrome 启用相应同步功能时，Google 会通过 Chrome 同步在同一账号的设备间传输和保存该备份。扩展开发者无法查看用户通过 Chrome 同步保存的备份，也没有运营接收游戏存档的服务器。 [Chrome 扩展存储说明](https://developer.chrome.com/docs/extensions/reference/api/storage)

扩展使用这些数据来提供上述功能，不出售数据，也不将其用于广告或分析。对从 Google API 收到的信息的使用遵守 Chrome Web Store 的有限使用要求。 [Chrome Web Store 用户数据政策](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)

## 管理数据

用户可以删除本机导出的备份文件。卸载扩展会移除扩展中的本机进度和恢复快照，建议先导出备份。旧网站和独立 HTML 文件中的存档与扩展分开保存。浏览器账号中的同步数据可以通过 Chrome 同步设置和 Google 账号的数据管理功能管理。 [Chrome 同步设置说明](https://support.google.com/chrome/answer/165139)

如有隐私问题，可在发布者的 GitHub 项目联系。 [100B Cards 连抽助手项目](https://github.com/chess99/100bcards-draw-helper) · [Chrome 网上应用店](https://chromewebstore.google.com/detail/ikikklokbpedclkokjddnggjhbccjfdj)
