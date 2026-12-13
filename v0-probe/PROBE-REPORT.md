# github-page-translator · v1.0-stage0 · Step 0

**数据未满足主备双源门槛。** 下文为 X 的测量记录，供 H 签收、D 裁决。

## 方法和复跑

2026-12-13，本机 Edge 159.0.4402.55（无头，未另核是否最新）、Tampermonkey 5.5.1、Python 3.12.10、Playwright 1.43.0。使用本机安装的扩展程序文件，在独立临时配置内开启用户脚本并安装本探针，匿名浏览。`run.py` 通过 127.0.0.1:18793 提供脚本和只计数的 `/count`。浏览器日志只收集探针前缀；CSP 省略 nonce、哈希。未读取页面正文作翻译输入。

```powershell
cd F:\Workbench\opencode\github-page-translator
python -X utf8 -B run.py | Tee-Object -FilePath trial3.jsonl
python -X utf8 -B sanitize.py trial3.jsonl > evidence.jsonl
python -X utf8 -B stats.py evidence.jsonl
python -X utf8 -B run.py --fixture | Tee-Object -FilePath fixture.jsonl
python -X utf8 -B run.py --nav > route.jsonl
```

复现时在上述目录用新文件名代替 trial3.jsonl。要求本机同路径 Edge 默认配置下已安装对应扩展，临时目录 `F:\Workbench\opencode\_scratch\github-page-translator\` 可写。也可直接运行 `python -X utf8 -B stats.py F:\Workbench\artifacts\github-page-translator\v0-probe\evidence.jsonl` 离线复算。不要合并多轮统计。

## A · 免 Key 候选

`smoke.jsonl` 为中断前终端输出人工摘录（`Invoke-WebRequest`、`curl`、`python probe_endpoints.py smoke`），仅作 HTTP 旁证：固定英语 hello，Google 429（2421 ms，另见 302 转验证页）、Lingva 403（1077 ms）、MyMemory 429（2848 ms，日配额耗尽，另次 curl 显示 Retry-After 86400 秒）。不是从零开始的 QPS 阶梯，不可推算临界值。旧 Edge auth 404 与当前直译 POST 是两条路径。第二批关闭证书验证的试跑不纳入结论。

浏览器实测以 `evidence.jsonl` 的 A 行为准。`#stage0` 仅在 vscode 首页公开标志成立时启用；串行无额外等待。i=0–7 依次英、日、韩、俄各两句，8 为英语双句，9 为混合八句。Edge 省略 from、目标 zh-Hans、JSON 数组；Google/Lingva 用 auto、zh-CN、换行合并。失败无可解析结果即停该源。耗时为 GM 调用到回调；P50/P95 取前十次的最近秩。ok 要求状态 200、条数一致、各条含汉字、非原文、无替换符或常见错误字样。zh 只保留合成单句译文中的汉字和标点。此检查不能证明语义准确或简繁纯度；链接、按钮未做译后验证。

| GM 来源 | 有效/实际请求（前十） | P50 / P95 ms | 有效且 ≤3000 ms | 结果 |
|---|---:|---:|---:|---|
| Edge translatetext | 10/10 | 5408 / 9089 | 0/10 | 十次均 HTTP 200，延迟全部超标 |
| Google gtx | 0/1 | 3326 / 3326 | 0/1 | GM 失败记 0，并非 HTTP 状态；原因未定位 |
| lingva.ml | 0/1 | 1348 / 1348 | 0/1 | HTTP 403 |

后两者单点值不能代表分布；首句失败，连续十次、四语种、批量上限均未验证。Edge 单句 8/8 识别与预期一致，单句 P50/P95 5413/9089 ms。英、日、韩、俄对设置、更新、报错或保存的基本含义可辨，日语第二句“请附上详细说明报告”略生硬。首次 PowerShell 管道损坏中文末尾，故 sanitize.py 剔除整列 zh，仅保留浏览器内转码前的判定和识别结果；复跑已改 ASCII 转义。

