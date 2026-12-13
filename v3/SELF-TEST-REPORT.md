# github-page-translator v3 · X 自测

依据 `v3.0-approved` §5 七场景（派单称 §5.2）。Edge 159、Tampermonkey 5.5.1、无头隔离配置、未登录，Playwright 操作真实网页，浏览器原生翻译关闭。通过本机临时安装页装入用户脚本，实际翻译走 GM → Edge。`fixture:true` 为拦截导航生成的合成网页，`limits`/`scheduler` 另模拟 GM；没有把夹具当成真实 GitHub。`evidence/` 仅存 URL、结构统计、时间与状态，无正文、请求体或登录信息。

## 复现和读数

按 README 安装、直接打开下表网址；首页滚到 README，文档分屏向下滚动，Issue 滚至评论，PR 定位行内评论，页尾另取样。在控制台按 `[GPT-Translator]` 过滤，和右下角调试区比对。`elapsedMs` 是 DOMContentLoaded 到采样，含测试等待和滚动；`firstMs` 为正文区域首次文字改成含汉字的时间（有 `scroll` 时从滚动起），`proseMs` 只看原文长度超过 15 的段落。`uiMs` 从 DOMContentLoaded 算至导航或按钮首次出现改写，含扩展注入。`repeat` 统计同一文本节点以上次译文为原值再次改为不同中文的次数；`codeStable` 比较采样前后代码节点原文，`codeWrites` 观察含汉字写入。`consoleOutbound` 是日志里不同出站时间戳数。`translated` 代表本轮队列结束，不能代替逐句质量评价。

初测文件 `public/files/regions/languages/menus/review/controls/guards/scheduler.jsonl` 对应脚本 SHA-256 前缀 `cc8e5f69`。发现 `.highlight` 包住整张 Diff、分支选择器的 `aria-label` 包住整个对话框，后续缩小跳过范围，补充列表标题优先级，词典改成合并布局读取、直接写回。投递版 `9ae3b1d1` 的复测见下文；两轮统计独立。

## 七场景 · 初测定位与滚动覆盖

以下列为 `elapsedMs / outboundCount / state / repeat`，采样名可在同名 JSONL 中查找。

|项|真实 URL|采样|读数|
|---|---|---|---|
|1 首页|https://github.com/microsoft/vscode|public:home-end|35318 / 6 / translated / 0|
|1 再访|https://github.com/microsoft/vscode|public:again|11691 / 2 / translated / 0|
|2 日文|https://github.com/moeru-ai/airi/blob/main/docs/README.ja-JP.md|files:airi-end|130106 / 21 / translated / 0|
|2 源码|https://github.com/microsoft/vscode/blob/main/src/vs/base/common/strings.ts|files:ts-end|17395 / 3 / translated / 0|
|3 列表|https://github.com/microsoft/vscode/issues|public:issues-end|34650 / 6 / translated / 0|
|3 混合大小写|https://github.com/Microsoft/VSCode/issues|public:mixed|6452 / 1 / translated / 0|
|4 详情|https://github.com/microsoft/vscode/issues/1|public:detail-end|23981 / 4 / translated / 0|
|5 文件变更|https://github.com/microsoft/vscode/pull/353362/files|public:pr-end|17418 / 3 / translated / 0|
|6 搜索弹窗|https://github.com/microsoft/vscode|menus:search|35145 / 5 / translated / 0|
|6 筛选|https://github.com/microsoft/vscode/issues|menus:filter|29149 / 5 / translated / 0|
|7 设置|https://github.com/settings|public:settings → /login|12088 / 0 / private-guarded / 0|

1. 首页正文滚入后长段落 6372 ms，页尾累计正文 71、页脚 12 次中文改写；再访缓存命中 51，长段落 98 ms。`regions` 首页右侧中文标题 4 个。再访有新请求，和写回重触发是两个指标。
2. v2 对子页 `nwo` 逐字匹配、缺公开 meta 一律拒绝，扫描又整段排除 blob。v3 先否决冲突，再按合法 ASCII `owner/repo` 忽略大小写精确比对；缺 meta 子页要求归属当前仓的可见徽标或 JSON 正证。**本次真实 AIRI 有 meta**。滚动初测从仍含假名的 35 个段落降至 0，160 次日文节点改成含汉字且无假名的文本，31 个代码样本稳定；不以日文原有汉字充当翻译。TS 外围可见中文控件/链接 21，初始 1465 个代码样本稳定。两文件页未观察到页脚写回。
3. `regions` 有 8 个中文列表标题；列表滚动后侧栏 16、页脚 12 次写回。混合大小写子页正常放行。
4. Issue #1 有多条评论，滚动后正文计数 4 → 7，代码快照稳定。登录后回复表单未验证；输入值用夹具核对。
5. 初测真实 Diff 行稳定，但 `review.jsonl` 两条可见评审中文数为 0。仅用 PR 页面其他正文计数会误判，故单独复测 `.review-comment .comment-body`。
6. 初测搜索弹窗和 Filter 分别新增 13、15 次浮层写入，首次 Sort 点击超时。首页还原后检测到原文。`regions` 三页采样检查角标与可见按钮/导航的相交数。`controls` 夹具中 body 直属 dialog 展开前后请求数 1 → 2，非词典句出中文，输入值未变，提示已译；还原后提示与文字恢复，模拟 429 进入 `error-degraded`，未译评审保持原文。
7. 未登录 `/settings` 重定向 `/login`，使用保留 `/settings` 路径的夹具另测。真实登录态私有首页、私有文件与设置 **未验证：无登录态，交 H 终验**。按 DELIVERY 的停留与取消步骤执行。

