# 第 3–15 节文案定稿验证（2026-12-01）

本次将用户提供的第 3–15 节优化定稿应用到应用、静态说明页、SEO 与无障碍名称，并采用已批准的三处事实校正。学习算法、AI 提示词、请求结构、存储和导入／导出格式未改。

## 自动化检查

- `npm run check` 通过：100 项 Node 测试、79 项 UI 测试、ESLint、生产构建，完整输出见 [check.log](check.log)。
- 测试数量与上一基线一致；更新的是现有文案选择器和断言，没有放宽行为断言。

## 真实 Chromium 验收

使用本机 Dia 的 Chromium 内核运行 Playwright，只访问 `npm run preview` 提供的最终 `dist/`。18 组检查全部通过，控制台无错误，机器可读结果见 [browser-checks.json](browser-checks.json)。

覆盖：

- 空导入、错误 JSON、包含原回复与技术问题的重改提示词、可选 AI 补全。
- 认词、空答案、重拼、暂停与结算；四种小练习及返回学习。
- 移出与撤销、全部移出与找回、词表改名、重置与示例确认、快速前进与帮助快捷键。
- 已掌握与重新背、选择题和其他三类练习的材料不足提示。
- 非 JSON 文件的备用 AI 整理路径。
- 首页与使用说明的 JSON-LD、图片和静态资源；无 JavaScript 首页。

三处事实校正已验证：选择题只要求当前目标词有释义；重置说明明确外观不变；DeepSeek FAQ 描述为发送补全所需的词条资料。

## 布局与资源

- 1280×800 的正式导入、认词、练习截图均为 deviceScaleFactor=2（2560×1600），同时用于 README 和 `/guide/`。
- 390px、280px、200% 放大均无横向溢出；深色与减少动态效果已启用并截图。测量见 [measurements.json](measurements.json)。
- `public/og.png` 已重生成，尺寸 1200×630，口号和界面均为新定稿。

## 截图

- [import-1280.png](import-1280.png)
- [study-1280.png](study-1280.png)
- [practice-1280.png](practice-1280.png)
- [study-390.png](study-390.png)
- [study-280.png](study-280.png)
- [study-1280-dark-reduced.png](study-1280-dark-reduced.png)
- [study-zoom200.png](study-zoom200.png)
