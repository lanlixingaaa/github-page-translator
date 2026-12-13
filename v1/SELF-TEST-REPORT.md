# X 自测 · github-page-translator v1 · 2026-12-13

依据 v2.1-approved §5。此处记录测量，不代 H 签收。隐私默认、最小语种集（英日韩俄）及日韩俄样本 URL 均为 **[暂定，待用户确认]**。

## §5.1 环境与复跑

Windows、本机 Edge 159.0.4402.55（未独立核验是否最新稳定版）、Tampermonkey 5.5.1、Python 3.12、Playwright 1.43.0。无头、未登录、单独浏览器配置，临时目录 `F:\Workbench\opencode\_scratch\github-page-translator\`。脚本 SHA-256 `7ad9ee0a292badbcd3a66f9ba221355a3c647e70b8d6a35bf2697ff0ccd95653`。

以下为实测命令，复跑在交付目录的 `evidence` 下执行，不重定向覆盖证据。需 Edge 默认扩展目录中已有同版 Tampermonkey。`live`、`bench`、`fixture` 在独立配置内通过本机临时 HTTP 服务安装脚本；前两者访问真实 GitHub；`fixture` 拦截 GitHub HTML 为离线样本，翻译仍走真实匿名 GM。`mock`、`guards` 使用 Edge 网页环境注入同一脚本，以可计数回调替代 GM，无真实翻译。以各次独立文档为统计单位，不把并行测试配置合并为一个调度器。

```powershell
cd F:\Workbench\artifacts\github-page-translator\v1\evidence
python -B -X utf8 check.py live
python -B -X utf8 check.py bench
python -B -X utf8 check.py fixture
python -B -X utf8 check.py mock
python -B -X utf8 check.py guards
python -B -X utf8 check.py controls
python -B -X utf8 check.py cool
```

`writes` 包括词典、缓存和正文，非接口条数。`hits` 按唯一文本计。`lastStatus` 是最近一次回调状态，非整页质量判定。`kept` 是未通过结果校验而原样保留的段数。调试区只读计数为采样时的当前文档/路由值。日志不含页面原文。

## §5.2.1 安装

隔离配置开启允许用户脚本，在 Tampermonkey 安装页点 Install，未配置密钥。vscode 首页 HTTP 200，出现控制入口并读到计数。Playwright 自带 Node `--check` 语法检查无报错。

## §5.2.2 首屏、缓存、渐进回填与防破坏

**固定首屏、真实接口**（`fixture-v1.jsonl`）：HTML 末尾记时，至词典按钮出现中文、八句全部出现汉字且无替换符分别计时。每轮更换句尾编号，冷缓存各一批，5 次全屏耗时 5450.2、5406.4、5397.4、8478.6、5405.9 ms。最近秩 **P50 5406.4 ms / P95 8478.6 ms**，UI 24.8–56.7 ms；重开同一份第 5 页，8 条命中，39.3 ms，外发 0。该小样本在目标内，不能外推为真实站点的分位数。

**实际 vscode 页面**（`readme-v1.jsonl`）：DOMContentLoaded 起计 UI 127.9 / 41.6 ms；等入口出现约 2.5 秒后滚动至 README 可见段，从滚动到观察到首个段落汉字变更，冷 3854.2 ms，再访 4352.2 ms。再访命中 16 段但整页另有 1 次外发，该轮未达到整页零外发与 200 ms 体验目标。计时含站点渲染，未把未命中请求认定为缓存命中耗时。

**复测**（`revisit-v1.jsonl`，当前 `bench` 命令，滚动前等 4.7 秒并增加第三访）：冷页首段 2841.2 ms，三次 UI 均在 99 ms 内。第二访已命中 24 段、另有 1 次调用；第三访命中 25 段、0 调用。后两次滚动后均未观察到新的 README 段落汉字变更，`first` 缺测，不计作 0 ms。冷页记录到一项 163 ms 长任务，未能归因。真实站点热读不稳定，未证实稳定达到目标。

调度证据 `mock-v1.jsonl`：50 个进视口节点含 5 个相同节点，去重后 46 段分 20 / 20 / 6；峰值并发 2，起发间隔 502.3、502.1 ms。第一批已写回时仍为 `translating`，完成后 51 次写入（含一处词典）；屏外节点保持原文，滚动后增加 1 次请求并写回。长段三批 5000 / 5000 / 359 字符，间隔 501.5、500.8 ms，超时参数均 15000 ms。

`guards-v1.jsonl`：预填 3000 条再插入，容量仍为 3000，最老键淘汰；同哈希 6 天命中且零调用，8 天失效重发。右下角与固定 Comment 按钮矩形无重叠。不同分辨率及所有真实提交控件避让、肉眼滚动流畅度未验证，需 H 实机试用。

## §5.2.3 同文档路由

`route-v1.jsonl`：首页 → Issues → Issue 详情 → Pull requests → Releases。四次 `same=true`，对应 `turbo:load` 次数 1、0、1、0。五页外发分别 2、1、2、1、1，写回 96、24、36、17、24 次，采样均为 `translated`，上次写入值又被当作源的 `repeat` 均为 0。最后一步未定位到原生入口，注入同源链接并点击，未刷新，真实 Releases 内容回填；从 PR 列表原生入口点击未验证。PR 详情、Discussions 的真实站点覆盖未单列实测。

`guards-v1.jsonl`：保留旧 DOM 时，popstate 与绕过 Hook 的地址变更均进入 pending，计数为 0；替换 main 内容后分别发起 1 次并回填。`mock-v1.jsonl`：replaceState 后新内容及后插入评论合计 2 次请求、2 次写回。未进行任意时长、所有 DOM 改版下的保证。

## §5.2.4 还原

`fixture-v1.jsonl`：还原后首条逐字等于初始文本，状态 `restored`；切回 8 次缓存命中、0 外发。`controls-v1.jsonl`（模拟 GM）：暂停时插入新段，调用数仍为 1；恢复后为 2；还原再切换后仍为 2。独立观察 article 的字符变更累计 1 → 1 → 2 → 4 → 6，与两次正文、两次还原和两次重显对应，末次观察 5.6 秒，额外重写 0。代码、Diff、分支、路径、哈希、版本、URL、用户名、中文、数字、表情、输入和编辑区组合的 HTML 始终一致。

## §5.2.5 自动识别

真实 `microsoft/vscode`、`vuejs-translations/docs-ja`、`docs-ko`、`docs-ru` 首页均 HTTP 200。`route-v1.jsonl` 的 `metrics` 在正文、标题、段落内记录从相应文字变成含汉字的不同文本次数：英 37、日 11、韩 15、俄 13，替换符及自激重写均 0。日韩俄三页最近 HTTP 200，但分别有 2、4、2 段未通过输出校验，保留原文并显示 `error-degraded`，不能认定整页全部译完。日志不存原文，未定位这些片段的具体内容。

`fixture-v1.jsonl`：英、日、韩、俄顺序各两句（各 30–120 字，合成公开样本见 `check.py`），自动识别，不传源语种。5 轮共 40/40 项有汉字、非原样且无替换符，`kept=0`；链接 href、按钮点击标记与受保护文本检查均为真。译文语义、简繁细节须 H 判断。

## §5.2.6 降级与熔断

`fixture-v1.jsonl`：面板依次切换本机不可达地址和模拟 429，前者回调状态 0（不能据此认定完整超时），后者 429，两次均保留 8 段、首条原文一致、`error-degraded`。429 后限制为 1，约 8.2 秒观察内请求计数维持 1、上次外发时间不变。

`cool-v1.jsonl`（模拟 GM，真实时钟）：正常模式首批注入 429，新增段落后至第 58 秒仍仅调用 1 次；间隔 60040 ms 才发恢复探测，模拟 200 后并发上限恢复为 2，两段完成回填。

`mock-v1.jsonl`：注入 403 并带 Retry-After 90 秒，采样时剩余约 89 秒；连续触发超时回调后剩余约 59.5 秒。均为 `error-degraded` 且并发限制 1。403 前两批已起发，第二次超时回调前第三批已起发；熔断不撤销在途调用。模拟回调并非真实等待两次 15 秒网络超时。

## §5.2.7 隐私

`fixture-v1.jsonl`：Private 与公开 meta 冲突的未登录夹具停留 10.5 秒，`private-guarded`、`outboundCount=0`、`lastOutboundAt=null`；真实鼠标划词点取消、再试 Esc，均为 0。确认发送合成选文后才变为 1，HTTP 200，出现复制按钮；未读取系统剪贴板。`route-v1.jsonl` 中匿名 `/settings` 重定向登录页，停留 10.5 秒零外发。

`mock-v1.jsonl`：Private/true、Internal、Public/false、缺徽标、缺 meta、私有 JSON、子页归属不符、设置路由及 pending，均 `private-guarded`，脚本计数和模拟 GM 调用均为 0。`guards-v1.jsonl`：公开页第一批起发后跨仓，残留旧元数据及随后 Private/false 两阶段新页计数均为 0，独立总调用始终为 1，旧回调未改写新正文。未进入门卫的拒绝不会增加 `blockedCount`。

**未验证：真实账号登录态私有仓库零外发、登录态设置页及真实跨权限跳转。** 隔离环境无账号；未通过扩展后台 Network 独立抓包。H 必须依 §5.2.7 在真实私有仓库完成停留、拒绝及确认后三阶段复验。

## 文件检查

`python -B F:\Workbench\opencode\github-page-translator\deliver_v1.py` 检查投递清单、脚本摘要、JSONL 结构与凭据模式；`--deliver` 仅首次新建目标并复查全目录。13 文件敏感模式命中 0。`git status --short -- AGENTS.md .cherry artifacts/github-page-translator/v0-probe artifacts/douyu-live-subtitle` 未见改动。

## 【下一环】

人（H）依 `F:\Workbench\artifacts\github-page-translator\v1\DELIVERY.md` 所列路径与规格 §5 实机验收，仅由人写入指定签收目录。
