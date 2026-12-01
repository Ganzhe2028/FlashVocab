# 认词答案页改用 Q / E（2026-12-01）

认词整张卡不再需要从左上角挪到右下角：`N` / `M` 在认词页移除，答案页继续用 `Q` / `E`。学习算法、计分、加练、休整、存储格式均未变化。

## 改动范围

- `hooks/useAppKeyboard.js`：认词答案页 `Q` 按当前判断继续下一词，`E` 以「不认识」继续。`N` / `M` 不再参与认词；`N` 仍用于题组的「下一题」。
- `App.jsx`：`useAppKeyboard` 不再需要 `studyResult`，是否可推进仍由 `advanceStudy()` 和 reducer 校验。
- `components/StudyView.jsx`：答案页按钮的键位标记改为 `Q` / `E`。
- `components/ManagePanel.jsx`：帮助面板的键盘说明同步。
- `README.md`、`public/guide/index.html`、`docs/TECHNICAL.md`、`AGENTS.md`：键位契约与说明页同步，sitemap `lastmod` 更新为 `2026-12-01`。

## 环境与方法

- `npm run preview` 提供生产构建，本机 Chrome 无头模式，1280×800、deviceScaleFactor=2；另测 390×844 与深色模式。
- 演示词表固定为内置前 8 词（顺序以 `Devise` 开头），随机数固定，答案页截图与旧图同词同位置，便于对照。
- 键盘流程在真实浏览器里按 `Q` → `N` → `M` → `Q` → `E` → `E` 逐步读取当前卡、进度、答案状态与持久化的 mistakes。

## 结果

- `npm run check`：100 项 Node 测试、79 项 UI 测试、ESLint、生产构建全部通过，见 [check.log](check.log)。
- 答案页键位为「下一个 Q」「忘记了 E」；按 `N` / `M` 不推进，仍停在答案页；再按 `Q` 前进到下一词。
- 按 `E` 展开答案后再按 `E` 以同一个「不认识」前进，`mistakes` 只 +1（第一次判断计一次，不重复计分，也不重复排加练）。
- 390px 答案页 `scrollWidth === clientWidth`（无横向溢出），按钮文字与桌面一致；深色模式可读。
- 浏览器控制台无报错。数值见 [measurements.json](measurements.json)。

## 证据

- [study-1280.png](study-1280.png)：1280×800 @2× 答案页（与 README / `/guide/` 同一张）。
- [study-390.png](study-390.png)：390px 答案页。
- [study-1280-dark.png](study-1280-dark.png)：深色模式答案页。
- [demo-deck.json](demo-deck.json)：截图用的 8 词演示词表。
- `docs/screenshots/study.png` 与 `public/guide/images/study.png` 已用同一生产构建重拍，均为 2560×1600。
