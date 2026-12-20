# 松钟工坊 XP：6d32345 之后的最小可恢复源码
 
这个增量只含 **3 个运行文件，13,285 字节**：已验的合流 XP 启动器、响应固定清单、工坊 XP 独立构建器。文件路径和 SHA 见 `source-delta.json`。没有收据、浏览器、测试数据、运行日志、游戏资产、存档，亦不包含收招/触控输入增量。它不是完整游戏发行包。
 
恢复先按顺序使用已公开的 a70f14d、6d32345 两个原始 ZIP，再加上有权限的本机原基线。a70f14d 的旧 XP patch 只取 `adventure-xp.mjs`、`workshop-game.mjs`、`workshop-xp.mjs`、`workshop.html` 四段，在新的 `pinebell-workshop-xp-display-20261220` 输入目录重建，不把旧 patch 套在实际角色接力目录上；其中的 Ridge、工坊路由和测试改动均不应用。最后按相对位置解压本次 3 个文件。
 
离线恢复校验（只用临时工作区；不启动服务/浏览器）：
 
```sh
python3 adventure-pet-workshop-xp-source-after-6d32345-20261220/verify-restore.py
```
 
恢复后可用原入口的 `--manifest-draft --workshop-xp` 核对两条新响应，运行开关是 `--workshop-xp`；其余明确开关沿用 6d32345。专用 `--check --workshop-xp` 需要额外的 `compare-routes.mjs`（非运行必需，没放入 ZIP）；这里的恢复脚本已替代最小包的验明。不开公开站，不上载任何文件。
