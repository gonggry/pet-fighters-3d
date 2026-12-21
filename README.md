# 风铃渡口 S2 · 统一开发入口

**唯一接力分支为 windbell-s2-dev**。Windows 本机工作目录为「风铃渡口S2」根目录。Dot 云端和其他设备请使用本分支自己的独立检出，不能假定 Windows 路径存在。先看 [AGENTS.md](AGENTS.md)、[当前交接](docs/HANDOFF.md) 和 [version.json](version.json)。

| Windows 命令 | 运行内容 |
|---|---|
| `START.cmd` | 当前六关开发版，四修加第 1、4、6 关 Esc 修复 |
| `START.cmd original` | 原六关封版对照 |
| `START.cmd paper` | 第七场景纸灯岔桥 v2，独立练习，不记主线奖励 |
| `START.cmd esc146` | 显式选择当前默认版 |
| `START.cmd four` | 保留四修对照，使用独立浏览器资料 |
| `CHECK.cmd --quick` | 只读核对 3293 项原件和 54 项候选文件 |
| `CHECK.cmd` | 完整核对并装配候选，可能需要数分钟 |

首次换机先看 [恢复指南](docs/RECOVERY.md)。Git 只同步允许入库的源码、装配代码、指纹和交接。**单独克隆不含私有运行材料**。常规开发用 Node 24，导入需 Python 3。跨平台可执行 `node scripts/s2/launch.mjs esc146` 和 `node --experimental-vm-modules scripts/s2/check.mjs`。

游戏只监听 127.0.0.1:41774。一次启动一个版本。按 Ctrl+C 结束服务，切换前请先关游戏标签。Windows 会尝试启动独立的 Chrome 或 Edge 资料，其他环境使用独立资料手动打开终端打印的地址。

[原理](docs/ARCHITECTURE.md) · [验收](docs/VERIFICATION.md) · [后续任务](docs/ROADMAP.md) · [给 Dot 的接手指令](docs/DOT.md) · [历史](CHANGELOG.md)
