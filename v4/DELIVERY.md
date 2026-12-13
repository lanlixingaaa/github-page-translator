# github-page-translator v4 · 待人签收

交付 `github-page-translator.user.js`（4.0.0）、`README.md`、`SELF-TEST-REPORT.md`、`evidence/*.jsonl` 和本交接件。回退：停用 v4，导入 `F:\Workbench\artifacts\github-page-translator\v3\github-page-translator.user.js` 后刷新。

## 【下一环】

- 给 H（人），目标 `F:\Workbench\artifacts\github-page-translator\v4\github-page-translator.user.js`，对照 `F:\Workbench\artifacts\github-page-translator\v4\SELF-TEST-REPORT.md`。
- 在原先出现故障的 Edge 配置只启用 v4，刷新 `https://github.com/microsoft/vscode`，展开调试区，滚至 README，核对中文、状态和计数。缓存命中时结合 hits、writes；冷页应有外发。按 §5 复验其余场景，尤其是已登录私有首页、私有文件及 `/settings`：各停留至少 10 秒，划词后取消，均须 `private-guarded` 且外发 0。
- 依据：H 本轮转述的 `F:\Workbench\.cherry\30-review\accept\github-page-translator-v3-BLOCK.md` 修复要求，以及 `F:\Workbench\.cherry\10-spec\github-page-translator.md` §2.2、§5。首页正向判据按本轮要求修正。
- 签收只写 `F:\Workbench\.cherry\30-review\accept\github-page-translator-v4-PASS.md` 或 `F:\Workbench\.cherry\30-review\accept\github-page-translator-v4-BLOCK.md`；如退回，请注明条款、复现步骤与重审条件。
