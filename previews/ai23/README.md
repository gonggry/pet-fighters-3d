# 萌宠格斗场 ai23 · 本地试玩候选

这是与正式 ai22 分开的 Windows/Chrome **离线试玩**，不是正式发布、不部署、不换默认角色。

1. 下载 `index.html`，用 Chrome 打开（GitHub 的文件页面本身不是游戏）。
2. **训练基地 → 自由练习 → 噜噜**：可直接测试按键；在暂停中进入封闭动作预览，先读说明再启用。预览默认关闭，随时可退出。只有已验证的匀速疾跑等个别状态会显示新蒙皮，其余使用完整旧角色。
3. **人机 1v1**：对局的终结余光贴地，胜负信息移到计时卡。低动态档提供静态提示。

已核对 Chrome 真实键盘与模拟触屏，训练系统取消未发送的触点不再误出招；两份真实输入录像（胜局 2:0、败局 0:2）回放的命中、血量、事件和 138 帧结算与原来一致。旧/新样本记录在 `proof/`。未验证实体手机或读屏；动作中断、角色八套全覆盖、全局穿模和实战默认换人均未通过。无正式服务器或账户相关的改动。

发布文件 SHA-256: `7326a7bd9f71086e968a7ecf1d50fee01dbd26b5aed2733fde064a73d9b418ca`

`src/` 是本次试玩源码的快照，`version.json` 属于该快照。仓库根部的正式入口保持不变。对已有提交进行比对时，浏览器数据只代表记录的时间点、尺寸和场景。

## 第二个已验快照（2026-12-17）

- 键盘：初次进入、从说明页改键再返回、教学结束焦点、暂停面板、聚焦按键的 Space/Enter 路由。真实 Chrome 验收 14 + 9 + 27 项，保留正常跳跃和多指；网络与判定源未变。
- 正常时间 1v1：重复回放真实胜负两份录入，在常规、降动态和多个狭横屏断点下抽样的投影框没有遮住头、手、鞋或关键 HUD；竖屏、加时、全动作、实体机和真实网络不在这次放行范围。
- 本次 index.html SHA-256: b4c2d4d0373b990b49c53df85c37ca1935893cca9e58f93bab2f42208d9e2a70。前一记录仅对应首个快照。

## 第三个已验快照（2026-12-17）

- 手机模拟测试：暂停面板关键操作在窄横屏可点，教学信息挪开角色；发生重叠时改挪浮层，不更改用户已保存的自定义方向、位置或缩放。常规/微信 UA 各四种视口的前后错触对照通过。
- 联合回放同时复核横屏和竖屏的普通时间终结提示；并未启用新版加时 HUD、正式角色替换、排位签名或赛季写入。
- 本次 index.html SHA-256: 5910689b25a0bf07eb6c8aef8e38e70771e2f36875a832f904d25538fe8dd949。实体机仍待实测；公开正式站未随此分支变更。

## R12 independent candidate

- Keyboard accessibility and focus recovery for training; solo overtime HUD clearance on narrow viewports.
- Chrome desktop and touch simulations passed. Overtime timing and combat rules are unchanged. This does not include 2v2 HUD changes or any final 3D roster replacement.
- Exact offline entry SHA-256: 0595d993d18d4c20ee599b1df61513cfa0d12f330b22944516b5ae51e56d850f. Results: proof/training-access-overtime.json.

## R13 independent candidate

- A canceled offline touch no longer enters the next frame while the other finger, keyboard, or a completed tap remains valid.
- Reduced motion collision-check CPU work without changing pose samples or authoritative combat state on the tested scenarios. This is not a general FPS claim or a verified reduction in live mobile stutter.
- Same-artifact controls, 1v1 regular and overtime, and 2v2 replay comparisons passed. Exact offline entry SHA-256: b8aaa2bbc0b7b95e5ce3e980ec5448c60a464eff7a6a06c7f975378bdb688cc4. Results: proof/touch-cancel-motion.json.

## R14 independent candidate

