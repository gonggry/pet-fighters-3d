# 运行结构

| 路径 | 用途 |
|---|---|
| src/ | ai21 原始竞技前端，含 src/game.js 和 src/art。此处是原提交的稀疏检出，经典页只做本地对照。 |
| backup/、backups/ | Dot 的两套历史备份路径。按 docs/git-blobs.txt 从 00 编到 26，序号仅用于定位。 |
| local-assets/ | 试玩包、经典页、校验材料、私有候选、解码目录和测试截图。Git 忽略。 |
| adventure/runtime/ | 由 scripts/recover.py 组装的 81 个同级目录。启动器使用相对 URL 和哈希读取父层，避免扁平化或改名。 |
| adventure/ | 新功能可以在独立子目录开发，按版本保留改动和测试，避免直接改已锁定的生成树。 |
| assets/ | 仅接收授权明确的新素材。 |
| tests/ | 以 check-s2.py、rebuild-clean.py、s2-browser.py 为本线入口。其他 ai21 测试针对旧竞技项目。 |

## 请求如何进入关卡

START.cmd 调用 CHECK.cmd 后运行 pinebell-workshop-local-20261219/launch-adventure-dev.mjs。该程序在本机 41774 端口提供 /adventure/level/、/adventure/ridge/、/adventure/workshop/。第二关和第三关会检查上一关的确存进度。

1. r1-first-player-guidance/R2/BUILD-MANIFEST.json 锁定 preview-source 中 30 项运行文件。首关模拟、页面和角色缓存位于 adventure-level-alone/src/adventure/level，进度逻辑在 progression。
2. R22 只替换 ui/charm-button.mjs。18 号包 quota-retention.patch 与 25 号包 R21-to-R22.patch 顺序应用，产物分别为 1c30eb31…、de197138…。
3. 03 号包提供双关、灯笼山脊和前置门禁。01 号包在其上加入装备经验，02 号包继续复用未改模块并增加工坊处理器。普通工坊不具备后续角色接力层。
4. 04 号起的候选读取角色接力版，逐层包装路由和响应。六关、章节、换装和纸灯练习共用这条父链。缺少角色版时，后续入口会在真正开始游玩前退出。
5. 联机、HUD 与独立素材试验在 local-assets/decoded 中保留原貌，未并入本机单人入口。
