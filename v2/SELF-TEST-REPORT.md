# github-page-translator v2 · X 自测 · 2026-12-13

依据 v1 BLOCK §四、v2.1-approved §2.2、§5。Edge 159（无头、隔离、未登录）+ Tampermonkey 5.5.1，Playwright 驱动。真实页由本机临时 HTTP 安装脚本后直连 GitHub，走真实 GM 和 Edge 翻译服务。未开启浏览器原生翻译。没有保存正文、请求体、登录信息。以下文件均在 `evidence/`。

## 定位与改动

1. **真实页复现**（`case-v1.jsonl`）：`https://github.com/Microsoft/VSCode` 返回 200，地址保留大小写，仓库元数据为 `microsoft/vscode`。`repository_public=true`，`prc-Label-Label-…` 位于页头且可见，匹配 18 个正文段落。v1 在检查徽标前就因 `names.some(v => v !== owner/repo)` 返回 false。滚动后 12508 ms 仍为 `private-guarded`，pending=false，外发、拦截、写入、词典与可视中文均 0。`allowed()` 在扫描前就截断，未到出站门卫；划词另走授权路径。v2 仅对严格两段式仓库首页按 ASCII 大小写等价比较，仍须可见 Public 与 true 同时成立，Private/Internal、私有载荷、元数据冲突优先否决。子页仍逐字匹配归属。
2. **对照**（`baseline.jsonl`、`revisit-v1.jsonl`）：小写 `microsoft/vscode` 在 1280 宽 v1 冷页可用，滚动后 5183 ms 出中文，外发 2；1536 宽再访命中 25、外发 0。Issues、PR、Releases 虽没有 Public 徽标，但均有 true 和匹配的 nwo，各外发 1。初版探针只数段落，不能用其子页 body=0 推断列表翻译失败。未证实选择器或 IntersectionObserver 普遍失效。**未复现人在原配置下小写首页完全无中文的情形**，不能断言人当时用的是大小写变体。
3. **晚渲染对照**（`guards-v1.jsonl`、`guards.jsonl`，合成 DOM、模拟 GM）：DOMContentLoaded 后才设置 Public，隐藏时两版均不发。仅改内联样式使其可见，v1 仍 guarded，因为未监听 style；v2 转 translated、1 次调用。v2 增加 style、aria-label、load、resize 复核与 400 ms 防抖上界，避免持续变更推迟扫描；可见性检查包含透明度。站点把同一文本节点改回原文时，清除该节点的已扫标志、复用同页任务；测试中文恢复，总调用仍 1。脚本自己的写入仍由 WeakMap 排除。此时序是夹具验证，不推断为用户现场。

## 真实页复测

`public.jsonl`、`combined.jsonl`。首页滚至第一个超过 50 字符的 README 段，子页直接打开。firstMs 为首页从滚动、子页从 DOMContentLoaded 至首次观测英文文本节点改为含汉字的时间；visibleHan 为末次采样与视口相交的含汉字段落或列表链接数。ui 为导航/按钮中词典目标词变更次数。repeat 统计同一节点以上次写回值为下一次改写来源的次数。首次耗时不是全页完成时间或分位数。

`real.jsonl` 第二轮与独立冷启动混合大小写对照（`combined.jsonl` 前三行）。下表 URL 前缀均为 `https://github.com/`。五行最终 state 均为 translated、blockedCount=0、repeat=0、lastStatus=200。

|路径|firstMs|outboundCount|ui|body|visibleHan|
|---|---:|---:|---:|---:|---:|
|microsoft/vscode|4848|2|14|19|1|
|Microsoft/VSCode|5552|2|14|19|1|
|microsoft/vscode/issues|5591|1|16|8|7|
|microsoft/vscode/pulls|6116|1|15|6|6|
|microsoft/vscode/releases|未观测|1|6|0|0|

`public.jsonl` 首轮小写首页 7199 ms 出中文，采样时仍 translating，Issues/PR 为 5609/6556 ms。两轮 Releases 无头徽标但未被误拦，有外发和 UI 写入，未观察到可视段落中文，不作为正文成功样本。

## 隐私与回归

`guards.jsonl`：从公开仓切到另一仓的旧元数据阶段及 Private/false 阶段，新路由均为 guarded、0 外发，模拟 GM 总计维持原来的 1，旧回调未改新正文。`privacy.jsonl` 用独立模拟 GM 检查 Private、Internal、false、缺徽标、缺 meta、私有 JSON、错仓、设置和 pending；均 private-guarded、当前路由外发 0。等待旧页首发后再切页，beforePending 与 pending 累计调用同为 1。

`combined.jsonl` 第四行起为拦截 HTML 的夹具、真实 Tampermonkey：Private 与 true 冲突，停留 10.5 秒、取消、Esc 均 private-guarded、outboundCount=0、lastOutboundAt=null；明确确认后才发合成选文 1 次，HTTP 200，出现复制按钮。`settings.jsonl` 匿名真实 /settings 跳转登录，10.5 秒零外发。英日韩俄固定八句五轮冷页用时 5428–6103 ms，再访 28 ms 零外发；还原核对一致、切回零增量，断网与 429 模拟均保原文并降级。

## 复跑与边界

在 `F:\Workbench\artifacts\github-page-translator\v2\evidence` 用 Python 3.12、Playwright、Edge 默认扩展目录中已有 Tampermonkey 的环境执行，使用独立临时配置。不要重定向覆盖证据。

```powershell
python -B -X utf8 check.py audit home issues pulls releases
python -B -X utf8 check.py combined '@Microsoft/VSCode'
python -B -X utf8 check.py guards
python -B -X utf8 check.py mock
python -B -X utf8 check.py settings
```

要对照旧版，另开 PowerShell 设置 `$env:COMPARE_V1='1'` 后执行 `audit '@Microsoft/VSCode'` 或 `guards`。首次并行安装中两次未打开安装确认页，改为等待扩展初始化后合并运行。v1 缺失的 UI 计时以 null 表示。调试读数不是扩展后台独立抓包。真实账号私仓、登录态页面及原用户配置留 H 复验。本轮聚焦退回项，未重跑完整跨页点击链及各语种真实仓库。

## 【下一环】

H 依据 `F:\Workbench\artifacts\github-page-translator\v2\DELIVERY.md` 在原环境重审，仅由 H 写入指定签收目录。
