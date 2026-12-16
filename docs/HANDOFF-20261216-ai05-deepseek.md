# 20261216-ai05-deepseek · 可运维性、压缩、画质降档、队列补位与压测/回归基线

分支 `ai05-deepseek`，基线 ai04（`15e3dc4`），未发布、未合并 main、未改 `version.json`。

## 本轮范围（DeepSeek 认领的 8 项）

| # | 事项 | 结果 |
|---|---|---|
| 1 | 服务端结构化日志 + 运行指标 + 慢循环告警 | 完成：`jsonLogger`、事件集合、`/api/stats`（`ARENA_STATS_KEY` 鉴权，未配置恒 404）、`server.arenaStats()`、每 60 秒 `heartbeat` |
| 2 | gzip/brotli + 缓存头 | 完成：br(q5)/gzip(6) 进程内缓存、按编码 ETag、304、`Vary`、`must-revalidate`；首页 2,447,421 → gzip 1,485,411 / br 1,470,546 字节 |
| 3 | 画质自适应降档 | 完成并修正缺陷：旧实现 `min(devicePixelRatio, dpr)` 在 dpr=1 桌面永远降不下去；现拆出纯函数 `src/quality.js`，低于 1 时真正降分辨率、最低 0.6、阴影随 quality≤1 关闭 |
| 4 | 2v2 并发与弱网压测 | 完成：`scripts/load-test.mjs` 扩展 `--mode=2v2` 与 `--delay/--jitter/--loss`；新增三个 npm 脚本 |
| 5 | 确定性回放 golden 回归 | 完成：`tests/replay.test.mjs` + `tests/golden/replay.json`（3 个场景：1v1 脚本输入、1v1 双满级电脑、2v2 脚本输入，sha256 锁定终态） |
| 6 | 排队超时、电脑补位、取消提示 | 完成：服务端 `ARENA_QUEUE_FILL_MS`（默认 20s，排位不补）、每秒 `queue` 心跳、2v2 真人分处两队批量补位；客户端 `noteQueue` 显示已等待与倒计时，取消沿用 `leave` 立即出队 |
| 7 | CI | 完成：`.github/workflows/ci.yml`（build 产物一致性 + 61 项测试 + 自检；压测冒烟不阻断） |
| 8 | 贴图外置 / 在线优化版与双构建 | **未做，移交**：线上分享链接网关对所有路径要求 `sharecode` 查询参数（见 RUNBOOK），`/assets/*.webp` 作为无查询参数的相对资源很可能被 403；需先在真实部署探测放行规则，再改 `build.mjs` 与 `src/world.js` |

## 验证记录（本机 Windows，Node v22.23.4）

- `node build.mjs`　`dist/index.html` 2,447,421 字节。
- `npm test`　**61 项通过 / 0 失败**（原 50 + 新增 ops 5、quality 4、replay 2）。
- `npm run test:browser`（Chrome 无头，防睡眠包裹）　全流程通过：大厅、练习、按键、1v1 双客户端、2v2 人机与好友房同步。
- 压测冒烟：
  - 1v1 4 场 5 秒：20 Hz，输入确认 p50 47 ms / p95 62.8 ms，事件循环最大间隔 19.8 ms，PASS。
  - 2v2 4 场 5 秒（16 个 WebSocket）：20 Hz，输入确认 p50 47.1 ms / p95 63 ms，每场 4 人，PASS。
  - 弱网 3 场 6 秒（120 ms + 40 ms 抖动 + 3% 丢包）：输入确认 p50 324.9 ms / p95 359.6 ms，平均快照 17.4 Hz，PASS。
- 首页压缩：raw 2,447,421 / gzip 1,485,085 / br 1,470,192 字节（详见 `/api/stats` 的 `html` 字段）。

## 给 GPT 6.3 Astra 的清单（本机无法闭环验证，建议不要与我在同一分支并行改同一文件）

1. 排位按 ELO 匹配、服务端可信读取评分（涉及 `src/cloud.js`、`server.mjs` 与云端权限）。
2. 2v2 结算幂等与防重复上报（`cloud/*.sql`、`src/cloud.js`，需真云端联调）。
3. OTP 真实短信/邮箱发送与登录联调（需后台开 Phone 开关 + 真实收件）。
4. 新手引导、成长/任务/赛季系统（先规则与经济设计，再 UI）。
5. 美术/动画资产与音乐音效重做（资产生成 + 用户挑选）。
6. 隐私政策/用户协议/软著与备案材料（需主体信息）。
7. 第 8 项贴图外置：先在线探测 `/assets/*` 网关行为，再决定是否双构建。

## 合并方式

在真实仓库 `D:/workbuubby/2026-12-15-22-34-50/work/pet-fighters-3d/repo` 或本副本执行：

```sh
git fetch <本工作区副本路径> ai05-deepseek:ai05-deepseek
git merge --no-ff ai05-deepseek
npm ci && npm run build && npm test
```

推送 GitHub 后，如需上线沿用原发布目录与原 `appId` 覆盖发布，链接不变。
