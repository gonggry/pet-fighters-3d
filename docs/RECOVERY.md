# 换机与私有基底

1. 获取 windbell-s2-dev 的干净检出。确认 version.json 至少 S2-Dot-03。安装 Node.js 24、Python 3.10+，无需 npm install。
2. 在获授权的本地环境准备 Windbell-S2-MANIFEST.json 和 docs/DOT-LOCK.json 中 archives 列出的四个原始 ZIP。完整工作区 SHA-256 为 1f1746c787d4dae9d9ed7c697dee4d831658c41434ccc17fa5f99889191a976a。若只持有分卷，按原清单顺序二进制拼接并核全包。当前 Windows 机器 local-assets/Dot-S2/input 已保留所有 14 卷和合并 ZIP。
3. 在仓库根运行 `python -B scripts/s2/import.py "原包目录"`。脚本先检查五项输入，按原结构装配到被忽略的 local-assets/Dot-S2。已有同名异内容即停止。若已有完整基底，先直接运行 CHECK.cmd --quick。
4. 完整验收运行 CHECK.cmd，再用 START.cmd。Linux 使用 python3 和 README 中的 Node 命令。Dot 云环境若无法访问本机目录，需在其获授权的环境内用自己的相同原件执行导入。只有 Git 时可做源码审阅和语法检查，不能据此声称实玩。
5. 请单独私有备份原包，勿把私有目录上传至 GitHub 或不具备授权的外部服务。旧版 docs/02-* 与 scripts/recover.py 仅用于历史比对。
