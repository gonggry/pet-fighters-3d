# 风铃渡口 S2 多 AI 协作约定

适用于 Dot、Codex、豆包及其他接手者。用户当轮授权优先，按用户约定答前逐次提问，开工先获批准，范围内不重复请示。

1. 所有新工作以 gonggry/pet-fighters-3d 的 windbell-s2-dev 为共同基线。本机只用「风铃渡口S2」根目录；云环境使用该分支的独立检出。旧 Dot 工作区、备份分支、main、ai23-preview 和旧三关树只供查证。禁止把这些目录直接覆盖到开发根。
2. 接手先看 version.json、docs/HANDOFF.md、CHANGELOG.md、最近两次提交。用 git status -sb 核查本地编辑。在允许联网和更新时 fetch 指定分支，干净且可快进才用 git merge --ff-only origin/windbell-s2-dev。分歧时先保留双方工作，核对差异。禁止强推和硬重置。
3. 每轮确定一个集成人。并行任务使用相互隔离的工作树或短期任务分支，约定各自文件范围和基线提交；完成后由集成人复验并汇入 windbell-s2-dev。不要同时写同一目录。远端更新后需重验。
4. 当前入口 adventure/current.mjs，新代码放 adventure 下独立模块并接入入口，测试放 tests。local-assets/Dot-S2/game、extras、input、历史 backup 和 backups 是不可变输入。不要改原始校验、清档或在旧恢复树继续开发。私有输入缺失时读 docs/RECOVERY.md。
5. 每次交接同步版本、变更、验证、未完成项及下一步，更新 docs/HANDOFF.md。只凭实测报告通过。推送前逐项审阅 git diff --cached --name-status；如获推送授权，指定分支推送并回读远端。授权只按用户本次范围，不含上线。
6. 不得提交受限材料、完整工作区、账号、日志、聊天记录、玩家档、浏览器资料、原模型和发行产物。不要用 git clean -x。未确认权属的源码和素材保留本机。
