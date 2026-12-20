# 风铃渡口输入衔接 · 6d32345 之后的可恢复源码增量

本次只保存已经通过联动验收的五份源码/封板清单：收招预按跳小规则与独立候选、取消触点独立候选、合流候选及其响应封板。没有浏览器脚本、截图、QA 原始记录、测试文件、存档、原资源、派生素材、经验成长或二关界面变动；没有上传。

恢复链以 GitHub 固定提交 `6d323452b4bde47e13e348bd6d597950730442ec` 的备份为当前前置（已核实其 Base64 文本解码与本机前置 ZIP 字节相同）；该前置仍依赖更早的 `a70f14d1c0a680c9add72014041f3331cc2bed69` 备份与已有授权本机基线。按 `source-delta.json` 中顺序核对 ZIP SHA256，并按各自原相对路径恢复，再解压本次五份文件。不要直接覆盖一个未知版本，不复制 GitHub 仓库之外的原角色资源或存档。本包是增量，不是可独立发行版。

离线恢复校验（自行用临时目录重组并丢弃，只用已有授权的本机基线，不开启服务）：

```sh
python3 adventure-pet-input-source-after-6d32345-20261220/verify-source-delta.py
```

合流在恢复后由 `prepareInputComboDraft()` 按独立显式入口 `/adventure/level/?petStyles=1&niangaoImpact=1&recoveryJump=1&touchCancel=1` 验明；未开开关仍是之前的路由。正式测试或发布另行交主线。
