# 风铃渡口 S2 · 本地恢复工作区

当前版本 **S2-recovery-02**。可启动风铃渡口、灯笼山脊、松钟工坊的普通三关候选。六关主线和独立练习「纸灯岔桥」的源码已展开，角色接力基底尚缺 7 份已知文件。

## 在这台电脑上玩

1. 双击 START.cmd，等待显示本机地址，保持窗口打开。
2. 用 Chrome 打开 [风铃渡口](http://127.0.0.1:41774/adventure/level/)。建议用独立浏览器资料，普通窗口可能直接使用同源旧存档。不要清除旧档。
3. A、D 移动，W 跳跃，K 冲刺，J 攻击，L 防御。通关并保存后再走下一关。按 Ctrl+C 结束本机服务。

## 接手开发

先读 [交接文档](docs/HANDOFF.md) 和 [恢复说明](docs/RECOVERY.md)。在 PowerShell 运行 `./CHECK.cmd --base`，用 `./CHECK.cmd --later` 查看缺口。交接给豆包时可直接复制 [DOUBAO.md](DOUBAO.md)。

- [架构](docs/ARCHITECTURE.md) · [计划](docs/ROADMAP.md) · [验收](docs/VERIFICATION.md)
- [原 ai21 说明](docs/ai21-README.md) 和 [变更历史](docs/ai21-CHANGELOG.md) 供追溯。此处使用 Git 稀疏检出，未展开整个竞技项目。
- 在 windbell-s2-dev 的 adventure/source/ 查看按原包编号展开的单人源码。运行时仍需获授权的本机输入，详见恢复说明。
