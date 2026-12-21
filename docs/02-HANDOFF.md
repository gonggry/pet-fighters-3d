# 给豆包及后续开发者的交接 · S2-recovery-02

## 从这里开始

可在 adventure/source/ 直接查阅 250 个单人源码、补丁与清单文件，编号与 decoded 一致。运行时仍从原始备份组装，修改阅读副本不会改变启动结果。新功能请建独立目录及入口。

在本机打开整个「风铃渡口S2」目录。保留 windbell-s2-dev 上的本地提交。先读根目录 AGENTS.md 和 version.json，执行 git status -sb、git log -2 --oneline，再在根目录运行：

```powershell
.\CHECK.cmd --base
.\CHECK.cmd --later
```

前者应通过，同时列出后续角色缺口。后者目前应以 HOLD 退出。START.cmd 启动普通三关，固定地址 http://127.0.0.1:41774/adventure/level/ 。同一端口只运行一个入口。测试要用独立 Chrome 资料。禁止动用户存档。后续章节脚本均在 adventure/runtime 下按原目录排列。

## 三种进度要分别报告

- 原作者已备份六关串联、章节总览、安全返章、二关关前换装。第七个场景「纸灯岔桥」有八个源码文件，原作者将它做成独立练习，未接主线、不开默认入口、不记奖励。见 local-assets/decoded/15/RECOVERY.zh-CN.md。
- 本轮已启动普通三关版本，首关可操作。空档访问第二、三关显示通关要求。没有在本轮完整通关三关。角色接力版及其上的候选仍缺依赖。
- 原作者的封版记录供比对。只有本机重新执行通过的操作才计入新验收。详见 VERIFICATION.md。

## 先找角色接力基底

Git 记录显示 e036015 提交普通松钟工坊，下一次 a70f14d 提交换装时已依赖角色接力版。04 包 source-manifest.json 将它列为 redistribute=false。原版普通工坊不能直接重命名代替。两个目录均在 adventure/runtime 下，后者叫 pinebell-workshop-roles-local-20261219。

已按原指纹复原 workshop-routes.mjs、workshop-pins.json、workshop.html、workshop.css、workshop-entry.mjs、workshop-settlement.mjs、pinebell-workshop.mjs 和 adventure-xp.mjs。pins 和 HTML 取自 04 工坊 XP 补丁的修改前内容，原始哈希均匹配。

| 还需寻找的精确文件 | SHA-256 前缀 | 证据 |
|---|---|---|
| ridge-routes.mjs | 537dac73cfb8 | 04 换装预览 candidate-pins.json，8415 字节 |
| windbell-workbench-with-ridge.mjs | e96c949f3bf2 | 同上，17874 字节 |
| workshop-bootstrap.mjs | b0ccbe41892c | 角色版 workshop-pins.json |
| workshop-game.mjs | 81d532bd792f | 同上，09 的 XP preimage 为 8019 字节 |
| workshop-view.mjs | b58bde87df0d | 角色版 workshop-pins.json |
| ridge-player-frame-roles.mjs | cc0374363b88 | 04 的 workshop-xp-display.patch 第 53 行 |
| story-role.mjs | 8b8f4fe26da7 | 同补丁第 54 行 |

完整哈希以 ASSET-MANIFEST.json 的 role_sha256 为准。七项为目前能证实的缺口，找回路由后还要跟踪其余 import 和动态读取。

1. 优先查 Dot 原开发环境的归档、导出或有权限的其他本地副本。若原会话恢复，要求导出整个 pinebell-workshop-roles-local-20261219 及其引用的同级新增文件、依赖树与哈希，仅限本机交接。不要只要最终页面或截图。
2. 将候选按原文件名复制到 local-assets/role-input/ 顶层，保留来源不动。执行 CHECK.cmd --later。恢复器检查已知文件的完整哈希，匹配才会补到角色目录。不匹配先核对换行、编码和版本，不能改锁。如果新增依赖不在清单，先从恢复的原路由中找对应摘要，再补导入规则。
3. 09/restore/workshop-xp/source-delta.json 限定旧补丁只取四段。当前单独 XP 输入目录已有 adventure-xp.mjs、workshop-xp.mjs、workshop.html。拿到正确 workshop-game.mjs 后恢复器会生成第四项并比对 f300ac30…。禁止把整份补丁套入角色目录。原说明指出专项 --check --workshop-xp 用到的 compare-routes.mjs 没有打包，缺少时记录测试缺口，不要伪造。
4. 若原文件无法找回，先报告并征得用户对兼容重建的批准。另建 adventure/compat 目录，以普通工坊为底，参考补丁中 STORY_ROLES、storyRoleFromHash、storyRoleHref 和后续接线模块，验证八角色跨关传递、角色渲染、领奖幂等与换角返回。新实现独立出具清单，保留原始 HOLD。

## 恢复后的验收顺序

切到 adventure/runtime，逐项执行 `node 目录名/launch.mjs --check`。下表的目录统一追加 -20261220。先读相应 decoded 编号目录的说明。CHECK.cmd --later 覆盖关键入口，独立练习仍需分别验。

| 包号 | 目录（不含日期） | 检查目标 |
|---|---|---|
| 04、11、09 | adventure-pet-loadout-preview、adventure-pet-loadout-runtime、adventure-pet-loadout-combined-workshop-xp | 原候选、装备动作、输入、触控和工坊经验 |
| 10 | adventure-ordinary-host-durable | 7a9f6a98，普通三关连续游玩 |
| 13、08 | double-stamp-practice-steady-cue、adventure-four-journey-local | 双印机坪 34694b26、四关 c051d899 |
| 14、07 | copper-rain-practice-local、adventure-five-journey-local | 铜栈雨廊 14b9d859、五关 cc96304d |
| 12 | adventure-six-journey-local | 悬灯升降 99a787cb，144 个旧 GET/HEAD、17 个私有响应 |
| 06、05 | adventure-chapter-safe-return-local、adventure-chapter-ridge-prestart-local | 安全返章 384f0108、关前换装 f1723fd7 |
| 15 | paper-lantern-fork-practice-local | 独立练习 ccde54a2，用 --paper-fork-practice 显式启动 |

完整封条及证据见每包原清单。主线最后的显式启动参数为 --chapter-ridge-prestart。逐关用空档实玩到出口、正常保存、刷新、重入并验证不重复发奖，测试暂停失焦、角色切换、装备变化、窄屏和触控。第七场景单独验近桥和绕台，不迁入玩家档。联机 coop-HOLD、team-windbell 继续隔离。

每轮交接写明版本、提交、改动、启动命令、验收结果、缺口与下一步。未经用户再次授权不推送、不部署。
