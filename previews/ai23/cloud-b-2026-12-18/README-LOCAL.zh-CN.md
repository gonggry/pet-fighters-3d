# 萌宠格斗场 · 候选 B 本地试玩包

解压到独立文件夹，不覆盖原项目。使用 Node.js 22 LTS 或更新版本。Windows 双击 `PLAY-LOCAL.cmd`，终端显示启动成功后，在 Chrome 或 Edge 打开 http://127.0.0.1:54189/ 。首次运行需要联网下载锁定的 npm 依赖；依赖装好后可离线玩人机。关闭命令窗口或按 Ctrl+C 即可停止。此包不自动部署、不连接数据库、不运行 SQL。

手动启动：`npm ci --omit=dev --ignore-scripts --no-audit --no-fund`，然后 `node LOCAL-PLAY.mjs`。若端口已被占用，关掉之前的试玩窗口，或为进程设置 `PET_FIGHTERS_LOCAL_PORT`。切勿直接双击打开 `dist/index.html`（该包的原生模型需要本机 HTTP 地址）。

本包附带已验证的预编译页面，不需要先重建。如需开发，运行 `npm ci --ignore-scripts`，再运行 `npm run build`。源码、依赖锁和构建输入随包附上；`cloud/` 仅是未启用的架构迁移参考。

候选版尚未正式发布或做手机真机验证。原生模型加载依赖 WebGL2、同源 HTTP 与文件校验。包内不含本机依赖缓存、账户、访问凭据或设置；不要为本地试玩填写云服务配置。

- dist/index.html SHA-256: 66e729ec9029b917b345a17fe4a17df3b4b51dadfa72af80c3f2716fc43e9ad9
- 主页 HTTP 解压后 SHA-256: 8ba3e7d9e564fd5920dbb20c7e181665083a1e94e8db6291969218d0441181d8
