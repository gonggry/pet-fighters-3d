# WorkBuddy 运行与恢复

## 推荐路径：网站应用运行 Node 服务

将整个仓库导入 WorkBuddy 的网站应用工作区。保留根目录的 package.json、package-lock.json、server.mjs、version.json、src 和 dist。先预览，再决定是否发布。以下文字可直接交给 WorkBuddy。

> 请在当前项目中预览已有的萌宠格斗场。使用网站应用的 Node 后端，保留现有界面、角色和游戏规则，不要重写。使用 Node 22 或 24，安装 npm ci，构建 npm run build，启动 npm start，监听平台注入的 PORT。运行一个常驻实例，保留同源 /arena 的 WebSocket 升级、POST /api/arena 及 GET /api/health。若 WebSocket 无法转发，允许已有 HTTP 备用通道。请用两个独立会话验收好友和随机匹配，汇报实际可用的通道和云额度。先预览，不创建付费服务、不公开发布。如果无法提供常驻单实例，按 docs/RUNBOOK.md 中的 CloudBase 方案处理。

- 启动检查访问 `/api/health`，应返回 ok 与 version。默认端口 3000（可用环境变量 PORT 覆盖），HOST 默认 0.0.0.0。
- 只有运行时依赖时，使用已编译的 dist 和 `npm ci --omit=dev`。修改客户端后必须完整安装并重新编译。启动时读取一次 HTML，重编译后重启服务。
- Node 进程保管对局内存，模拟频率 60 Hz，WebSocket 通常每三步同步一次（20 Hz）。网页握手失败会自动尝试 HTTP。HTTP 请求间隔叠加网络延迟，适合兼容性测试。WebSocket 已开战的对局在服务端检测到掉线后可保留席位 8 秒，比赛继续计时。页面会尝试自动重连，刷新、主动离开、切换实例或进程被回收时无法恢复。HTTP 和 WebRTC 通道没有此恢复机制。
- 挂载在子路径时，将游戏放在以斜杠结尾的目录中，保持同目录下的 arena 与 api/arena 路由可达。若前后端分离，可在 src/config.js 将 ws 设置为实际的 wss 地址并重建。指定外部 ws 后不回落到其他主机。
- 服务不托管项目目录，只返回打包网页与指定接口。不要把源码目录、配置和云服务管理权限当成公开资源。

## 账号与 2v2 排位（ai04）

- 客户端已改为手机号/邮箱验证码登录（`cloud.auth.sendOtp` / `verifyOtp`），不再展示微信扫码。邮箱验证码默认可用；**手机号验证码需在 WorkBuddy 云服务管理页的登录方式中开启 Phone**，否则前端会提示发送失败并建议改用邮箱。
- 1v1 仍调用已有 `settle_match`；2v2 调用新增 `settle_team`，按对方队伍平均分计算同一套 ELO。部署前需在应用专属云数据库执行一次 [rank-2v2.sql](../cloud/rank-2v2.sql)。未执行时 2v2 积分结算会报错并提示；不影响对局本身。
- 游客身份只保存在浏览器本机；登录后 `attachPlayer`/`syncProfile` 读写 `players` 表的 `owner_name`、`avatar`、`rating`、`wins`、`losses`，表结构沿用 ai02 既有云端表与 RLS。
- 2v2 房间、随机匹配和 AI 补位由 Node 服务（`server.mjs`）承载；静态 P2P 通道只支持 1v1。
- 微信内置浏览器顶部标题栏不能由网页隐藏，首页提示「在浏览器打开」；不要把它当成可隐藏项验收。
- 2026-12-16 已在本应用云库（`wbapp_Vdzboe1NQ5CRuvjsI62wWs`）执行 `cloud/rank-2v2.sql`，`settle_team(text[], numeric)` 已存在并授权给 authenticated；参数为 `text[]`，与 `players.owner_id`、`auth.uid()` 的 text 类型一致。新环境重建时仍需再执行一次。
- **分享链接网关**：线上 `https://pet-fighters-3d.app.workbuddy.host/?sharecode=PKO4EA4P6B` 的 `/`、`/api/health`、`/arena`、`/api/arena` 均要求 `sharecode` 查询参数，缺失返回 403；客户端 `src/net.js` 已把 `location.search` 保留到 WebSocket 与 HTTP 备用 URL，后续改动联机代码不要丢掉。`/.cloud/**` 数据面不要求 sharecode。部署冒烟请带上该参数访问 `/api/health`。
- **覆盖发布参数**：沿用发布目录 `D:/workbuubby/2026-12-15-22-34-50/work/pet-fighters-3d/repo`、`appId=wbapp_Vdzboe1NQ5CRuvjsI62wWs`，`installCmd="npm ci && npm run build"`、`startCmd="npm run build && npm start"`，否则沙箱旧 `dist` 可能不更新或启动失败。

