# 按钮采用 Figma 60% 圆角平滑度

覆盖上次应用连续圆角的按钮和按钮式选项，沿用各处原有的圆角半径。贝塞尔曲线连接直边与圆弧。控件空间不足时，按 Figma 的做法缩短平滑部分。参见 [Figma 的圆角算法](https://www.figma.com/blog/desperately-seeking-squircles/)。

- `npm run check` 通过 ESLint、100 项 Node 测试、79 项 UI 测试和生产构建。见 [检查日志](check.log)。
- 使用 Chrome 158 加载 `dist/`，核对按钮轮廓起点、原有圆角半径、上传虚线、键盘焦点和小练习答错状态。390px、280px 和 200% CSS 放大均无横向溢出，控制台无错误。见 [实测数据](measurements.json)。
- 桌面截图为 1280×800、2×，认词和小练习使用内置示例词表。

## 截图

- [导入](import-1280.png)、[手机上的文件上传](import-file-390.png)
- [认词](study-1280.png)、[390px](study-390.png)、[280px](study-280.png)、[200% 放大](study-zoom200.png)
- [小练习答错反馈](practice-1280.png)、[设置](settings-1280.png)、[深色与减少动态效果](study-1280-dark-reduced.png)
