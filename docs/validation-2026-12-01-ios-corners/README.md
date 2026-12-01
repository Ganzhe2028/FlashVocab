# 矩形按钮的 CSS squircle 试版（2026-12-01）

> 历史验证记录。2026-12-01 后续改为 Figma 60% 圆角平滑度，见[现行实现](../TECHNICAL.md#按钮圆角)与[对应截图](../validation-2026-12-01-button-smoothing/README.md)。

所有已有圆角的矩形按钮和按钮式选项统一使用 `corner-shape: squircle`，原有 `border-radius` 数值不变，在不支持该属性的浏览器里继续回退为普通圆角。学习流程、交互、文案和数据格式均未变化。

## 覆盖范围

- 主按钮、次按钮、第三级按钮、危险操作、认词与练习选项。
- 顶部文字/图标按钮、导入来源分页、文件拖放按钮。
- 设置中的练习方式卡片与外观选项。
- 圆形发音/关闭按钮、胶囊开关、输入框和普通信息卡片保持原样。

## 验证方法与结果

- `npm run preview` 提供生产构建，隔离的本机 Chrome 158 无头实例只访问本地页面；1280×800 截图使用 deviceScaleFactor=2。
- Chrome 的 `CSS.supports("corner-shape", "squircle")` 为 true，目标控件的计算样式均为 `superellipse(2)`；圆形按钮和胶囊开关仍为 `superellipse(1)`。
- 导入、认词、练习、设置、文件上传、390px 窄屏及深色模式均无横向溢出；答案动画完成后的 opacity 为 1。
- `npm run check` 通过 100 项 Node 测试、79 项 UI 测试、ESLint 与生产构建，见 [check.log](check.log)。
- 数值见 [measurements.json](measurements.json)。

## 截图

- [import-1280.png](import-1280.png)：导入页，同时用于 README 与 `/guide/`。
- [study-1280.png](study-1280.png)：认词答案页，同时用于 README 与 `/guide/`。
- [practice-1280.png](practice-1280.png)：练习反馈页，同时用于 README。
- [settings-1280.png](settings-1280.png)：设置卡片和主题选项。
- [study-390.png](study-390.png)：390px 认词答案页。
- [import-file-390.png](import-file-390.png)：390px 文件上传状态。
- [study-1280-dark.png](study-1280-dark.png)：深色认词答案页。
