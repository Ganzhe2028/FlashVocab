# FlashVocab 技术文档

面向要改代码、要接流程、要判断「这个改动会不会弄坏学习契约」的人。本文记录现行实现。使用方法见 [README](../README.md)，开发与交付约定见 [AGENTS.md](../AGENTS.md)。

## 目录

1. [技术栈与产物](#1-技术栈与产物)
2. [目录结构](#2-目录结构)
3. [运行时架构](#3-运行时架构)
4. [数据模型与存储](#4-数据模型与存储)
5. [学习算法](#5-学习算法)
6. [导入管线](#6-导入管线)
7. [导入时的 AI 补全](#7-导入时的-ai-补全)
8. [可选的 DeepSeek 进阶补全](#8-可选的-deepseek-进阶补全)
9. [题目生成](#9-题目生成)
10. [发音](#10-发音)
11. [测试与 CI](#11-测试与-ci)
12. [构建、部署与维护](#12-构建部署与维护)
13. [常见改动的落点](#13-常见改动的落点)

## 1. 技术栈与产物

- **React 18 + Vite 8** 的单页应用，没有 router、没有状态管理库、没有 UI 组件库、没有 CSS 框架。
- 运行时依赖只有 `react` 和 `react-dom`。
- 引擎要求：Node `^20.19.0 || >=22.12.0`（Vite 8 的要求）。本机默认 `node` 可能偏旧，用 Homebrew 的 `node@22` 跑构建更稳。
- 构建产物在 `dist/`，**已纳入版本控制**，发布前需 `npm run build` 后一起提交。
- 线上：<https://bdc.isaacbao.cn>（静态托管，无后端）。
- 首页 `index.html` 同时是静态 SEO 外壳：title、description、canonical、Open Graph/Twitter、图标、`WebSite`/`Organization`/`WebApplication` JSON-LD 和 `<noscript>` 兜底都在这里；`public/` 下的 `robots.txt`、`sitemap.xml`、图标、`og.png` 与静态 `/guide/` 说明页由 Vite 原样复制进 `dist/`。

## 2. 目录结构

```
src/
  App.jsx                 组合视图、分发学习动作、协调应用层副作用
  learningAlgorithm.js    状态机、队列、评分、休整、Undo 槽
  learningLog.js          观察学习操作、展示、计时、复制与场次
  learningLogExport.js    导出字段说明、展示间隔、历史词表索引
  cardIdentity.js         按原词表顺序计算稳定卡片 ID
  mastery.js              掌握度、优先级、毕业判定
  waveModel.js            词表波次（分组）元数据
  shortcuts.js            自定义认词键位的规范化、校验和显示
  questionBuilder.js      四种练习题的构建与选项洗牌
  aiPreparation.js        可选 DeepSeek 进阶补全（六词一批）
  memorySketch.js         记忆图数据结构校验（保留能力，认词页不渲染）
  smoothButtonCorners.js  矩形按钮的圆角遮罩
  components/
    ImportView.jsx        三步向导、识别预览、AI 补全、文件读取失败后的 AI 整理
    StudyView.jsx         认词
    SpellView.jsx         拼写
    QuestionView.jsx      小练习
    StatusView.jsx        结算页 / 已掌握页
    ManagePanel.jsx       词表 / 设置 / 帮助三段式面板
    LearningLogControls.jsx  学习日志开关、范围、下载与清空
    InfoTip.jsx           统一的 info 图标 + 按需 tooltip
    AIPreparationControls.jsx
    MemoryPicture.jsx     本地 SVG 记忆图渲染器（当前未挂载）
  hooks/
    useLearningLog.js     日志生命周期、失焦和面板计时、管理操作
    useAppKeyboard.js     全局快捷键
    useQuietChrome.js     周边元素自动隐退
    usePronunciation.js   Web Speech 发音
    useThemePreference.js 外观偏好
  storage/
    learningStorage.js    词表与移出记录的持久化与校验
    learningLogStorage.js  日志 IndexedDB、过期清理和内存降级
    masteryStorage.js     掌握度的持久化与校验
  utils/
    deckData.js           词条规范化、旧存储字段兼容、Markdown 导出
    jsonDeck.js           固定 JSON 校验和模板
    importFill.js         导入时补全的提示词、解析、合并、校验
  data/baseDeck.js        内置 24 词示例词表
  prompts/                复制给 AI 的提示词模板（深度理解）
public/
  robots.txt              允许抓取并指向 sitemap
  sitemap.xml             首页与 /guide/ 的站点地图
  favicon.svg             闪电标记图标（另有 192/512 PNG 与 apple-touch-icon）
  og.png                  1200×630 社交分享图
  guide/index.html        静态使用说明页（自带样式、canonical、FAQ 结构化数据）
  guide/images/           说明页复用的两张界面截图
docs/                     现行技术文档、README 截图、本地验证目录
vocab.md                  内置词表的人工可读版本
Updates.md                面向用户和开发者的版本变更
AGENTS.md                 开发约定、交付要求与规格索引（每次任务开始先读）
```

## 3. 运行时架构

**单一 reducer + 一个 mode。** 状态机的 `mode` 取值是 `prepare | study | spell | pause | summary | quiz | mastered | empty`，视图完全由它决定，没有路由。

**副作用按归属放置。** `App.jsx` 协调词表和进度存储、学习页面的复制与下载、发音、DeepSeek 请求及 Undo 计时。导入页处理文件读取、导入提示词复制和步骤焦点，外观偏好由 `useThemePreference` 读写。

**事件分发里只计算一次 transition。** 学习相关的发音必须和触发它的那次按键同步，所以 `App.jsx` 先在事件处理器里算出下一个 state，念完再提交；不允许在 effect 里补发音（原因见[发音](#10-发音)）。

**Undo 是单个内存槽**，不落盘。加词表、改名、收起、删除词表、移出、找回、补全、重置共用它；离开页面即失效。

## 4. 数据模型与存储

### 卡片（card）

`src/data/baseDeck.js` 与导入结果使用同一个形状：

| 字段 | 说明 |
| --- | --- |
| `term` | 单词，展示用 Title Case |
| `pos` / `syllables` / `respell` | 词性、音节（`va·cant`）、注音（`[VAY-kunt]`） |
| `meaning` / `meaningZh` | 英文释义 / 中文释义 |
| `examples[]` | `{ sentence, focus }`，`focus` 必须是 `sentence` 的原样子串 |
| `wordOrigin` / `relatedWord` | 中文词源；对应词（`English word — 中文区别`） |
| `miniScenario` / `contrastScenarios[]` | 情景题与辨析题材料 |
| `distractors[]` / `usageTags[]` / `microScene` / `memorySketch` | 进阶补全生成的可选材料，可随导出往返 |
| `waveId` | 所属词表波次 |

### 稳定 ID

[`cardIdentity.js`](../src/cardIdentity.js) 的 `createCardIds()` 用 `term + pos + meaning + meaningZh`（非 legacy 波次再加 `waveId`）做 FNV-1a 哈希，同签名的重复词追加序号，得到 `card-<hash36>-<n>`。ID 是掌握度、移出记录、Undo 的锚点，**改这个签名等于让所有历史掌握度错位**，属于破坏性改动。

### 存储键

| 键 | 内容 | 版本 |
| --- | --- | --- |
| `flashvocab-3-assets-v1` | `{ version, sourceDeck, removedCardIds, waves }` | schema `2` |
| `flashvocab-mastery-v1` | `{ version, mastery }`，其中每词为 `{ streak, mistakes, fuzzy, lastSeen }` | schema `1` |
| `flashvocab-log-enabled-v1` | 日志自动记录开关，缺省开启，值为 `on` 或 `off` | — |
| `flashvocab-theme-v1` | `system` / `light` / `dark` | — |
| `flashvocab-shortcuts-v1` | `{ known, unknown }`，见[认词快捷键](#认词快捷键) | — |
| `flashvocab-deck-sort-v1` | 词表列表的 `newest` / `oldest` / `name` 排序偏好 | — |
| `vocab2-learning-v1` | 旧版词表与移出记录，只读、不删 | legacy |

- schema `1` 读入时迁移成无日期的 W1 波次，ID 与移出记录不变。
- 当前词表键缺失时才读 legacy 键。保存一律写当前键。词表或进度读取失败时保留原数据，提示并暂停本页保存。写入前比对读取时或上次保存后的原始值，支持 Web Locks 时串行执行检查和写入。其他页面已更新数据时停止写入并提示刷新。保存失败时在学习页和词表面板提示。
- 词表顶层结构错误或词条中有非对象项时拒绝整份。无效或重复的移出 ID 会被过滤。掌握度无法读取时使用空记录并提示，单词记录内的无效计数归零。无效的外观值回退到跟随系统。
- 默认选中「认词+拼错词」，每轮只拼刚才判为「不认识」的词。换词表会保留手动选择的模式，刷新页面或重置学习后恢复默认。
- 刷新会重置队列、当前卡、答案展开、拼写输入、会话内学习设置、Undo 和 API key。词表、掌握度、外观选择和自定义认词键位从各自的存储键恢复。

「全部词表」默认按 `createdAt` 从新到旧展示，无导入时间的词表在两种时间排序中都排在末尾，保持彼此的原顺序。按名称用 `Intl.Collator` 做数字自然排序，例如 W2 排在 W10 前面。切换排序只改变展示顺序。新导入的词表生成默认名称时会跳过已在使用的编号。

「多选」以词表 ID 记录勾选，排序时保留，退出多选或关闭面板时清空。「复习所选」将所选组标记为在背，其余组收起，沿用现有词表存储。重建学习队列时，将所选组已掌握词的连续答对次数归零，已移出的词仍跳过。「撤销切换」恢复原词表状态、掌握度和学习现场。

确认删除一组或多组词表后，一次移除对应的词、移出记录和掌握度。删除收起的词表时保留学习现场，若正在做小练习则返回学习页。删除在背词表会根据其余在背的词表重建学习队列；没有在背的词表时回到导入页，仍可用「词表」打开剩余词表。删除最后一组会进入首次导入页，顶部工具栏仍可撤销。一次「撤销删除」恢复本批删除前的词表、记录和学习现场。

### 学习日志

`App` 在同步发音和提交学习状态后，将前后状态及已接受的操作交给 [学习日志](../src/learningLog.js)。日志只提取需要的字段，不重新运行 reducer，也不保存原始 action、API key、提示词、剪贴板内容或拼写输入。学习算法变动时更新 `ALGORITHM_VERSION`，导出结构变动时单独维护 `schemaVersion`。

- IndexedDB `flashvocab-learning-log` v1 按 `sessions`、`exposures`、`events` 存储。记录有独立主键及时间索引，展示和事件按场次索引。操作按序增量写入，查询、清空排在已接受的写入之后。离页时用 `sessionStorage` 的 `flashvocab-log-exit-v1` 临时保存尚未完成的批次，恢复页面时按原 ID 补写。数据库不可用时新记录仅在当前页面保留，仍可导出。
- 启动、每天及导出前清理早于 90 天的记录。删除词表、重置、替换示例不清日志，有记录时保留「词表」入口。清空日志独立确认、不可撤销，废弃旧复制回调，保留记录开关及词表进度。
- 初次展示先计时，首次操作再关联场次。暂停记录、离页或 30 分钟无操作结束场次。最近一次按实际学习活动选取，跳过纯管理操作。7 天和 90 天均按导出时刻向前滚动，保留混刷顺序。文件包含 `metadata`、`sessions`、`decks`、`exposures`、`events`，见[字段说明](../src/learningLogExport.js)。导出时保留当时的名称、ID 变化和撤销关联。
- 同场次按 `seq` 关联展示与操作。每次展示的 `initial` 和 `final` 分别表示第一次选择和前进时的判断，未完成时 `final` 为空。按 `scored` 区分是否计分。加练队列的词数含当前加练，待加练次数为剩余次数之和。重复间隔按同场次同卡片两次展示之间的认词卡数计算。
- 面板打开、失焦和页面不可见时暂停有效计时。复制事件在点击时绑定 `exposureId` 和答案阶段，普通复制与深度理解提示词分开记。异步回调只更新原事件，失败时标明展示了手动复制入口。拼写只记首答、看答案及完成情况，小练习记题型与首答结果。

## 5. 学习算法

### 一轮的队列

`buildRoundCardIds()`：

1. 过滤：移出的词、认词模式下已毕业的词、`hidden && dueRound > round` 的词。
2. 洗牌（可注入 `random` 以便测试）。
3. 认词模式再按 `compareMastery` 稳定排序：**不熟（weak）→ 未练（unseen）→ 渐熟（steady）**，同档内按 streak、错误次数、上次见面时间。
4. 如果第一张恰好是上一队列结束时的词，优先换成同一优先级里的另一个词。

### 休整（rest）

`recordReview()` 每张卡每个模式独立记 `{ streak, hidden, dueRound, lastScoredRound }`：

- 答对：`streak + 1`；`streak + 1 >= 2` 时进入休整，`dueRound = round + 2`（**歇一整轮，再下一轮回来**）。
- 休整中的词答对：继续休整，重新排到 `round + 2`。
- 答错：`streak = 0`，清掉休整与 `dueRound`，只释放当前模式。
- 同一轮内同一张卡重复出现不会重复计分（`lastScoredRound` 拦截）。

加练（第一遍标「不认识」后本轮内的两次额外曝光）走另一条路径，**不计分、不影响休整**，所以刷两遍不会把词刷成「掌握」。加练次数显示在底部的「再练一遍」进度中。新导入或载入示例词后的第一张卡显示一次「先想意思，再选认识或不认识。」；该提示由 `App` 内存状态控制，第一次选择后与新导入通知一起收起，不进 reducer 学习数据、不持久化，Undo 会清掉该提示。

轮末结算只把首判结果显示为「认识 X · 不认识 Y」和可选拼写结果；掌握度默认给一句动态概况，四档原数字放在 `details` 中，界面标签为「不熟 / 未练 / 渐熟 / 已掌握」，计算不变。「切换词表」由 `App` 直接打开词表面板，不进入导入 reducer 分支，关闭面板仍回到原结算页。

### 掌握度与毕业

`mastery.js`：

- 只有认词首判和小练习首答进掌握度，拼写和加练不进。
- `streak >= 3` 毕业（连续三次独立轮次/题组答对），毕业词从认词队列移除，可手动找回，找回会重置 streak 和休整。
- 优先级函数 `masteryPriority()`：`weak(0) < unseen(1) < steady(2)`。

### 空轮保护

`findNextUnscoredCardIndex()` 找不到未计分的卡时返回 `-1`，认词还会先完成待做的加练。进入下一轮时，reducer 以当前卡片最远的休整到期轮次限制搜索次数，达到上限时按有效卡片重排，跳过休整限制。

### 认词快捷键

默认用 `KeyboardEvent.code` 匹配 `KeyQ` / `KeyE` 的物理键位。录入自定义键位后，两项都按 `KeyboardEvent.key` 产生的字符或键名匹配。`App.jsx` 读写自定义设置，`shortcuts.js` 统一录入、匹配和读取时的键值规则。「恢复默认」移除自定义设置，配置无效时也使用默认键位。

在 `ManagePanel.jsx` 中，点击按键会聚焦到录入按钮。`Tab` 和 `Shift+Tab` 原生移动焦点并结束录入，`Esc` 取消。两项键位必须不同。认词按钮和操作速查用同一套键位标记。

认词默认使用 `Q` / `E`，可在设置中修改，答案页沿用相同按键：

- 未展开：`Q` 认识、`E` 不认识，两者都展开答案。
- 已展开：`Q` 按当前判断继续下一词（`onAdvanceStudy()`）；`E` 以「不认识」继续（`onAdvanceStudy(false)`），即把认识改判成不认识并前进。由「不认识」展开的答案再按 `E` 仍以同一个「不认识」前进，`lastScoredRound` 与 `firstScore` 拦截保证只计一次、只排一次加练。主按钮显示本次判断对应的键：认识后显示 `Q`，不认识后显示 `E`。
- 小练习的 `N` 和数字键独立于认词键位。认词时用 `←` 回看、`Delete` / `Backspace` 移出；拼写时用 `Esc` 暂停。
- 开启「认识直接下一词」后 `Q` 直接推进，不出现答案页；`E` 仍是两步。

`useAppKeyboard.js` 只判断 `revealed`，是否可推进由 `advanceStudy()` 和 reducer 自己校验；按键仍先走 `onLearningKey()` 再 dispatch，发音与脏标记隐藏保持同步。

### 拼写输入

`SpellView.jsx` 在拼写框内取消输入法组字，遇到输入法接管的字母键时用 `KeyboardEvent.code` 恢复英文，并在当前光标或选区插入。普通英文输入沿用浏览器的输入框。判分时将连续空白统一为一个普通空格，不修改词条及卡片 ID。拼写框接受拉丁字母、ASCII 可见字符、空格和常用弯引号、长短横线，拒绝组字产生的文字和中文输入。移动端用 `inputMode="email"` 提示浏览器提供适合输入拉丁字母的键盘。

## 6. 导入管线

正式导入统一调用 `src/utils/jsonDeck.js` 的 `parseJsonDeck()`。上传只接受 `.json` 文件并调用 `file.text()`；粘贴和 AI 转换结果走同一校验。JSON 必须是非空数组，每项 term 是非空字符串，meaning / meaningZh 至少一个非空。解析前会先拆掉**一层**最外层代码块：AI 回复常用 ` ```json ` 包住数组，粘贴整段即可；代码块外仍夹带说明文字会被拒绝。同模块的 `JSON_TEMPLATE` 用于 AI 提示词模板，字段名固定，不接受别名或包装对象。

可选文本字段必须是字符串，examples 必须是 sentence/focus 对象数组且 focus 在 sentence 中原样出现（允许空 focus）；distractors/usageTags 是字符串数组；contrastScenarios 是 scenario/answer/explanation 对象数组。未知自定义字段保留。校验整份通过才进入预览，一条有错就整份拒绝并指出序号和字段，不静默跳词。预览不保存，明确开始才提交。

`deckData.js` 负责词条规范化和 Markdown 导出。读取已有本地词表时，它兼容旧字段名并修复被误存为单个例句的英文定义。非 JSON 材料可用 AI 整理入口转换为固定 JSON 再核对。Markdown 导出供阅读，词表备份与再导入使用 JSON。「全部词表」每组可单独导出 JSON，`buildExportDeck()` 按 `waveId` 筛选并排除已移出词；「备份与导出」仍提供全量 JSON 和全量 Markdown。单组文件是词条数组，重新导入会新建一组，不恢复原组名或学习进度。

### 首次上手

导入第 1 步默认展开「用 AI 整理词表」，先给两步人话动作，再显示「粘贴 / 文件」选择器；粘贴占位只写「在此粘贴 AI 回复」。复制 `buildWorksheetPrompt()`，把自己的词表文件或文字连同提示词发给 AI，再把返回内容贴回下方。隐私事实收进标题旁的 `InfoTip`。文件 input 始终挂载，点击「文件」在同一用户事件中调用 `fileRef.current.click()` 立即打开系统选择器；drop-card 保留拖放和重新选择，文案不要求学生理解 JSON，但文件限制不变。提示词同时覆盖文件与文字材料，不要求应用上传源文件，也不需要 API key。文件读取失败时仍保留页内粘贴 AI 回复的备用面板。

`ImportView` 的 `learnerError()` 只把原始校验错误映射成带词条位置的人话，不修改 `parseJsonDeck()`。主导入、补全和备用回复失败后，`RevisionAssist` 调 `buildRevisionPrompt(reply, issue)`，把上次回复、原始问题和同一套输出规则复制给 AI；剪贴板失败时可展开手动复制。核对页、认词和拼写统一显示「缺中文释义」「缺英文释义」。

首次打开时顶部只显示品牌。导入向导依次为「导入 → 核对 → 开始」，输入与核对阶段切换时焦点移到新标题。核对页显示词数、含中文释义的词数和前五个词，更多词可展开。补全资料可跳过，点击「开始背这 N 个词」直接进入认词。

导入或加载示例后，第一张未翻开的卡显示一次思考提示，完成第一次判断后收起。从一组词的学习中打开添加流程，可用「返回学习」回到原现场。新增后可撤销，恢复原来的学习现场。

## 7. 导入时的 AI 补全

`src/utils/importFill.js`，纯前端、不联网——它只生成可复制的文字，并接收用户粘回来的文字。

| 函数 | 职责 |
| --- | --- |
| `needsFillMaterial(entry)` | 判断一个词是否缺「中文 / 英文释义、可出题的例句、对应词、辨析材料」 |
| `buildFillPrompt(entries)` | 只列缺资料的词，要求 AI 把固定 JSON 数组放进一层代码块输出（词义、词源、对应词、两组原形例句/重点、情景、辨析） |
| `buildWorksheetPrompt()` | 支持文件或文字材料：先要求 AI 完成配对，再按同一套字段输出；sentence/focus 必须包含 term 的精确字符串，并给出 Boo、Have a blast、Enamor 示例，防止只写变形或牺牲语法；辨析 answer 只能属于 term/relatedWord 这一对 |
| `buildRevisionPrompt(reply, issue)` | 带回上次回复与原始问题，要求保留原词和正确资料、完整重改，仍使用同一 JSON 模板和规则 |
| `parseMaterialReply(text)` | 调用 parseJsonDeck，同正式导入使用一套严格 JSON 校验 |
| `mergeFilledEntries()` | 按词（大小写不敏感）只填缺失字段，不覆盖已有内容 |

三种提示词都要求新写的两条例句沿用词表给出的词义。目标词以外尽量用 A2 左右的日常词，允许一个简单从句。模型写完后要遮住目标词，检查能否从句中的动作、原因或结果推断词义。阅读难度属于生成要求。

合并校验（任一不通过就丢弃该词该字段，不写入）：

- 例句必须包含**原形**词，且 `focus` 能在句中验证；
- 情景不得出现目标词或对应词（出现等于把答案写在题面上）；
- 辨析答案必须属于目标词和它的 `relatedWord`；
- 只有字段标签、没有任何词条起头的回复视为格式错误，防止把 `POS:`、`Meaning (ZH):` 写成伪单词。

返回值 `{ filled, remaining }`：完整 JSON 数组内的部分词条批次可以接受；语法截断则整份拒绝，面板保持打开并允许再次复制补齐剩余词；全部补齐后面板收起。

## 8. 可选的 DeepSeek 进阶补全

`src/aiPreparation.js`，与上一节互不依赖：

- 端点 `https://api.deepseek.com/chat/completions`，默认模型 `deepseek-flash`，用户可改。
- 只在「词表 → DeepSeek 自动补全（进阶）」里出现，导入流程永远不会等它。
- 六词一批，请求记忆短句、记忆图结构化数据、干扰词、用法标签、短情景与双向辨析；返回按 JSON 严格校验（词条身份、长度、focus 例句、两个辨析答案）。
- 新写的例句采用与导入相同的阅读难度和语境线索要求，已有可出题例句会保留。
- API key 只存在 `App` 内存里，不进 deck state、不进导出、不进 localStorage，刷新即清空。
- 整批成功才应用；失败、取消、超时或期间词表发生变化都保留原词表，不自动重试。
- 确认应用后，按补全前后的卡片 ID 对应关系迁移掌握度和移出记录，再用更新后的词表重新开始本轮学习。「撤销补全」一次恢复原词表、掌握度、移出记录和学习现场。

## 9. 题目生成

`src/questionBuilder.js` 在**进入每道题时现场生成**，不读取导入时预置的选项位置：

| kind | 题干 | 答案 | 干扰项来源 |
| --- | --- | --- | --- |
| `mcq` 看释义选词 | `miniScenario`，缺则 `meaning` / `meaningZh` | `term` | 对应词 → `distractors` → 当前词表随机，最多 3 个 |
| `scenario` 看情景选词 | 例句里把目标词按整词替换成 `____`（不猜变形） | `term` | 同 `mcq` |
| `bank` 填搭配 | 仅遮住例句中的目标词，保留搭配其余部分，跳过重点短语中没有完整目标词的例句 | `term` | 当前词表全部不同词 + 至多 3 个旧表/对应/高混淆词 |
| `contrast` 辨析易混词 | `miniScenario` / `contrastScenarios` 分界线情景 | 二选一 | 目标词与其对应词，位置每次洗牌 |

材料不足时构造器返回 `null`，视图显示缺料原因和补全入口，而不是出一道坏题。看释义（mcq）的答后解析只含目标词的 `meaningZh` / `meaning`，看情景（scenario）显示完整原句加上述词义；两者都不追加未在题中出现的 `relatedWord`，对应词辨析只留给 contrast。选项每次进入重新洗牌；数字键 `1`–`9` 只映射前九项，其余走原生 Tab / 点击。看释义（mcq）和看情景（scenario）额外显示固定快捷键 5 的「不知道」，即使只有两个词选项也用 5；普通词选项仍是 1–4。该选项不进组题/干扰词数组，以布尔 false 作为独立选择值，不会与字符串单词冲突。reducer 仅在这两类题接收它，按一次错误调用 recordMastery、清零连续正确次数并显示正确答案，N 正常继续；词库题的 5 仍选第五个词。作答后所有选项立即锁定，防止重复计分。从全部掌握或结算页进入练习后，返回时重新核对掌握度，失去掌握状态的词会回到认词队列。

## 10. 发音

`src/hooks/usePronunciation.js`，几个必须守住的点：

- 学习动作触发的语音必须**在该事件的同步栈里**调用 `speak()`，不能在 effect 里补。
- 激活中的 `utterance` 保持引用直到 `end` / `error`，释放靠事件，不靠 React cleanup。
- **不要**在空闲或 cleanup 里调用浏览器全局 `speechSynthesis.cancel()`：Strict Mode 和 Vite HMR 的正常 cleanup 会把 Chromium 进程级的 TTS 顶住，刷新页面也修不回来，只能整个重启浏览器。
- 选音优先 `Google US English`，其次自然的 macOS / Microsoft 美式语音，排除 Albert、Whisper、Zarvox 这类效果音。
- 播放态是按钮自己的动画类（`is-speaking`），不是文字提示；另有一条视觉隐藏的 `aria-live` 行给读屏。
- 4 秒内没有 `start` 事件就收起动画并显示失败提示，只有最新一条 utterance 有权限清除状态。
- `speechSynthesis.speaking === true` 不能证明真的出声，验证必须同时记录 `start` 与 `end` / `error` 并用耳朵听一次。

## 11. 测试与 CI

```
npm run lint        ESLint（eslint.config.js）
npm run test:unit   node:test，纯逻辑、解析、存储、hooks
npm run test:ui     Vitest + jsdom + Testing Library，src/*.test.jsx
npm run build       Vite 生产构建
npm run check       以上四步串联，交付门槛
```

当前基线：**100 项 Node 测试、100 项 UI 测试、ESLint、生产构建全绿**（2026-12-18 存储与练习修复，见 [Updates](../Updates.md)）。

测试与模块同目录（`*.test.js` / `*.test.jsx`），UI 环境配置在 `src/test/setup.js`。逻辑测试注入固定 `random` 和固定时间，不依赖真实随机数。

`.github/workflows/ci.yml`：push 与 PR 触发，ubuntu-latest + Node 22，`npm ci` 后跑 `npm run check`。

涉及布局、发音、导入的改动要在真实浏览器里验证生产构建。把截图和日志放在 Git 与 ESLint 都忽略的本地目录 `docs/validation-<date>/`，把实测结果与关键数据记入 [Updates](../Updates.md)。历史验证链接在对应日期的更新条目。

## 12. 构建、部署与维护

- `npm run build` 生成 `dist/`，该目录**被 git 跟踪**；改了 `src/` 就要重新构建并一起提交，否则线上和仓库不一致。
- 深度理解提示词模板在 `src/prompts/deep-understanding.md`，由 `App.jsx` 以 `?raw` 打进 JS bundle；复制时应用只在模板后追加 `当前单词：<term>`，模板本身不含词条。改模板后重新构建并提交 `dist/`，推送后托管平台从源码重新构建，线上才生效；只改提示词不需要动应用代码。
- 线上是纯静态托管 `bdc.isaacbao.cn`，没有服务端，也没有环境变量；`index.html` 内联一段读取 `flashvocab-theme-v1` 的脚本，在首帧前定好主题，避免闪白。
- 文档纪律（见 [AGENTS.md](../AGENTS.md)）：行为有改动时，同步更新受影响的规格文档和 `Updates.md`。测试数变化时，用本次检查的实际结果更新[测试基线](#11-测试与-ci)。
- 文档里有编号摘要时，每个编号都要锚到对应详述段落。

### 12.1 搜索收录（Google SEO）

静态 SEO 面由三部分组成：首页 `index.html` 的 head、`public/` 下的抓取文件、以及独立的 `/guide/` 说明页。

- **首页 head**：`title` 用「闪词 FlashVocab｜把单词表放进来，三分钟开始背」，`description` 说清场景和「数据仅保存在本机」；`canonical` 固定 `https://bdc.isaacbao.cn/`；`robots` 为 `index, follow` 并放开大图预览；OG/Twitter 共用 `/og.png`。JSON-LD 用 `@graph` 声明 `WebSite`、`Organization`、`WebApplication`，`@id` 分别是 `https://bdc.isaacbao.cn/#website`、`#publisher`、`#app`，改结构时保持这些锚点稳定，别让实体引用断掉。
- **抓取文件**：`robots.txt` 允许全部抓取并声明 sitemap；`sitemap.xml` 只列首页与 `/guide/`。改动首页或说明页内容后同步更新对应的 `lastmod`，不要加不存在或有重定向的 URL。
- **`/guide/` 说明页**：纯静态 HTML，不依赖 JS；有独立的 title/description/canonical/OG、`WebPage` + `BreadcrumbList` + `FAQPage` JSON-LD，正文覆盖适用场景、导入、词表格式、键位、复习、小练习、数据存放和 FAQ。页面文案必须与当前行为一致；功能变化时先改说明页，再 bump sitemap。站内链接指回首页；线上 `/guide/` 与 `/guide` 都直接返回说明页（Vercel 静态托管），canonical 固定为带斜杠的 `https://bdc.isaacbao.cn/guide/`。
- **图标与分享图**：`favicon.svg` 与 192/512 PNG 是闪电标记，`og.png` 是 1200×630 的社交卡；品牌或 slogan 变化时重新生成，并同步 OG 的 `og:image:width/height`。
- **搜索引擎收录**：代码只负责可抓取与结构化数据；Google Search Console 的域名验证、提交 sitemap、请求编入需要站点所有者操作。验证 token 的 `google-site-verification` meta 标签尚未加入仓库，验证后按需补到 `index.html`。

本地验证：`npm run build` 后 `python3 -m http.server 4173 --directory dist`，确认 `/`、`/robots.txt`、`/sitemap.xml`、`/guide/`、`/favicon.svg`、`/og.png` 返回 200 且类型正确；再用 Chrome 检查 1280/390 宽度、明暗两种模式没有横向溢出、图片加载正常、控制台无报错。真实 Chrome 证据在 [validation-2026-10-31](https://github.com/Ganzhe2028/FlashVocab/blob/76e50de1469a2b1b80d41d952cb64ee62971fa8e/docs/validation-2026-10-31/README.md)。

## 13. 常见改动的落点

| 想做的事 | 先看这里 |
| --- | --- |
| 改认词 / 拼写流程 | `learningAlgorithm.js` 的 reducer，再核对 `App.test.jsx` |
| 改认词键位 | [认词快捷键](#认词快捷键)、`shortcuts.js`、`hooks/useAppKeyboard.js`，再核对 `App.test.jsx` |
| 改学习日志 | [学习日志](#学习日志)、`learningLog.test.js` 和 `App.test.jsx` |
| 改休整、毕业、排序规则 | `learningAlgorithm.js` 的 `recordReview` / `buildRoundCardIds`、`mastery.js` |
| 改正式导入的格式或校验 | `components/ImportView.jsx` 读取文件或粘贴内容，`utils/jsonDeck.js` 统一校验 JSON，配套 `jsonDeck.test.js`。本地旧词表兼容和 Markdown 导出见 `utils/deckData.js`。 |
| 改 AI 补全的提示词或解析 | `utils/importFill.js`，校验规则是硬约束，放松前先想清楚会不会写入坏数据 |
| 改深度理解提示词（Shift＋单击复制） | `src/prompts/deep-understanding.md`；复制时自动追加当前单词。改完 `npm run build` 并提交 `dist/`，推送后托管平台重新构建才会生效 |
| 加一种题型 | `questionBuilder.js` 加构造器 + `QuestionView` 加渲染 + 结算页入口 |
| 改文案 / 布局 | 组件 + `index.css`，注意 390px、280px、200% 放大和减少动态效果四种状态 |
| 改 SEO / 收录相关 | `index.html` 的 head、`public/` 的 `robots.txt`/`sitemap.xml`/`guide/`，按 [12.1 搜索收录](#121-搜索收录google-seo) 本地验证。改动说明页时更新 sitemap `lastmod`。 |
| 换存储结构 | `storage/*` 与[数据模型与存储](#4-数据模型与存储)；必须写迁移，并且不能改卡片 ID 的签名 |

### 认词页布局

认词页由 StudyReadingArea 管理正文滚动。ResizeObserver 观察窗口和正文尺寸，结合滚动位置决定是否显示底部 64px 渐隐。切换词条或进入下一次加练时回到顶部。StudyActions 位于进度条上方，两按钮平分宽度，单按钮占满整行。

### 按钮圆角

主按钮、次按钮、危险操作、认词和小练习选项、顶部矩形工具按钮、导入分页、文件拖放区及设置里的按钮式选项，沿用各自的 `border-radius`，并应用 [Figma 的 60% Corner smoothing](https://www.figma.com/blog/desperately-seeking-squircles/)。圆形按钮、胶囊开关、输入框和普通卡片沿用各自原有的样式。

[`smoothButtonCorners.js`](../src/smoothButtonCorners.js) 定义控件选择器并按尺寸生成贝塞尔曲线接圆弧的 SVG 遮罩，[`index.css`](../src/index.css) 用它绘制填充和描边，保留原生焦点轮廓。空间不足时缩短平滑部分。强制颜色模式或浏览器缺少遮罩、尺寸监听能力时使用原生圆角。见[生产构建验证](https://github.com/Ganzhe2028/FlashVocab/blob/76e50de1469a2b1b80d41d952cb64ee62971fa8e/docs/validation-2026-12-01-button-smoothing/README.md)。
