# ai20 · 八只角色的 Blender 工程

- `ai20-roster.blend`：游戏选角待机姿势的静态整模。八只分别放在独立集合，角色的空物体控制整组位置及旋转；相机框住两排正视图。使用材质预览或渲染查看。原始三视图贴图已内嵌。
- `ai20-gear.blend`：8 只拳套与 8 只鞋的独立源模型。只放一侧，游戏中按 X 镜像。两个 UV 层为 `Front_Back` 和 `Side`，`SideMask` 控制混合。
- 游戏的骨骼解算、表情和状态过渡在 JavaScript 运行时处理。整模文件是可编辑的静态姿态，不含动画轨道；在 Blender 里手改网格不会自动同步回游戏。

## 从头重建

在项目根目录用 PowerShell 运行。先备份手工修改的 .blend 文件，重建会替换同名输出。以下用本机 Blender 5.0.1 的安装位置：

```powershell
& 'D:\blender\blender.exe' -b --factory-startup --python-exit-code 9 -P blender/author.py
node blender/capture.mjs
& 'D:\blender\blender.exe' -b --factory-startup --python-exit-code 9 -P blender/assemble.py
node --test tests/rig.test.mjs
```

第一步从 `gear-landmarks.json` 的正、侧面截面和背面定位点生成装备，检查闭合边、法向和体积，写入 `ai20-gear.blend` 及游戏运行时的 `src/blender-gear.js`。第二步将每个部件按游戏骨骼和世界变换生成静态网格，临时文件留在 `.qa/ai19-blender/`。第三步在 Blender 中还原材质、镜像绕序、三视图混合、短绒毛法线、正交相机及灯光，输出整模。最后一步检查运行时装备和动作的数值稳定性。