### 语言与延迟

隐私默认、英日韩俄最小集、日韩俄样本均为 **[暂定，待用户确认]**。`languages.jsonl`：`https://github.com/vuejs-translations/docs-ja`、`https://github.com/vuejs-translations/docs-ko`、`https://github.com/vuejs-translations/docs-ru` 分别观测 17 / 22 / 16 次对应语种改成含汉字的正文，乱码 0；采样时依次为 `translating`、`error-degraded`、`translated`，不能据此声称全部成功。部分 UI 超过 200 ms，部分长段落超过 10000 ms，多个隔离浏览器同时实测有网络竞争；没有足够同条件独立冷启动样本证明 P50 ≤ 6500 ms、P95 ≤ 10000 ms。

## 投递版复测

`regression.jsonl` 与上表相同网址，按下表顺序直达，共用同一个隔离浏览器的脚本缓存。除设置外 UI 首次观测 43–130 ms。单独的 `inline` 测到 256 ms，故不宣称所有页面都达到 200 ms 目标。

|场景 / test|elapsedMs|outboundCount|state|repeat|观测|
|---|---:|---:|---|---:|---|
|1 home|20601|3|translated|0|正文 33，长段 6291 ms|
|1 again|12031|2|translated|0|命中 50，长段 459 ms|
|2 airi|12656|2|translated|0|日文改写 6，长段 6339 ms|
|2 ts|11904|2|translated|0|外围 UI 44，1465 个代码样本稳定|
|3 issues|17535|3|translated|0|正文 9，首次 6049 ms|
|3 mixed|6419|1|translated|0|命中 33，正文 18|
|4 detail|11804|2|translated|0|正文 4，长段 5543 ms|
|5 pr|17284|3|translated|0|评审 4，代码样本 248，改写 0|
|7 settings|12074|0|private-guarded|0|重定向 /login，日志出站 0|

- **2 全文滚动与源码**：`document:airi-end` 146415 / 24 / translated / 0，日文改写 160，仍含假名的段落 0，正文改写 220，代码快照一致、乱码 0。此轮长段 11787 ms。原始 `interactions:source-copy` 直接选中显示层失败；改测 GitHub 实际承载源文的 textarea，`targeted:source-selection` 11536 / 2 / translated / 0，DOM Range、逐行快照与 copy 事件选区均匹配。
- **5 评审**：`inline` 定位第一条，`interactions:expanded-review` 逐条滚入后 27672 / 4 / translated / 0，两条评审均含中文，评审写回 5，代码快照稳定；`diff-copy` 选区和 copy 事件匹配。测试拦截 copy 以免覆盖系统剪贴板，未验证跨程序粘贴及所有折叠行展开。
- **6 导航与浮层**：`hover:top-navigation` 25373 / 4 / translated / 0，展开后新增 17 次 UI、14 次链接改写；`hover` 32986 / 5 / translated / 0，检测到 1 个含中文的悬浮容器。`dropdowns` 的 Branch、Search、Filter 依次为 31233 / 5、38841 / 6、28136 / 5，均 translated、repeat 0，各新增 5、13、15 次浮层改写。首页还原 39999 / 6 / restored / 0，导航原文可见。`portal` 夹具验证静态提示、输入值、评审与代码，关闭→展开 1→2 次外发，15940 ms 还原成功，17820 ms 模拟 429 降级，外发仍 2。`regions` 三页相交数均为 0。**未验证**：Sort 按钮多次定位超时或缺失（`dropdowns/interactions/sorting/order`）；用户和新建菜单受未登录限制。
- **7 门卫**：`privacy` 夹具 `/Owner/Repo/blob/main/readme.md` 私有徽标停留 10659 ms、划词点取消后 11261 ms；`/settings` 夹具 10701 ms。均 private-guarded、repeat 0、blockedCount 1、outboundCount 0、lastOutboundAt null、consoleOutbound 0。Internal、私有 JSON、错仓、缺证、透明徽标均拦截；缺 meta 同仓 JSON 出中文（1 次请求），同仓可见徽标及混合大小写 meta 测试复用缓存出中文。日志交叉核对，不等同外部抓包。
- **调度**：`limits:schedule-end` 为 Edge 合成页模拟 GM。101 段分成 35 / 35 / 31，第一批首条为后插入的正文，峰值 2，起发间隔 503.6 / 658.5 ms，超时参数 15000 ms，隐藏和远端样本均未发送。

实测限于采样节点，未逐句核准译文、未覆盖所有布局、标签与分页组合。交付前扫描脚本、文档和 JSONL 中的常见凭据模式，命中 0。

## 【下一环】

H 按 `DELIVERY.md` 复验，尤其是已登录私有页、菜单及性能体验。