## 运行观测、压缩与队列策略（ai05-deepseek）

- **结构化日志**：入口进程默认输出 JSON 行（`ts/level/event/...`）。`LOG_LEVEL=debug|info|warn|error|silent` 控制级别，默认 `info`。事件：`listening`、`match_start`、`match_end`、`queue_bot_fill`、`reconnect_ok`、`reconnect_failed`、`rate_limited`、`ws_rejected`、`slow_loop`、`snapshot_skipped`、`heartbeat`（每 60 秒汇总活跃对局与关键计数）。日志不包含昵称、uid 或 token。
- **运行指标**：配置 `ARENA_STATS_KEY=<随机串>` 后，`GET /api/stats` 需带 `x-stats-key: <串>` 或 `?key=<串>` 才返回 JSON；未配置该环境变量时端点恒为 404。返回连接/对局/队列/快照字节数/事件循环滞后等计数与 `html.rawBytes/gzipBytes/brBytes`。测试或脚本可直接读 `server.arenaStats()`。
- **首页压缩与缓存**：首页按 `Accept-Encoding` 返回 `br` 或 `gzip`（BroTli q5 / gzip 6，进程内只压缩一次），带 `Vary: Accept-Encoding`、按编码区分的 `ETag` 与 `304`；`Cache-Control: public, max-age=0, must-revalidate`。当前 2,447,421 字节的 `dist/index.html` 压后 gzip 约 1.49 MB、br 约 1.47 MB。已知剩余空间：贴图仍 base64 内联，外置需先确认线上分享链接网关是否放行不带 `sharecode` 的 `/assets/*` 路径。
- **休闲队列超时电脑补位**：`ARENA_QUEUE_FILL_MS`（默认 20000 ms，`0` 关闭；也可在代码里传 `arena({ queueFillMs })`）。1v1 休闲超时补 1 名电脑对手；2v2 休闲超时把当时排队的真人全部拉入并补齐 4 人，真人按 A1/B1 优先落位保持两队各 1 真人 + 1 电脑。**排位队列只发心跳、不补电脑**。排队期间每秒推送 `queue: { size, ranked, waitedMs, fillMs }`，客户端显示已等待秒数与补位倒计时；取消排队沿用 `leave` 立即出队。
- **画质自适应**：`src/quality.js` 提供 `pixelRatio/nextQuality/shadowsEnabled`。慢帧（>28 ms）在 100 帧窗口中超过 54 帧时每次降 0.2，最低 0.6；降档现在能真正低于物理分辨率（旧实现被 `min(devicePixelRatio, dpr)` 卡在 1.0）。降到 1 及以下同时关闭阴影。
- **压测与弱网注入**：`npm run test:load`（1v1 10 场 12 秒）、`npm run test:load:2v2`（2v2 6 场 12 秒）、`npm run test:load:weak`（120 ms 延迟 + 40 ms 抖动 + 3% 丢包）。脚本支持 `--mode=1v1|2v2`、`--delay/--jitter/--loss`，为客户端侧近似扰动，不等价真实公网，线上仍需实测。
- **CI**：`.github/workflows/ci.yml` 在 push/PR 上执行 `npm ci → npm run build → git diff --exit-code -- dist/index.html → npm test → node scripts/play.mjs --self-test`，并附带不阻断合并的 1v1/2v2 压测冒烟。

