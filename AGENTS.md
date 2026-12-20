# 风铃渡口 S2 接手约定

用户当轮授权优先。遵循用户答前逐次提问、开工先获批准的约定。范围内不重复请示。保护旧工程、玩家档、本地未提交编辑和原始备份。

1. 读 README.md、version.json、docs/HANDOFF.md、CHANGELOG.md、最近两次提交。先运行 git status -sb 和 git log -2 --oneline。当前开发分支 windbell-s2-dev，勿把 main、ai23-preview 或竞技版本合入。远端可能落后本机，不能重置本地提交。
2. 运行 CHECK.cmd --base 和 CHECK.cmd --later，分别记录可运行版本与待恢复部分。恢复脚本只补缺并校验，若用户只授权只读，则改用已有树执行 python -B tests/check-s2.py。不得改原始摘要冒充通过。
3. backup、backups、local-assets/decoded、adventure/runtime 均作基线。新增实现放 adventure 下单独版本目录，单独装配和测试。保留原始运行图，禁止整树覆盖、清档或偷换动作素材。原竞技代码在 src，冒险代码位置见架构说明。
4. 每轮递增 S2 版本，更新版本文件、变更、交接、测试记录，说明未完成项和下一步。默认本地开发，用户明确授权后才推送指定分支，上线须另有授权。禁止提交原包、用户档、凭据、私钥、聊天记录、原始或受限素材、生成运行树。
5. 合并或发布前核对 git diff --cached --name-status，分别验证桌面、触控、跨关与存档。仅实测过的场景可以标为通过。
