# S2-recovery-01 验证记录

环境为 Windows，Node.js 24.20.0，Python 3.13.14，Playwright 驱动本机 Chrome。基础检查无需浏览器依赖。

| 检查 | 本轮观察 |
|---|---|
| Git | 从 ai21 到 c40390d 共 27 次提交，27 项新增，未见修改或删除。远端备份与新建 windbell-s2-dev 在创建时同指 c40390d。 |
| 源码 | 27 个 Git blob 全部匹配，24 个 ZIP 和 3 个 JSON。104 项原始源码摘要通过，其中纸灯岔桥 8/8。docs/runtime-sha256.json 另记录本轮 264 个冻结文件，区别于作者的原封条。 |
| R2 | 原验证器 references 13 项和 sealed 30 项通过。构建清单、R2.1 与 R2.2 按原始哈希验证。 |
| 本地启动 | START.cmd --check 通过。四个原始入口 --check 均通过。实际浏览器测试直接运行普通工坊的 Node 入口，测试结束后关闭服务。未手动双击窗口。 |
| 桌面 | 1366×768，8 项选角列表，选择绯绯、进入首关、D/J 输入、暂停并恢复。第二关和第三关空档访问均返回 HTTP 200 并提示先通上一关。 |
| 移动模拟 | 844×390 Chrome 模拟触控，进入首关、点普攻、暂停和恢复、查看后两关门禁。两个环境均未观察到页面异常或 HTTP 错误。仅检查输入和界面状态，没有断言每次攻击伤害。 |
| 独立恢复 | tests/rebuild-clean.py 在临时空目录从最少输入重建并通过基础检查。 |
| 后续 | CHECK.cmd --later 按预期 HOLD。原换装入口报缺 ridge-routes.mjs，关前换装和纸灯练习等入口报缺 windbell-workbench-with-ridge.mjs。七项已知缺口见 HANDOFF.md。 |

用已安装 Playwright 和 Chrome 的环境运行 python -B tests/s2-browser.py。测试使用新建的浏览器上下文，不导入用户存档。本地截图在 local-assets 下，按宽度和关卡命名。

未完成全流程通关、跨关奖励持久性、真机、多端联机、六关和纸灯练习实玩，也未进行部署验证。不得把这些项目记为通过。

## S2-recovery-02

新增 250 项原包阅读副本，按 Git 暂存区字节与原始包逐项比对。未改游戏逻辑。本轮复跑基础校验和空目录重建，浏览器结果沿用 01 记录。