- Offline 2v2: focus stays inside the pause modal, returns to the arena on continue, and starts on Play Again after a loss.
- Keyboard, narrow portrait and landscape touch playthroughs passed. Held Space cannot trigger rematch, and intact controls work after return.
- Only the offline app UI changed. Exact offline entry SHA-256: 77eb0555edcfa50a5b28393e095289faa46cb50e6beb2342077228f748aa892e. Results: proof/offline-team-return.json.

## R15 local candidate

- Resolve attack-phase combo credit without favoring seat order; new anti-combo protection starts after already-committed same-tick attacks. Practice and adventure mode mechanics were separately checked.
- Read opponent facing positions from the same move-phase snapshot instead of blending earlier and later seat updates.
- 146/146 isolated regression tests passed against the revised documented replay expectation. Eighty mirrored pairs, including 46 team fights, found no damage or outcome discrepancies after the fixes; one pre-existing meter difference remains. Real loopback 1v1 and 2v2 confirmed browser/Node rules match, including normal HTTP fallback and clean exits.
- Offline entry SHA-256: 473ef8e3ff142bd05f13f61fe25b74e5d4c445c8ba7331e7ca6b532556bcd027. Node and browser rule source SHA-256: 3b7bf7268626c99e36dc11aa49381c5ee67188ac8f883d0fe29f8cd57c9edc41.

## R16 UI candidate

- A stale clock is marked as synchronizing after connection loss; the match itself keeps running.
- Existing 2v2 round titles no longer cover character faces on tested wide, narrow portrait or narrow landscape layouts. Timing and rules did not change.
- In one complete narrow-screen team match, both ends cleared reconnection hints before showing their opposite round outcomes. 1,142 common authoritative snapshots matched, including 1,024 after reconnect.
- Offline entry SHA-256: 517aa92e7ea33f8f5ba903bc903273d0794e865698f8e49df1d85799894c7a45. The R15 rules and server implementation are unchanged.

## R17 · 动作观察器按需加载（测试候选）

- 在线服务启动时分离可选的噜噜动作观察模型，普通入口和常规练习不请求模型。离线 index.html 保留原始内嵌字节，能直接用浏览器打开。
- 仅在自由练习中主动打开观察窗口时加载。若请求失败，可以继续原练习；关闭再开即可重试。测试覆盖 Windows Chrome、Edge、模拟窄屏及新旧服务与页面混合回退组合，未验证实体手机、Safari 或 Firefox。
- 同目录 server.mjs 与本版 index.html 配对。首次本地运行应使用干净预览目录；build.mjs 仅在未生成 dist/index.html 时物化核验过的单文件，不代替完整源码构建。仓库根目录的正式入口不变。
- 离线文件 SHA-256: 090e0a8eb635734c335dec54f5f2c13a531f696ccaf7d3635eaf9f49c1a0ab7e；服务端 SHA-256: e6e1c8ba29c354226c80b07e5d69329cdede2a8cd55d42573a7b377961197e84；规则 SHA-256: 3b7bf7268626c99e36dc11aa49381c5ee67188ac8f883d0fe29f8cd57c9edc41。

## R17b · 恢复动作外观预览

- 在线自由练习的「动作外观预览」与原「动作观察」共用已校验的按需模型；第一步普通练习仍不会加载模型。
- 关闭窗口或退出可中止模型加载。失败时继续原角色与练习，重新打开可重试。保留离线内嵌，不影响战斗规则、触控或正式站。
- 离线入口 SHA-256: 7835e1b55c0e0fe762d8f21dce8d42908c996d2c853dbe98fbd9d0ef57bcc949。

## R18b · 多指菜单、继续与弱网触控

- 作为 R17b 的单次升级，包含 R18 的多指菜单、HTTP 未发送触点取消，再补同一手势的「继续」；不依赖安装过 R18。
- 扶着方向或防御时可以用另一指打开菜单或继续。取消、滑出、失去捕获或旋转不会误触；继续后不恢复已经释放的旧按键。联机菜单不暂停对局。
- HTTP 取消不抹掉正常的另一指、键盘或短按。离线与本机 2v2、恢复原席、两条按需动作入口均复测。实体手机、真实系统切后台与微信未验证。
- R18 与 R18b 是独立构建，禁止拼装引导、入口或元数据。离线入口 SHA-256: 710ec0e79b2ce3c14156176e9afad9674929d6bc94bad67afb4b1989ab1383d5。

