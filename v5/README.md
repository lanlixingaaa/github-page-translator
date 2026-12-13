# GitHub Page Translator · v5

v5 的增量变化（相对已签收的 v4）：**私有 / 组织内部 / 无法判定公开性的页面默认开启自动翻译**，同时实施**持久化缓存隔离**——非公开页译文只留在运行期内存，绝不落盘。

## 在 Edge 使用

1. 在扩展管理页为 Tampermonkey 开启「允许用户脚本」。停用旧版和其他整页翻译，避免重复改写。
2. 从 Tampermonkey 管理面板的「实用工具」导入本目录 `github-page-translator.user.js`，确认安装；也可在新脚本编辑器中用完整文件替换模板并保存。
3. 刷新 `https://github.com/microsoft/vscode`（公开）或任一私有仓库页面。允许脚本访问 `edge.microsoft.com`。无需密钥。
4. 滚动阅读，展开下拉或弹窗后再看译文。右下角「译」打开面板；「暂停」保留当前译文，「还原原文」同时恢复文字和静态输入提示，「切换译文」恢复自动模式。选中散文后可点「翻译选文」并复制译文。

## 范围与数据（v5 隐私口径）

- **自动翻译默认开启**：公开页、私有仓库、组织内部受限页面、以及无法判定公开性的页面，均自动翻译可见散文与界面文本。
- **不自动翻译（保持原样）**：`/settings`、`/login`、`/sessions`、`/account`、`/notifications` 等账户与管理路由，以及仓库级 `/settings`、`/security`；表单输入框（`input` / `textarea` / `select`）、`type=password`、`contenteditable` 编辑器；代码块、diff、命令行、终端输出、分支名、Commit Hash、路径、URL、技术标识符、纯数字符号与已是中文的文本。
- **外发端点**：未命中词典与缓存的文本发送到 `https://edge.microsoft.com/translate/translatetext`（自动识别 → 简体中文）。该端点经核实为微软自有（TLS `O=Microsoft Corporation`、CNAME `ax-msedge.net`），非第三方中转；人已确认「选择相信微软，自动翻吧」。
- **缓存隔离（关键）**：
  - **公开页**（已确认 `repository_public=true` 且 `nwo` 匹配等公开自证）→ 译文写入 6,000 条 / 7 天持久化 LRU 缓存（`GM_setValue`），跨页复用；
  - **私有 / 非公开 / 无法判定公开性的页面** → 译文**只存运行期内存 `Map`**，页面关闭或刷新即失效，**绝不写入 `GM_setValue` / `localStorage` / `IndexedDB`**；重开同一私有页会重新请求翻译。
- **调试与可观测**：面板「调试与计数」与控制台 `[GPT-Translator]` 结构化日志如实展示 `outboundCount`（实际外发次数）、`hits` / `repeat`（当前页缓存命中次数）、`cacheMode`（`persistent` 公开持久 / `memory-only` 非公开仅内存）、`lastOutboundAt`、`blockedCount`（受保护路由拦截次数）。日志与调试区均不记录正文原文。
- **防限流**：每批不超过 35 段、5,000 字符；最多 2 路并发、起发间隔至少 500 ms、超时 15 秒；403 / 429 或连续两次超时进入至少 60 秒冷却（遵从更长的 `Retry-After`），失败保留原文。

以下仍为 **[暂定，待用户确认]**：英、日、韩、俄最小语种集；`https://github.com/vuejs-translations/docs-ja`、`docs-ko`、`docs-ru` 样本源。

## 回退

停用 v5，重新导入 `F:\Workbench\artifacts\github-page-translator\v4\github-page-translator.user.js`，刷新 GitHub 标签页。验收数据见 `SELF-TEST-REPORT.md` 与 `evidence/`。

## 【下一环】

H 按 `DELIVERY.md` 在已登录 Edge 复验并签收（重点：真实私有仓自动翻译生效、关页重开后缓存隔离、账户路由不翻译）。
