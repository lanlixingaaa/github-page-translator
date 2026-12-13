# github-page-translator / v3 · 待人签收

基于冻结的 v2 增量交付。版本目录包含 `github-page-translator.user.js`、`README.md`、`SELF-TEST-REPORT.md` 和 `evidence/*.jsonl`。安装、验证、回退见同目录说明。三项暂定口径见 README，仍待用户确认。

## 【下一环】

- **给谁**：H（人），待接棒。
- **目标**：`F:\Workbench\artifacts\github-page-translator\v3\github-page-translator.user.js`，对照 `F:\Workbench\artifacts\github-page-translator\v3\SELF-TEST-REPORT.md`。
- **依据**：`F:\Workbench\.cherry\10-spec\github-page-translator.md`（v3.0-approved §2、§5 七场景）及 `F:\Workbench\.cherry\20-decision\2026-12-13-github-page-translator-整页翻译增量定稿与放行.md`。
- **动作**：安装后逐项复验，重点看日文渲染正文、源码与 Diff 复制、评审、菜单及还原。在已登录 Edge 打开真实私有首页、私有 `/blob/` 与 `/settings`，各停留至少 10 秒，确认 `private-guarded`、`outboundCount === 0`；划词并取消后再次核对。由 H 给出 PASS 或 BLOCK；BLOCK 附规格条款、复现与重审条件。
- **写入边界**：签收只写 `F:\Workbench\.cherry\30-review\accept\github-page-translator-v3-PASS.md` 或 `F:\Workbench\.cherry\30-review\accept\github-page-translator-v3-BLOCK.md`。
