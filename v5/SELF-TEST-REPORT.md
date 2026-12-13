# v5 自测记录 · 2026-12-14

## 方法与载体

Playwright 驱动**真实 Microsoft Edge**（`channel="msedge"`，无头、独立临时配置、未登录），注入 **GM 替身**：
- `GM_getValue` / `GM_setValue` 由跨标签共享的持久存储（Python dict）模拟 Tampermonkey 持久化；
- 内存 `Map`（`memCache`）每页独立，新标签 = 新内存，用于验证「关页即失效」；
- `GM_xmlhttpRequest` 返回确定性中文译文并计数（不真正联网），以确定性验证门控、计数与缓存隔离。

真实页面仅用 `https://github.com/microsoft/vscode`（公开，无需登录）。**真实登录态私有仓在本隔离环境无 GitHub 账号，用合成夹具模拟**：私有仓夹具带 `repository_public=false` 元数据（触发 `allowPersistentCache()=false`）；账户路由夹具为 `/settings/profile`。真机私有仓由人 H 终验。

翻译端点回归：对 `https://edge.microsoft.com/translate/translatetext?to=zh-Hans&isEnterpriseClient=false` 直接 POST 样本（`Welcome to GitHub`、`This is a private repository`），HTTP 200，返回简体中文（`欢迎来到 GitHub`、`这是一个私有仓库`），端点仍正常。

## 场景结果（7/7 通过）

证据 `evidence/v5.jsonl`，含各场景计数。`repeat` 与 `hits` 同义（当前页缓存命中次数），已按派单口径在调试区/日志同时暴露。

| # | 场景 | 关键读数 | 结论 |
|---|---|---|---|
| 1 | 公开真实首页 `microsoft/vscode` | `outboundCount=1`、`repeat=0`、`cacheMode=persistent`、`writes=76`、含汉字段落 56 | 仍正常翻译、零回归 ✅ |
| 2 | 公开页同页重开 | `outboundCount=0`、`hits=4`、`repeat=4`、`gm_calls=0` | 命中持久缓存、零外发 ✅ |
| 3 | 私有页自动翻译 | `outboundCount=1`、`cacheMode=memory-only`、`store_keys=[]` | 自动翻生效、未落盘 ✅ |
| 4 | 私有页关页重开 | `outboundCount=1`、`hits=0`、`store_unchanged=true` | 不命中缓存、重新外发、持久存储无新增 ✅ |
| 5 | `/settings` 账户路由 | `outboundCount=0`、`blockedCount=1`、`state=private-guarded`、`chinese=0` | 不自动翻译 ✅ |
| 6 | 表单/编辑器 | `input`/`textarea`/`contenteditable` 原值不变；周边散文已翻（`chinese=2`） | 不翻 ✅ |
| 7 | 代码块与 diff | `<pre><code>` 与 diff 行原文保留；review 评论译为 `译文3`（`chinese=3`） | 代码/diff 保原文、评审散文翻 ✅ |

## 未验证项

- **真实登录态私有仓 / 组织内部页**：隔离环境无 GitHub 账号，用 `repository_public=false` 夹具模拟并注明。真实私有仓首页、`/blob/`、Issues/PR 的自动翻译与缓存隔离待人 H 终验。
- **多语种公开样本**（`vuejs-translations/docs-ja|ko|ru`）仍为 spec `[暂定，待用户确认]`，本回合未列入必测；公开页英文样本已覆盖。
- **手动划词确认弹窗**：路径保留（`go` 处理改为仅按 `page.open` 门控，受保护路由才弹窗），未做端到端模拟选词；逻辑改动极小、未影响自动路径（场景 1–7 已证）。

## 敏感词扫描

对交付目录全部文件扫描常见凭据格式、授权头、Cookie 赋值、私钥头、token 字面量，命中 0（见下）。

## 复跑

`python -u -B F:\Workbench\opencode\github-page-translator\v5\selftest_v5.py`（依赖本机 Edge 与 Python Playwright）。日志追加至 `opencode/github-page-translator/v5/evidence/v5.jsonl`，仅存统计与合成夹具公开路径，无正文原文。

## 【下一环】

H 按同目录 `DELIVERY.md` 复验并签收。