## R19 · 只升级经典 2v2 终结印

- 基线：已封存的 R18b 私有预览 e0a0c22cf7b440f5210a6db14a7be81096b4bc70。R18b 触控、比赛规则、模型与资源拆包均保持原样；未合入头像锁序或新的角色绑定。
- 胜方全部判定且最后命中确认后，脚下短暂展开青白和靛蓝双弧；沿用已有顶点缓冲，终结环改为只画正面，减少一遍背面提交。低档和减少动态仍保持原视觉回退。
- 发布前应在独立测试入口证明客户端与服务器都报告 20261217-ai23-stage-r19，同时复核双人好友房、按键/触控、旧帧和现场终结表现。不能用同分支旧产物或只靠版本文字判断。
- 如线上测试切换失败，直接回到发布前确认仍在线的 R16 完整部署批次 dc0c89357e3c1380a8e6b77d67f95da47f536a22，而不是回到源码父分支 R18b。须恢复该批次成套启动器、HTML、服务与规则，在同一测试入口复核 R16；不要跨版本混用资源与元数据。
- R19 单文件 SHA-256：135d184f675c3aff769e4300fe6718e8b1dcced725e438f86a7e13baa7a8da5f。本 README 无测试入口、绑定参数、运行态数据或连通授权。

## R20 · 按需模型兼容与自定义方向键

- 以已验 R19 私有预览 c754d044a416fc71843fe56df23dd47317732cc8 为基线。修复旧浏览器缺少 AbortSignal.throwIfAborted 时，手动开启「动作外观预览」或「动作观察」加载失败的问题。保留按需下载和取消校验。
- 触屏编辑中互换左右方向键后，按住再轻微移动仍按按钮所示方向；滑过分界线才换向。默认布局及键盘映射不变。
- 此版本不更改联机、比赛规则、终结特效或角色资源。桌面浏览器模拟不等于手机或微信实测；需在独立测试站另行核对页面、服务及真实对局。若需回退，恢复整套 R19，不混用版本。
- R20 独立入口 SHA-256：c698b54e99adbad13c7b37047a8eeab1b0c6fa58ca247a66d8f5dfaad504424c。

## R21 · 减少首屏角色浮雕计算

- 以 R20 a47758eb113d054522e1ac33972794669a16c002 为单一基线。仅变更现有图像到浮雕纹理的计算，模型和图像不增加，不涉及新角色、按键、联机、终结效果或比赛判定。
- 相同 Chrome 环境中，两对浮雕阶段计时 472.2→309.0 ms、552.6→317.8 ms；两张输出纹理与八张肖像逐字节一致。此数据是 Windows 限速模拟，不代表首屏整体一定更快，不是手机实测。
- 图像可读但像素读取失败，仍显示原无浮雕方案；如果必需图像文件本身失败，会按原行为提示重试。
- 本版本地自包含入口 SHA-256：36f0b3f20654499c93181a6097d81a53858b1805a27a6313e6970ecee98c2c29。绑定测试站、正式发布和真机验收需单独验证。

## R22 · 启动和邀请错误提示

- 以 R21 31a94d16f811493f2c1ccb581ea7ab9620f96855 为唯一基线。必需角色图无法加载时给出明确提示和可键盘操作的「重试加载」；WebGL 2 启动失败与其他初始化问题分别提示，不把对局中的临时上下文丢失当作启动故障。
- 如果浏览环境拒绝清理邀请链接，网页保留原链接继续显示可操作的好友房面板。其他初始化失败显示可读错误并把焦点移到标题，不让错误层隐藏。不会自动加入好友房。
- 不改战斗、输入规则、素材、组队终结特效、团团或账号。桌面浏览器验证不代表手机、微信、辅助技术或线上能力。离线 SHA-256：3c2340e0704ecdc8952afb590e79cc3863d475ce0b646de1c362ac4269761b4b。
