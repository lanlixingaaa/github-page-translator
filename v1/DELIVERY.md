# github-page-translator v1 · X → H · 待接棒，未验收

规格 `v2.1-approved`，派单与规格无口径冲突。以网页阅读为准，按 Step 1–3 实现单源调度、公开性门卫、缓存与渐进回填、还原/暂停、手动选文和调试面板。

- 安装文件：`github-page-translator.user.js`，使用和回退见 `README.md`。
- 数据：`SELF-TEST-REPORT.md`、`evidence/check.py` 和脱敏 JSONL；实测范围及缺项以报告为准。
- 隐私默认、英日韩俄最小语种集、日韩俄样本 URL 均为 **[暂定，待用户确认]**。
- 回退：在 Tampermonkey 停用该脚本，刷新打开的 GitHub 页面。已投递版本不覆盖。

## 【下一环】

1. **给谁**：人（H）本人签收，S 代请点收。
2. **目标与依据**：核对 `F:\Workbench\artifacts\github-page-translator\v1\github-page-translator.user.js` 与 `F:\Workbench\artifacts\github-page-translator\v1\SELF-TEST-REPORT.md`。依据 `F:\Workbench\.cherry\10-spec\github-page-translator.md`（v2.1-approved）§2、§5 及 `F:\Workbench\.cherry\20-decision\2026-12-13-github-page-translator-Stage0裁决与正式放行.md`。
3. **动作**：在 Edge + Tampermonkey 按 §5.2 七步试用，判断语义与流畅度，确认三项暂定口径。必检第 7 步：已登录账号打开真实私有仓库，操作至少 10 秒，检查 `private-guarded`、`outboundCount === 0`；划词取消后仍为零；仅在主动确认后才可发送并显示译文。可用扩展后台 Network 交叉核对。
4. **写入边界**：仅 H 在 `F:\Workbench\.cherry\30-review\accept\` 写 `github-page-translator-v1-PASS.md` 或 `github-page-translator-v1-BLOCK.md`。若退回，注明规格条款、复现步骤与重审条件。
