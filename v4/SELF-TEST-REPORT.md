# v4 自测记录 · 2026-12-13 至 14

## 首页对照

先运行交付版 v3，再改脚本并运行 v4。Playwright 驱动真实 Microsoft Edge 159（无头、独立配置、未登录），Tampermonkey 5.5.1 安装原脚本，真实 GM 翻译。访问 https://github.com/microsoft/vscode ，HTTP 200，1280×900，公开 meta 为 true，nwo 为 microsoft/vscode。两版各先用观察器在页面重绘时持续隐藏页头 Public，再开新标签原样访问。没有替换 GitHub 响应或修改元数据。加载 2.5 秒取首屏，滚到 README 再等至少 8.5 秒取下表读数。

|版本与可见 Public 数|state|outboundCount|blockedCount|writes|含汉字段落|
|---|---|---:|---:|---:|---:|
|v3 隐藏 0|private-guarded|0|1|0|0|
|v3 原样 1|translated|3|0|157|3|
|v4 隐藏 0|translated|3|0|141|3|
|v4 原样 1|translated|2|0|161|3|

证据 `evidence/v3.jsonl` 第 9–13 行、`v4.jsonl` 第 1–5 行，含脚本 SHA-256。v3 第 1 行仅启动记录；第 2–8 行是探索轮，390 宽也有徽标，只隐藏一次后重绘恢复，故以 visiblePublic 而非 hidePublic 判定干预是否生效。v4 原样页命中缓存 41 次。对照证明这个条件足以造成故障；本机原样页未自然复现，无法仅由人的计数反推当时 DOM 或排除其他否决信号。

## 为什么三版都漏了

v1:45、v2:50 的首页都返回 badge；v3:86 仍将它与其他证据取交集。v3.0-approved §2.2 第 2 步第 1 项本身要求可见 Public，因此按原文实现和验收都遗漏了“公开证据完整、视觉证据缺失”这个正例。本轮依据 H 转述的 BLOCK 修正这一点；按工作区 §3，X 无法直接核对签收原件。

旧报告显示 v1 小写首页实测有写回，v2 实测页头有可见 prc-Label，重点修了大小写；v3 首页也有写回，但 `check_v3.py` 的无徽标 meta 正例默认跑的是 `/Owner/Repo/blob/main/readme.md`，绕开了首页分支。此前未把同一首页的徽标有无做成配对测试，且未记录判定时的可见徽标数。旧测试确实能在未登录页面通过，不能推导出所有布局都通过。人的实际登录态、布局和徽标情况缺少快照，不能认定是某个扩展或某种屏宽导致。

## 门卫及隐私

复查 `publicPage()` 与其调用点：路由、任一非 true、任一 nwo 冲突、可解析 JSON 私有字段、Private/Internal 优先否决。坏 JSON 只跳过该块，仍检查后续块。合法仓库首页与子页共用同一组 meta 判据，不再检查 Public 可见性。有 public 但无 nwo 拒绝；缺 public 时才使用同仓 JSON 或带同仓可见链接的页头 Public。纯公共路由另查无仓库 meta。初始化、路由稳定、视口扫描、发送、响应、重试、划词均无独立 Public 门槛；pending 和正文就绪检查仍生效。

`guards.jsonl`：真实 Edge 合成页，GM 替身独立计调用，22 项最短 10968 ms。18 个负例全部 `private-guarded`、pending=false、外发/调用/写入均 0。包括私有首页（划词取消后弹窗关闭）、私有 blob、两种徽标、冲突 meta、跨仓残留、设置与管理路由、未知/异仓/不全证据、坏块之后的七种 JSON 否决。4 个正例各调用 1 次且写回：混合大小写无徽标、坏 JSON 加完整 meta、坏块后同仓公开 JSON、同仓可见徽标。

## §5 回归抽样

`regression.jsonl`：日语文档、TS 文件、Issues、Issue #1、PR #353362 files 均 translated，依次外发 3/2/2/2/2，代码快照稳定、repeat=0；日语改写 8 次，PR 评审改写 4 次。仅采样视口，日语文档仍有 34 个含假名段落，未验证整篇。`portal.jsonl` 合成页真实 GM：展开弹窗外发 1→2，输入值与代码完整，评审有译文，还原成功，模拟 429 降级保留原文。登录态菜单、真实私有仓及设置页交 H。

未登录访问 `/settings` 重定向 `/login`。连续导航时面板外发 0，但控制台跨导航统计为 1；计数集合在 goto 前清空，可能收进上一页日志，不能据此确定来源。独立配置单测 `isolated.jsonl` 中 12031 ms 后面板和控制台均 0、拦截 1。保留 `/settings` 路径的检查见 `guards.jsonl`。

投递前对所有交付文件扫描常见凭据格式、授权头、Cookie 赋值及私钥头，命中 0。

## 复跑

在 `F:\Workbench\opencode\github-page-translator` 分别运行 `python -B check_v4.py v3`、`python -B check_v4.py v4`、`python -B guards_v4.py`、`python -B regression_v4.py regression airi ts issues detail pr settings`、`python -B regression_v4.py portal`、`python -B regression_v4.py isolated settings`。依赖本机 Edge、默认扩展目录中的油猴及 Python Playwright。日志追加至工作稿 v4/evidence。仅存统计和公开路径。

## 【下一环】

H 按同目录 `DELIVERY.md` 复验并签收。