## 可选路径：静态页面配合 CloudBase PostgreSQL

WorkBuddy 的具体项目能否执行自定义 SQL、访问公开客户端密钥及放行 WebRTC，要在实际环境中确认。若网站应用不能运行常驻 Node，且具备以下能力，再使用此方案。

1. 在本项目专属的 CloudBase PostgreSQL 库执行 `cloud/arena.sql`。该脚本建立 pet_lobby 与 pet_signal，要求可用的 anon、authenticated 角色。表禁止客户端直接读写。用随机 UUID 票据核对房间身份。旧房间在新建、加入或匹配时按 40 秒过期窗口清理。
2. 将环境 ID 和仅限客户端的 **Publishable Key** 写入 src/config.js 的 cloudEnv、publishableKey。不要使用 API Key、SecretKey 或管理员令牌。专属环境要检查匿名角色对其他表的权限。保留 ws 为空，重建 npm run build。只将 dist/index.html 作为网站前端。不要把本地临时配置或带有非公开参数的构建结果提交回仓库。
3. 配置 HTTPS 和应用允许的来源，放行到环境网关的请求。云数据库只协商匹配与 WebRTC 连接，建连后首位玩家负责裁决，另外一位传输输入。房主切后台、主机卡顿、严格 NAT 或禁用 WebRTC 会影响对局。此模式适合好友娱乐，对局不具备服务器防作弊保证。
4. iceServers 默认含公开的 STUN 地址，部分网络不可达。直连失败可改用推荐的 Node 方案。若使用自有 TURN，采用短期凭据，勿在仓库硬编码永久账号。WebRTC 会向对手交换建连所需的网络信息，陌生人匹配更推荐 Node。
5. 云端函数使用 /v1/rdb/rest/rpc/pet_signal。数据库有轮询、调用与流量成本，查看该应用实际免费额度，未获授权不要升级付费资源。

**单独双击 HTML 且未配置云服务** 可以玩人机。分享本地 file 或 localhost 地址无法让异地好友加入。跨网联机需要已运行的后端或已配置的云服务。

## 验收清单

- 两台设备打开同一实际服务，创建房间、复制邀请链接、选择不同角色，检查六位码自动填入。第三人应无法加入。
- 发射远程技，核对双方血条及倒计时。退出后另一端应收到提示。双方再点随机匹配，单人等待时可以取消。
- 手机测试横竖屏多指、按住方向滑动换向、来电切换、弱网，检查出拳、防御、跳跃、满能量释放和音频。检查真实站点请求与日志，记录设备、浏览器、延迟和是否降级。
- 容量测试、公开流量防滥用、域名限流、区域网络可达性以及角色授权在公开发布前单独评估。本版无账号、排行榜、持久战绩存储或跨进程恢复。

## 回退

保留当前工作区，另取上一个验证通过的提交，用其锁文件执行 npm ci、npm run build 和 npm test。在预览环境验证，再按用户授权更新发布版本。切换到 Node 只需清空 cloudEnv 并重建。数据库不保存历史战绩，无需清库。记录项目绑定的发布目录与应用标识，避免误建新站。

参考 [WorkBuddy 网站应用](https://www.codebuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/App-Publishing/Web-App)、[CloudBase 后端说明](https://tcb.cloud.tencent.com/blog/2026/09/18/workbuddy-cloudbase-case)、[PostgreSQL 接入](https://docs.cloudbase.net/database/postgresql/connecting-to-postgresql) 和 [RPC 调用](https://docs.cloudbase.net/database/postgresql/http/rpc)。
