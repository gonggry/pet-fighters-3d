请接手当前「风铃渡口S2」项目。先看 AGENTS.md、version.json、docs/HANDOFF.md 和 docs/VERIFICATION.md。使用当前本地 windbell-s2-dev 分支，保留已有本地提交，不能用远端覆盖本机。

先执行 .\CHECK.cmd --base，再执行 .\CHECK.cmd --later。前者已能通过，后者会提示角色接力版缺口。27 份备份已解码，R2 和 R22 已恢复，无需从头扫描。六关主线与第七场景纸灯岔桥的源码已经放在 adventure/runtime。当前 START.cmd 启动普通三关候选，纸灯是独立练习。

请按 docs/HANDOFF.md 查找缺少的 7 个精确文件和后续依赖。候选放 local-assets/role-input 逐项验真，按原封条向后复验，报告实际运行结果。找不全时先列出缺件、影响和兼容重建方案给我确认，不改原哈希，不宣称已恢复。保护原目录、存档及受限素材，未经我明确同意不推送、不上线。
