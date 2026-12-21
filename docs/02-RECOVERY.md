# 从空目录重建

## 输入与路径

Windows 机器已实测 Node.js 24.20.0，Python 3.13，恢复和基础验证只需标准库。CHECK.cmd 优先使用当前用户 WorkBuddy 的 Python 3.13.12，否则使用 PATH 的 python。其他系统在项目根目录运行 python3 -B scripts/recover.py，再运行 python3 -B tests/check-s2.py。

1. 检出 windbell-s2-dev 的 S2-recovery-02 或更新版本。确认 scripts/recover.py 和 docs/HANDOFF.md 存在。仅有 c40390d 时请核对分支和本地提交。
2. 原样保留 backup/、backups/ 和 src/art/roster-a.webp、roster-b.webp。27 条原始 Git 对象编号见 git-blobs.txt。文件不能自动转码或重排 Base64。
3. 准备以下两项本地输入。当前机器已复制到位。新机器只用有权取得的原件，完整指纹见 ASSET-MANIFEST.json。

| 放置路径 | 来源与 SHA-256 前缀 |
|---|---|
| local-assets/PAW-FIGHTERS-S2-Windbell-Crossing-Internal.zip | 原始单关试玩包，6080494 字节，0ca3f8581a87 |
| local-assets/ai21/dist/index.html | 原 ai21 固定 54d32dca 的经典页，abf8f22ba122 |

4. 在根目录执行 CHECK.cmd --base，成功后执行 START.cmd。浏览器访问 http://127.0.0.1:41774/adventure/level/ 。若端口已用，请先确认占用服务的归属，不要强行结束其他进程。无需安装 npm 依赖或联网。
5. 如需复查干净恢复，运行 python -B tests/rebuild-clean.py。它只使用上述输入、两套备份、两张图、恢复脚本和清单，在 local-assets 下新建临时目录再组装，退出后只清理本次临时目录。不会触碰旧工程。
6. 后续角色候选放 local-assets/role-input/。运行 CHECK.cmd --later，按 HANDOFF.md 逐项处理。补齐后务必在隔离浏览器资料中重新实玩。

## 失败处理

- Git blob 不符时，在备份提交中核对对应路径、Git 哈希与换行。本机 local-assets/backup 也保留了一套核验过的原始文本。不要改 git-blobs.txt 来跳过校验。
- 恢复器只新增缺件，遇到已有不同字节文件会终止。先保存开发改动，另起空目录复原，逐项比较。恢复器不覆盖既有文件。
- ROLE GAP 是后续依赖报告。基础验收通过只证明普通工坊链可装配。--later 会在缺件时非零退出。
- local-assets/decoded/16/restore 的 references 与 sealed 是本次使用的原始校验模式。source 模式另需完整 notices 等白名单资料，不代表本项目已满足分发条件。
- 受限本机输入另行私有保管，不能通过打包整个工作目录对外交付。新分支继承了 ai21 历史内容，提交前只选择新的允许入库文件，勿强制加入忽略目录。
