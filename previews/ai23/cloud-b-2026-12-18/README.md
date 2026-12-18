# 萌宠格斗场 · 云端候选 B（2026-12-18）

这里是独立的源码快照，不替换预览分支根目录，也不触发部署。Windows 大版本压缩包包含已编译页面；本目录不重复存放编译产物。

## 本地复建

在此目录使用 Node.js 22+ 和 npm：`npm ci --ignore-scripts`，然后 `npm run build` 与 `npm test`。Windows 可在构建后双击 `PLAY-LOCAL.cmd`。其他系统可运行 `node LOCAL-PLAY.mjs`。默认仅监听 `127.0.0.1:54189`，可用环境变量 `PET_FIGHTERS_LOCAL_PORT` 指定空闲端口。

- 原始 `dist/index.html` SHA-256：`66e729ec9029b917b345a17fe4a17df3b4b51dadfa72af80c3f2716fc43e9ad9`
- 本机服务实际首页 SHA-256：`8ba3e7d9e564fd5920dbb20c7e181665083a1e94e8db6291969218d0441181d8`
- Windows 大版本 ZIP SHA-256：`a5d8c4d09bdbf77e0cf6319b9e021f9aa2be82c13a5a13ca67bb93d7caf54a7f`

已验证：154 项自动测试，云端浏览器普通 1v1/2v2、双浏览器好友房 1v1。另两场纯触控模拟完成但有传输告警，单独记录；并非真机或公网实战。此版包含绒月格挡衔接、窄屏结算按钮及 2v2 倒地提示。独立的慢网压缩试验和未进入运行版本的 Blender 美术样件不在此快照。
