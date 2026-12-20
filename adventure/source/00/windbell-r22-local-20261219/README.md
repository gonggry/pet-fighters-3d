# 风铃渡口 R2.2 · 本机启动

这是原 ai21 轻量 2.5D 首关的独立入口。需要 Node.js 和同级目录已有的冻结 R2 运行树及 R2.2 护符按钮差量；本目录只包含启动器和锁清单，不包含游戏素材。请在完整工作区内运行：

1. `node windbell-r22-local-20261219/launch-first-level.mjs --check`
2. `node windbell-r22-local-20261219/launch-first-level.mjs`
3. 打开 http://127.0.0.1:41774/adventure/level/，停止时在命令行按 Ctrl+C。

固定地址沿用同一浏览器资料中的原首关存档槽，不自动清档或迁移。材料不匹配或端口被占用就停止，不改文件或换端口。「回原版」打开已锁定的本机离线原版对照，不等于线上大厅；原站、联机和原项目不受影响。若要回退，先关此服务，再运行原有 R2 的 `serve-local.mjs 41774`。
