# S2 运行与开发

- scripts/s2/import.py 从已授权的原包组装本机输入。docs/DOT-LOCK.json 记录必要包和 54 项候选指纹。scripts/s2/verify.mjs 先验原清单，再验其 3293 项和候选文件。
- adventure/current.mjs 是当前开发入口。assemble(mode) 返回 route、entry、host。新增功能使用独立模块，在明确选择的模式中装配。不要直接改 local-assets 下的冻结文件。
- scripts/s2/server.mjs 仅监听固定回环端口，拒绝其他 Host。launch.mjs 负责启动及配置独立浏览器资料。启动时会做文件核验。
- four 以 a6d3 为父版，9 个响应有变更。默认开发版 esc146 再改变 3 个响应，保留四修对照。original 为更早的 99a787cb。paper 只在独立练习路由中替换 2 个已知响应，分别是视图与控制器。
- adventure/source 是旧备份的阅读副本，src 是原竞技项目。旧脚本和 docs/02-* 保留历史证据。它们不决定当前运行版本。