Edge 双句 94 字、混合 310 字八条均成功。追加 ASCII 重复文案 1000、5000、50000 字均 200，50 条 50000 字耗时 5784 ms；相同 50 条加一字符 400（5768 ms）。本样本边界 50000，不代表其他编码或条数。10 次串行约 0.17 请求/秒，14 次未见 429。**所有候选的临界 QPS 均未验证**：串行未触发、首请求已受限或失败，未做并发施压。没有满足双源门槛的组合。

### 条款和稳定性

Edge 浏览器通道、Google 网页接口均未确认有第三方批量使用授权或 SLA，存在协议变更、拒绝和限流风险；Lingva 公共实例另有运营方处理文本及可用性风险。免 Key 不代表许可。MyMemory [官方用量说明](https://mymemory.translated.net/doc/usagelimits.php)列匿名 5000 字符/日，不能换算成固定 QPS。未核实其他服务的具体授权范围。

## B · CSP 和增量

首页 HTTP 200；响应 connect-src 未列三家翻译域，script-src 过滤后见 github.githubassets.com。真扩展 GM 为 function，Edge 200、Lingva 403、本机哨兵 200，未记录页面 CSP 违规。**未见 CSP 普遍阻断 GM**；Google 无响应码，不能排除单独失败。

首次 evidence.jsonl 定位详情失败、Releases 找不到入口。修改定位后 `nav.jsonl` 记录四次同文档跳转，最后一步没有捕获 Turbo 事件。增加可见发布标签链接观测后 `route.jsonl` 复测结果如下（ms；时间相对脚本启动）：

| 路径 | before-visit → turbo:load | 写回观测时长 | 重触发 |
|---|---|---:|---:|
| 首页 | 初次 load 22856 | 5101 | 0 |
| Issues | 30689 → 30733 | 5101 | 0 |
| #352793 | 39326 → 39370 | 5101 | 0 |
| Pull requests | 48047 → 48139 | 5102 | 0 |
| Releases | 未捕获；63045 检出可见发布链接 | 5101 | 0 |

四次 sameDocument 均 true。Pulls 无匹配可见入口，最后用注入的同源链接点击；原生入口未验证。每页对隐藏合成节点先标记再写回，MutationObserver 收到两次相关变更，实际写入一次，节点仍连接。只验证标记机制。**仅靠 Turbo 事件无法覆盖实测全链**，Releases 未观测到 pending 保护窗口；需同时考虑路由与内容更新，不能沿用旧页公开判定。

## C · 可见性与零外发

首页 Public + meta=true，四个后续页面在观测时均只命中 meta=true。徽标不能单独依赖；同仓库的 true 未变化，不能证明跨仓库及时刷新。公开标志须属当前仓库，私有、Internal、false、受限路由优先；冲突、未知、导航未完成均拒绝。未登录 `/settings` 跳登录页（最终 200），真实登录设置页、私有仓库及跨权限 Turbo 切换未验证：隔离配置没有账号。

- `evidence.jsonl`：阳性 GM 200，计数和哨兵均 1。独立负向夹具覆盖 Private、标志冲突、Internal、缺失、设置路由、pending 及模拟拒绝；10201 ms 后 blockedCount=8，outboundCount=0，lastOutboundAt=null，哨兵 1→1。该轮公开 A 同时运行，C 计数只适用于夹具。
- `fixture.jsonl`：独立浏览器拦截 `/settings` 返回本地模拟 Private + false，页面加载尝试一次，10534 ms 后按钮触发确认并由 Playwright 拒绝。blockedCount=2，outboundCount=0，lastOutboundAt=null，哨兵从零起计，拒绝后一秒仍为 0。无真实划词或私有文本。
- **§2.2.3 通道可执行，有条件作为验收依据。** 仅有一个 GM 调用点，统计提交尝试（含可能失败的请求），非网络送达次数；需保证所有路径经过门卫且哨兵有阳性对照。单看零无法排除绕行。探针使用控制台、无业务面板；未验证正式脚本全路径。

## 【下一环】

H 核对实测与缺口，S 转 D 决定补测；路径、依据与写入边界详见同目录 DELIVERY.md。
