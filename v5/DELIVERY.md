# github-page-translator v5 · 待人签收

交付 `github-page-translator.user.js`（5.0.0）、`README.md`、`SELF-TEST-REPORT.md`、`evidence/v5.jsonl` 和本交接件。回退：停用 v5，导入 `F:\Workbench\artifacts\github-page-translator\v4\github-page-translator.user.js` 后刷新。

## 改了什么（增量，基于已 PASS 的 v4）

1. **隐私默认反转**：私有 / 组织内部 / 无法判定公开性的页面自动翻译默认开启。原 `publicPage()` 逻辑精准复用为 `allowPersistentCache()`（只决定是否允许写持久缓存）；新增 `blockedRoute()` 作为唯一「不自动翻译」拦截（账户与管理路由）。
2. **账户路由不自动翻译**（派单覆盖 spec §2.2.1/§2.4）：`/settings`、`/login`、`/sessions`、`/account`、`/notifications` 及仓库级 `/settings`、`/security` 一律保持原样；表单输入、`type=password`、`contenteditable` 不翻。
3. **持久化缓存隔离**：公开页写 `GM_setValue` 持久 LRU（6000/7 天）；私有/不确定页只写运行期内存 `Map`（`memCache`），关页即失效。持久缓存读写均以 `page.cacheMode === 'persistent'` 为门卫。
4. **可观测**：`cacheMode`（`persistent`/`memory-only`）与 `repeat`（= 当前页缓存命中 `hits`）入调试区与控制台日志；`outboundCount`/`blockedCount` 保留；`private-guarded` 状态保留但语义改为「受保护页面 · 不自动翻译」。

## 验证

`SELF-TEST-REPORT.md` 与 `evidence/v5.jsonl` 记录：真实 Edge（msedge 通道）+ GM 替身 + 真实 `github.com/microsoft/vscode` 及合成夹具（私有仓、`/settings`、表单、代码块/diff）。真实登录态私有仓在本隔离环境无账号，用合成夹具（`repository_public=false` 元数据）模拟并在报告注明，待人终验。

## 【下一环】

- 给 **H（人）**，目标 `F:\Workbench\artifacts\github-page-translator\v5\github-page-translator.user.js`，对照 `SELF-TEST-REPORT.md`。
- 在已登录 Edge 只启用 v5，复验：① 真实私有仓首页/`/blob/` 停留后自动翻译生效、调试区 `cacheMode=memory-only`、`outboundCount>0`；② 关闭该私有页标签再重开，确认译文不命中缓存（重新外发、`outboundCount` 再增）且 `GM_setValue` 无新增；③ `/settings`、`/login` 等账户路由不翻译；④ 公开仓 `microsoft/vscode` 仍正常翻译、返回再访命中持久缓存（零外发）。
- 依据：`.cherry/10-spec/github-page-translator.md`（v4.0-approved）、`.cherry/20-decision/2026-12-14-github-page-translator-v5隐私默认反转与缓存隔离.md`，及派单中「账户与管理路由一律不自动翻译」的覆盖条款。
- 签收只写 `F:\Workbench\.cherry\30-review\accept\github-page-translator-v5-PASS.md` 或 `...-v5-BLOCK.md`；如退回，请注明条款、复现步骤与重审条件。
