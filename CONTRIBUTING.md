# 协作与提交约定

项目由用户与多位 AI 轮换维护。任何模块都可以修改。每轮要让下一位协作者能从远端复现当前版本，知道改了什么、为什么改、如何核验。

## 接手

1. 确认远端是私有仓库 `gonggry/pet-fighters-3d`。检查工作区，保留其他人未提交的内容。
2. 用 `git fetch origin` 和 `git merge --ff-only origin/main` 更新，发生分歧时先比对变更。读最近两个提交的 diff、CHANGELOG 顶部两条、version.json 及对应交接。首版以前仅有初始 README。
3. 依用户本轮批准的范围施工。云环境、密钥、发布目录和授权按本项目处理，其他仓库的 deploy key 不通用。

## 每轮结束

1. `npm run bump -- ai02 "本轮概括"`。编号在上轮基础上加一，日期按北京时间。脚本维护版本、README 链接、变更草稿和当轮交接骨架。
2. 把 CHANGELOG 的「动了、为什么、验证」三段补实。完成 docs/HANDOFF-YYYYMMDD-aiNN.md，写明改动文件、关键选择、复现命令、遗留问题。过往交接保留原样。
3. `npm ci`、`npm run build`、`npm test`。修改了模型或操作就核对桌面与手机视口，改联机就跑双客户端。构建后的 dist/index.html 与源文件一起提交。
4. 审查 `git status`、`git diff --cached --stat`。确认无密钥、环境文件、缓存及无关材料后，按 `ai02: 本轮概括` 提交。工作区干净后执行 `npm run push:main`。脚本最多尝试五次，先查远端，禁止强推，返回 STATUS=PUSHED 或 STATUS=NO_UPDATE 才算成功。失败保留本地提交并排查。

若无 Git 命令行凭据，但当前 GitHub 连接器有写权限，可用同一仓库的 Git 数据接口完成等价流程。先读取 main 和树，基于原提交建树，比较本地 git write-tree，创建子提交，携带 expected_sha 非强制更新，重新查询 main、树和可见性。同步本地后以 `npm run push:main -- --verify <实际回读的SHA>` 核对本地引用。此参数只核对本地，不能代替远端回读。

**源码推送与网站上线分别授权。** 没有本轮发布指令时，保持网站、域名、云资源和费用状态不变。
