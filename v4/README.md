# GitHub Page Translator · v4

首页和子页统一：先排除私有、管理路由和跨仓冲突，再接受 `repository_public=true` 与当前仓库 `repository_nwo`（忽略 ASCII 大小写）。无需显示 Public。没有 public 元数据时，须有当前仓库公开 JSON 或可见且归属匹配的 Public 徽标。无法解析的 JSON 块独立跳过。

## 在 Edge 使用

1. 在扩展管理页为 Tampermonkey 开启「允许用户脚本」。停用旧版和其他整页翻译，避免重复改写。
2. 从 Tampermonkey 管理面板的「实用工具」导入本目录 `github-page-translator.user.js`，确认安装；也可在新脚本编辑器中用完整文件替换模板并保存。
3. 刷新 `https://github.com/microsoft/vscode` 或 `https://github.com/moeru-ai/airi/blob/main/docs/README.ja-JP.md`。允许脚本访问 `edge.microsoft.com`。无需密钥。
4. 滚动阅读，展开下拉或弹窗后再看译文。右下角「译」打开面板；「暂停」保留当前译文，「还原原文」同时恢复文字和静态输入提示，「切换译文」恢复自动模式。选中散文后可点「翻译选文」并复制译文。

## 范围与数据

公开页面的可见散文和界面就地替换；源码、预格式化块、代码变更行、分支、路径、技术标识符、输入值和编辑区保留原文。命令与文件名依赖结构及文本特征识别。界面词典和缓存优先，正文先于外围，视口上下 200 px 外按滚动加载。「已译」指当前队列已处理，不表示所有折叠内容已翻译。新增内容会重新触发扫描。

未命中的公开文本会发送到 Microsoft Edge 翻译服务（自动识别 → 简体中文）。脚本存储用原文 SHA-256 作键，保存译文或无需改写标记，最多 6,000 项，原文不超过 2,000 字，7 天有效。调试区和控制台不输出正文。每批不超过 35 段、5,000 字符，最多 2 路、起发间隔至少 500 ms、超时 15 秒。403、429 或连续两次超时冷却至少 60 秒，遵从更长的 Retry-After，失败保留原文。

页面证据不全、切换中或出现私有信号时显示 `private-guarded`，自动外发关闭。手动划词确认仅在当前标签页、当前仓库或路由前缀有效，刷新失效。检查隐私时在「调试与计数」看 `outboundCount` 和 `lastOutboundAt`，取消风险提示应仍为 0 和 null。`blockedCount` 包括拒绝自动翻译的门卫判定。模拟 429 或本地故障后切回正常，等待冷却或刷新。

以下均为 **[暂定，待用户确认]**：非公开页默认策略；英、日、韩、俄最小集；`https://github.com/vuejs-translations/docs-ja`、`docs-ko`、`docs-ru` 样本。

## 回退

停用 v4，重新导入 `F:\Workbench\artifacts\github-page-translator\v3\github-page-translator.user.js`，刷新 GitHub 标签页。验收数据见 `SELF-TEST-REPORT.md` 与 `evidence/`。

## 【下一环】

H 按 `DELIVERY.md` 在已登录 Edge 复验并签收。
