# Repository Guidelines

> MUST DO：Things that must be done: Every time there is a modification or update, the corresponding document content must also be updated. Every time a task begins, one needs to re-read the document.

### Documentation surface

- `README.md` is the user-facing product intro. Keep it readable by someone who has never opened the app: no internal vocabulary (wave, cold store, reducer), and keep it in step with shipped first-use copy.
- `docs/TECHNICAL.md` is the implementation reference (architecture, data model, learning algorithm, import pipeline, question building, pronunciation, testing, deployment). Update the affected section whenever a contract changes, and update its test baseline whenever `npm run check` totals change.
- `docs/screenshots/` holds the three README screenshots (`import.png`, `study.png`, `practice.png`): 1280×800 at 2× from a production build with a clean demo deck. Re-capture them when the first-use, recognition, or practice screens change.
- `index.html` is the static SEO shell: title, description, canonical, Open Graph/Twitter tags, icon links, `WebSite`/`Organization`/`WebApplication` JSON-LD, and a `<noscript>` fallback all live there. `public/` holds `robots.txt`, `sitemap.xml`, `favicon.svg`, the icon PNGs, `og.png`, and the static `/guide/` usage page. Keep the guide page in step with shipped behavior, and bump the sitemap `lastmod` when its content changes.

### Active redesign spec (2026-10-19)

`docs/flashvocab-redesign-2026-10-19.md` defines the next-stage direction (wave lifecycle, judgment-driven exposure, question-type matrix, mastery model). Implementation work follows that spec; when behavior ships, update both that document and this file per the MUST DO rule. Delivered changes are tracked in that document's implementation section; otherwise the 3.0 contract below remains authoritative.

### Import-first usability pass (2026-10-27)

`docs/flashvocab-import-first-2026-10-27.md` records the current first-use contract. It supersedes earlier copy and behavior for the one-minute guide, contextual first-card prompts, import-time DeepSeek preparation, the old header/panel navigation, and scenario learning as the first screen of a new wave. The approved import path is a three-step wizard with one primary action per step: (1) choose file or paste, (2) confirm the recognized words, (3) start learning. As of 2026-10-29, all import and AI-fill inputs require a pure nonempty JSON array using canonical field names; term plus at least one meaning are required. `src/utils/jsonDeck.js` owns validation and the downloadable template. Other formats use the explicit AI-to-JSON conversion path. JSON syntax/shape failures reject the entire batch with an entry-specific error, never extracting or silently dropping partial data.

Current first-use, import, settings, and header behavior are defined by that document. `docs/flashvocab-3-*`, `docs/flashvocab-next-user-flow-*`, `docs/goal-*`, and `docs/uiux-review-*` are historical sources; they do not override current behavior.

### First-run handoff and learning copy pass (2026-11-26)

The AI handoff is default-open as "用 AI 整理词表" with two plain-language steps; paste and file labels avoid schema jargon while `.json` and strict `parseJsonDeck()` validation remain unchanged. `ImportView` maps raw validation failures to entry-specific learner language without partially importing. Main import, fill, and fallback replies expose "复制给 AI 重改" through `buildRevisionPrompt()`, which carries the original reply, raw issue, and the same canonical output rules. Preview starts with "开始练这 N 个词" and fills through "让 AI 帮忙补全".

A new import/sample shows one pre-reveal thinking prompt on its first card; the first choice dismisses it and the import toast without affecting other Undo toasts. Practice exposures show their count in the "再练一遍" progress indicator. Summaries lead with "认识 X · 不认识 Y", optional first-attempt spelling, and one mastery sentence; four mastery counts stay in an opt-in disclosure. Actions are "再练一轮 / 换一组词 / 小练习". Switching opens the deck panel directly and closing returns to the same summary. Preview/study/spell explicitly say "缺中文释义" or "缺英文释义". Import notices omit wave codenames; sample notices distinguish first load from replacement.

Evidence and 1280×800 light before/after screenshots plus silent workflow videos live in `docs/validation-2026-11-26-first-run/`; demos use fixed local replies and never contact third-party AI.

## FlashVocab 3.0 Current Implementation (2026-10-27)

The completed rewrite is recorded in `docs/flashvocab-3-rewrite-plan.md`; its architecture and learning contract remain authoritative except where the current spec or this file overrides. The design brief and user-flow document preserve historical design context; do not restore removed 2.x behavior such as the `rest` choice screen, familiar-mode switch, return cap, shuffle switch, route system, or persistent learning snapshot.

### Architecture and source ownership

- `src/App.jsx` composes the one-page reducer application and owns storage, clipboard, speech, and download side effects. `src/learningAlgorithm.js` owns stable IDs, independent study/spell scoring, shuffled queues, bounded empty-round advancement, and the single Undo slot.
- The mode set is `prepare | study | spell | pause | summary | quiz | mastered | empty`. Current views are `ImportView`, `StudyView`, `SpellView`, `QuestionView`, `StatusView` (including cycle summaries and graduation), and one right-side `ManagePanel`. `src/components/InfoTip.jsx` is the on-demand explanation control: a labelled info-icon button whose tooltip opens on hover, focus, or click and closes on blur or Escape.
- `useAppKeyboard`, `useQuietChrome`, `usePronunciation`, and `useThemePreference` isolate shortcuts, peripheral hiding, Web Speech, and appearance selection.
- `src/data/baseDeck.js` is the built-in deck source; `src/utils/deckImport.js` owns ZIP/DOCX/XLSX text extraction, tolerant teacher-list parsing (pairs, numbering, POS, phonetics, tables, split lines, Chinese-first rows), definition-versus-example classification, legacy repair of a lone definition stored as an example, and export normalization; `src/utils/importFill.js` builds the learner-facing AI fill prompt for missing card and practice material (meaning, POS, etymology, counterpart, exact-base-form examples with focus, scenario, contrast), accepts only canonical JSON through `jsonDeck.js`, merges replies without overwriting existing fields, validates examples/scenarios/contrast answers, reports remaining gaps, retains the historical worksheet detector and builds the explicit JSON conversion prompt; `src/storage/learningStorage.js` owns validated asset persistence.
- `src/questionBuilder.js` builds live definition MCQ, example-based scenarios, focus-cloze word banks, and counterpart contrast questions; `QuestionView` renders choices, feedback, and quiz results. Options are generated when each question is entered, never read from prebuilt imported options. Scenario masking replaces whole target occurrences and does not guess inflections. Word banks blank an exact supplied focus and include all distinct active-wave terms plus up to three available old-wave/counterpart extras; removed words stay excluded. Contrast requires relatedWord plus miniScenario or contrastScenarios, shuffles the pair, and validates supplied answer keys against that pair.
- `src/mastery.js` owns per-word knowledge priority and graduation; `src/storage/masteryStorage.js` validates and persists only streak, mistakes, fuzzy count, and lastSeen under `flashvocab-mastery-v1`.
- `src/waveModel.js` owns wave metadata and recorded creation dates. Stable IDs include non-legacy wave IDs so the same term can belong to separate waves; legacy IDs and removals do not change during migration.
- `src/aiPreparation.js` fills optional current-wave materials through native fetch to DeepSeek. It is offered only inside the deck panel, after words already exist; importing never requires a key or waits for AI. `AIPreparationControls` keeps the API key only in App memory; credentials never enter deck state or persistence. Six-word batches validate coverage, term/index identity, JSON completion, picture length, focus examples, and both contrast answers before any source update. Failed, canceled, timed-out, or stale requests leave assets unchanged. Applying current-wave material resets the current session, remaps identity-derived mastery/removals, and is undoable.
- `src/memorySketch.js` validates fixed icon/short-label picture data and supplies meaning-specific sketches for the 24 built-in terms; the retained `MemoryPicture` renderer is not mounted by recognition after the 2026-10-26 rollback. Picture data remains compatible with preparation and export.
- Tests live beside their modules. `src/App.test.jsx` covers UI behavior, `.test.js` files cover pure logic and hooks, and `src/test/setup.js` configures the UI test environment.
- `index.html` owns the static shell and the crawlable head contract; `public/robots.txt`, `public/sitemap.xml`, `public/guide/index.html` and the icon/OG assets are copied verbatim into `dist/` by Vite. The `/guide/` page is plain HTML with its own inline CSS, `WebPage`/`BreadcrumbList`/`FAQPage` JSON-LD, a canonical URL, and links back to the app; it is the long-form indexable page for Google.
- `dist/` is tracked and regenerated by `npm run build`; `node_modules/` is generated and must not be edited. Document any new top-level tooling or source directory here.

### Current learning behavior

Recognition keeps its actions above the progress bar in two equal columns. A lone Next spans both. Only the reading area scrolls, with a 64px bottom fade while more content remains. Each new encounter starts at the top.

- Spelling defaults to the current recognition round's unknown words. Settings also offer recognition alone or all-word spelling. Deck changes retain the selected mode. Reload and progress reset restore mistakes-only spelling. An already started or paused spelling queue is retained. In each mode, two correct results in distinct rounds hide a word for exactly the next complete round (`dueRound = scoredRound + 2`). A successful return rests it again; a failed return releases only that mode. Every due word returns, and all-empty scheduling is bounded.
- After a cycle, a summary separates known/unknown first judgments, any first-attempt spelling results, and weak/unseen/steady/graduated mastery counts from the same learning state. Practice repeats and retries never inflate counts or replace a first failure. Enter continues the already scheduled next round.
- Summary actions have two levels: continue/switch-list first, then a labelled two-by-two practice grid; each practice button carries only its title. Practice-button layout overrides generic button alignment and spacing. The deck panel's collapsed "专项练习" section opens the same four modes without changing learning state.
- Sample loading says the examples were loaded for a first visitor; replacing an existing library explicitly says it was replaced. Panel and toast feedback share that context.
- Missing contrast material points to both the import-time copy-paste fill and the deck panel's advanced path, without exposing JSON field names in learner-facing feedback; missing-scenario guidance appears only when that practice is opened.
- Word-bank labels use Title Case for a consistent display; answer comparisons, original term fields, IDs and exports keep source values.
- Word banks show numeric-key badges on the first nine choices only; later choices retain native Tab/Enter and pointer access. A keyboard-shortcut `InfoTip` beside the heading carries the shortcut note, and no extra-word count is displayed.
- Recognition presentation follows the pre-redesign `b35ef9a` baseline: full examples return below definitions, origin and counterpart share a collapsed disclosure, and no memory picture or microScene is displayed. Header accessibility, wave management, practice modes and other unrelated behavior remain current.
- Missing part-of-speech metadata does not render a placeholder in recognition or spelling. The metadata row is omitted when both part of speech and respelling are absent; supplied pronunciation remains visible independently. Missing meanings use the explicit labels "缺中文释义" and "缺英文释义" in preview, recognition, and spelling.
- Recognition and spelling feedback display syllable separators as `·`, including hyphenated imported syllables. Completion prompts request `·`; source fields, IDs, exports, and respelling stay unchanged.
- Recognition uses only Q known and E unknown; both reveal definitions and selected examples with origin/counterpart folded. The answer page keeps the same two keys, with no N/M: Q advances with the current judgment, and E advances as unknown, correcting a “known” judgment (the “忘记了” button carries E). Its hover border uses the theme’s coral accent. W is inactive, and non-boolean recognition judgments are ignored. Historical fuzzy mastery values remain readable without creating new fuzzy results. ← reviews, and Delete/Backspace moves a word out.
- The optional "recognized words advance directly" setting defaults off and resets with session preferences. When on, Q uses the same scoring/queue transition to commit immediately; E stays two-step. Next-card pronunciation remains synchronous in that Q event, and help does not offer the forgotten correction for this fast path.
- Each first unknown recognition result schedules two within-round practice exposures, normally after three other cards. Short or exhausted queues drain the remaining practices before spelling. Practices never score again or create further practices; remove and Undo retain their existing semantics.
- Review retains the round's first-judgment map. Removing the last pending primary/practice or spelling card completes that round without repeating already scored cards. Removing a different word keeps the paused spelling card aligned by ID and retains its first result; Undo restores the exact prior practice/queue scene.
- Graduation does not discard an already started/paused spelling queue or an all-word spelling round the user explicitly enabled. Practice repeats show their own measured 1/2 and 2/2 progress rather than a pending primary-card index.
- Quiz practice opens from cycle summaries or deck management and returns to the retained learning scene. MCQ draws up to three unique distractors from the active deck, prioritizes an in-deck counterpart, and shuffles positions on every entry. Small decks use available choices; absent required content produces a visible notice. MCQ answer feedback explains only the target word through its Chinese/English meanings; scenario feedback shows the complete example plus those meanings. Neither appends counterpart material that is absent from the question; relatedWord remains answer feedback in contrast practice. Keys 1–9 select the first nine choices; mcq/scenario additionally expose an unshuffled “我不知道” choice at key 5 (even with fewer than four word choices), represented by false outside the string option pool. It records one mistake, resets the mastery streak, reveals the correct answer, and requires N to advance. Bank key 5 still selects its fifth word; contrast is unchanged. All choices support native Tab/click, and each question accepts one scored selection.
- Knowledge priority uses first recognition judgments and first quiz selections, excluding spelling and within-round practice repeats. Weak words precede unseen words, then steady words; same-priority ties may shuffle. Three consecutive successful independent round/quiz encounters graduate a word from recognition. Find-back resets its streak and study rest state and is undoable. Non-graduated due cards still return under the existing rest contract.
- Import adds a named wave, keeps previous words and mastery, and cold-stores prior active waves. Recognition and MCQ use active waves only. The deck panel can rename a wave, select one wave, cold-store it, or revive all waves for semester review; revival includes graduates but respects removed words. Wave changes and imports share the existing Undo slot. A library with only cold waves opens preparation with access to its wave list.
- Every new or returning wave starts with recognition. Scenario practice is never a surprise first screen; it is available from the summary and the deck panel's "专项练习" section. Importing while mid-learning preserves the existing scene until the new wave is committed, and Undo from the import page restores that scene rather than the import form.
- Spelling uses a real input. An empty or wrong first submission records unknown and clears the input; the word must then be retyped correctly. Esc pauses the retained spelling queue.
- Automatic pronunciation defaults off. When enabled, recognition entry, Q/E reveal, N/M advance, and spelling submission speak through Web Speech. Manual replay remains available. Pointer actions release focus so global learning keys keep working; deliberate Tab navigation stays native and visibly focused.
- Recognition and spelling show Chinese first in the former large English style, followed by English in the former smaller Chinese style (position, size, weight, color, line height and letter spacing). Both use the same inherited system font. Recognition restores selected full examples and highlighted focus phrases; source data, exports and quiz questions retain their original language fields. `microScene`, `memorySketch`, `distractors`, `usageTags`, `miniScenario` and `contrastScenarios` still round-trip and support preparation, but no picture or usage-tag block is inserted into the recognition answer. AI preparation still requires an exact whole-target example and matching focus.
- Rounded rectangular buttons and button-like options use `corner-shape: squircle` for iOS-style continuous corners, with their existing `border-radius` retained as the fallback in unsupported browsers. Circular icon buttons, capsule controls, inputs, and non-button cards keep their previous shapes.

### Pronunciation contract and diagnosis

- Speech triggered by a learning action must be called synchronously inside that initiating event. Active utterances stay referenced until completion.
- App computes each reducer transition once in its event dispatcher, speaks before committing the next scene, and does not start learning speech from an effect. Asynchronous import/material completion does not initiate speech. Summary continuation, review, remove, Undo, and preference-driven study entry follow the same synchronous path.
- Voice choice prefers `Google US English`, then natural Microsoft/macOS American voices, and excludes novelty voices such as Albert, Whisper, and Zarvox.
- When no natural American voice exists, other English voices may be used. Missing English voices and playback errors keep visible text feedback in the study view's `.pronunciation-notice` directly under the metadata row; never reuse the negatively margined `.page-notice` for it. Active playback is shown without visible text: the speaker button gains `is-speaking`, animating its two path segments and an outward ring (static teal tint, border, and halo under reduced motion), while a visually hidden `aria-live="polite"` line carries "正在播放美式发音。". The replay control keeps its speaker SVG and stable `播放 … 的美式发音` accessible name. Utterance references are released by completion/error events, never by effect cleanup.
- Do not call browser-global `speechSynthesis.cancel()` while idle or from React cleanup. Strict Mode and Vite HMR run cleanup during normal development, and canceling there can wedge a Chromium process-wide TTS backend. Interrupt only when speech is actively speaking or pending.
- `speechSynthesis.speaking === true` is not proof that audio started. Validate `start` plus `end`/`error` events and perform an audible check. On 2026-09-10 Chrome completed Google-voice events normally; a long-running Arc process stalled both app playback and a direct local-voice probe with no events, requiring a full Arc restart rather than a tab refresh.
- The playback indicator turns on synchronously when speech is queued, not from an effect. A 4-second start watchdog clears it and shows the failure notice when no `start` event arrives; only the latest utterance may clear the state, so interrupting one word with the next never leaves a stale animation or hides the new one.

### Persistence, management, and presentation

- Source deck, removed IDs, and wave metadata persist as schema version 2 under the existing `flashvocab-3-assets-v1` key; version 1 migrates to an undated W1 wave without changing IDs. Appearance and the four mastery numbers persist separately under `flashvocab-theme-v1` and `flashvocab-mastery-v1`. A fresh page resets mode progress, queues, learning preferences, and Undo, and orders the active waves by saved mastery. If the deck key is absent, source deck and removals are read from legacy `vocab2-learning-v1`; that key is unchanged.
- Replace, remove, find-back (including graduates), and reset share one labelled in-memory Undo slot. Reset keeps source deck and removed IDs, clears mastery, and restores default preferences. Import failure never changes the active deck or learning scene.
- A fresh visitor gets a three-step JSON import wizard: paste/file → count/meaning preview → recognition. Paste is the default; clicking file immediately opens the system picker, while the drop-card still supports drag-and-drop and reselection. Files must end in .json. Both paths and AI fill/conversion share parseJsonDeck validation, which unwraps one optional outer json code block before parsing but still rejects surrounding prose. Above the source selector, the default-open "用 AI 整理词表" disclosure holds two plain-language steps, the copy button, DeepSeek/ChatGPT links, a manual prompt preview, and the failed-file fallback; returned content goes into the paste field below. The prompt requires exact term strings in sentence/focus, natural base-form examples, and contrast answers drawn only from the term/relatedWord pair. The app never uploads source material to AI itself. Fill is optional, merges complete JSON batches by term without overwriting existing fields, and retains the panel for missing material. Truncated JSON, surrounding prose and legacy pipe/label replies are rejected; a single outer code block around the array is accepted. There is no slide tour; the new-import first-card prompt is the lightweight transient behavior described in the 2026-11-26 section.
- Adding a list from learning goes through "词表" → "添加新词表", which returns to Import without replacing the deck or learning scene. The import page offers "继续学习" while a prior scene exists. Continue resumes the same mode, card, answer, and spelling input. Reload with a saved deck still starts learning directly.
- The persistent header contains brand, "词表" when words exist, a settings gear, a help button, the GitHub mark, and Undo after its five-second toast period when available. On a first visit with no words, the global action group is hidden so the import wizard shows only the brand. Each action opens one focused panel: deck, settings, or operation reference. There are no panel tabs and no "More" menu. The panel traps Tab focus while scrolling; Esc closes it and releases focus. Quiet peripheral state follows learning keys or 2.5 seconds of pointer inactivity and returns on pointer/Tab; it never hides or disables the header. Reduced motion, narrow layouts, and 200% zoom must remain usable.
- The import wizard keeps one decision per step: paste/file tabs on step 1 with paste selected initially, a single primary CTA on step 2. Step 1 starts with the default-open "用 AI 整理词表" handoff and its two steps, then the source selector; the local-only fact lives in an `InfoTip` beside the heading. Clicking file opens the native picker immediately; drag-and-drop and reselection remain available. File parsing shows "正在识别…" while a file is read. The source picker is not a second competing card. Settings present spelling as three title-only outcome cards; voice and appearance remain separate sections; "认识的词直接前进" is folded under "进阶" with its explanation in an `InfoTip`.
- Answered quiz choices are disabled against duplicate scores; the correct option stays teal with a text label, while a selected wrong option stays coral with an explicit selected-mistake label. Both retain full opacity and readable theme contrast; unrelated choices fade.
- Quiz results lead with "答对 X / N"; the full count stays in a visually hidden `role="status"` line for announcements. Status screens keep one heading and one action group, with no eyebrow or helper paragraph.
- Undo clears superseded import/preparation panel feedback along with restoring the saved learning and library state.
- Undo has a single entry: the toast for five seconds, then the header. Empty-state recovery uses that same entry. Keyboard focus on the expiring toast transfers to the header action. Narrow headers wrap instead of hiding Undo, including below 300px.
- `docs/validation-2026-09-07/` preserves historical Chrome evidence; `docs/validation-2026-10-20/` and `docs/validation-2026-10-26/` preserve prior redesign evidence. `docs/validation-2026-10-27/` contains the import-first pass: real DOCX table and XLSX uploads, plain-pair paste preview, HTA worksheet rescue, definition-versus-example field classification, 390px/280px layouts, dark mode, CSS 200% zoom, and check output. The 2026-10-27 import-first delivery passed 88 Node tests, 62 UI tests, ESLint, and the production build; the following pronunciation-indicator fix kept 88 Node tests and raised the UI suite to 63. `docs/validation-2026-10-27-pronunciation/` records its dark playback state, error notice, 390px and reduced-motion screenshots plus the measured bounding boxes. The import-time material fill (2026-10-27) passed 99 Node tests and 64 UI tests, plus ESLint and the production build; `docs/validation-2026-10-27-practice-fill/` records its fill-panel, merge, worksheet and four-practice-mode evidence, the rejected label-only replies, and the retest of the fixed English-label reply defect. The 2026-10-29 JSON-only import update passed 94 Node tests and 66 UI tests, ESLint and production build; see `docs/validation-2026-10-29/`. The unknown-answer option passed 97 Node tests and 74 UI tests, with Chrome verification completed on 2026-10-30; see `docs/validation-2026-10-30-unknown/`. The 2026-10-31 Google SEO pass added the crawlable head, `robots.txt`, `sitemap.xml`, structured data, icons, an Open Graph image, and the static `/guide/` page without changing app behavior; it kept 97 Node and 74 UI tests, and `docs/validation-2026-10-31/` records the built output, route responses, structured-data parsing, and 1280/390 light/dark Chrome checks. The 2026-11-03 AI-conversion handoff keeps the copy button and DeepSeek/ChatGPT instructions directly on step 1; it passed 97 Node and 74 UI tests plus real Chrome JSON import and 390px checks, recorded in `docs/validation-2026-11-03/`. The 2026-11-03 code-block reply pass makes the copied AI prompts ask for one outer JSON code block and lets `parseJsonDeck()` unwrap that single outer fence, so a whole pasted reply imports while prose outside the block stays rejected; it passed 98 Node and 75 UI tests plus ESLint and the production build, recorded in `docs/validation-2026-11-03-code-block/`. The 2026-11-06 quiz-feedback fix keeps unrelated counterpart text out of MCQ/scenario answers while retaining it for contrast; it passed 99 Node and 78 UI tests plus real-browser Crunch/skim checks, recorded in `docs/validation-2026-11-06-quiz-feedback/`. The 2026-11-19 UI copy pass removed always-on eyebrows, helper paragraphs, per-button practice hints, the word-bank explanation, import format hints, and wave-status pills; it collapsed the AI conversion handoff into an opt-in disclosure, moved the local-only note into an `InfoTip`, and added the same control for the word-bank shortcut and the quick-known setting. It kept 99 Node and 78 UI tests plus ESLint and the production build; `docs/validation-2026-11-19/` records the 1280/390/280/200% screenshots, overflow measurements, tooltip states, and check output, and the README and `/guide/` screenshots were re-captured. The 2026-11-26 learning-position pass gives recognition and spelling a fixed `clamp(64px, 14vh, 120px)` top offset only at viewport widths/heights above 700px; narrow and short viewports retain the prior spacing, and answer expansion does not re-center the heading. It kept 99 Node and 78 UI tests plus ESLint and the production build; `docs/validation-2026-11-26-study-position/` records stable heading coordinates, 390/280px overflow checks, and the re-captured README and `/guide/` study screenshot. The 2026-11-26 first-run handoff pass opened the two-step AI guide, added learner errors and copy-back revision prompts, added transient first-card/practice guidance, simplified summary presentation, made switch-list open the deck panel, and unified actions/missing-meaning/sample notices. It passed 100 Node and 78 UI tests plus ESLint and the production build; `docs/validation-2026-11-26-first-run/` records matched 1280 light before/after screenshots, four silent workflow videos with clipboard and no-third-party-request assertions, 390/280/200%/dark overflow checks, and re-captured README/`/guide/` images. The 2026-12-01 shortcut pass moved the recognition answer page from N/M to Q/E: Q advances with the current judgment, E advances as unknown. It passed 100 Node and 79 UI tests plus ESLint and the production build; `docs/validation-2026-12-01-shortcuts/` records the real-browser key walkthrough (N/M inert, E counted once), the 1280/390/dark screenshots, and the re-captured README/`/guide/` study image. The 2026-12-01 button-shape pass applies `corner-shape: squircle` to rounded rectangular buttons and button-like options while retaining their radius fallback and leaving circular/capsule controls unchanged. It passed 100 Node and 79 UI tests plus ESLint and the production build; `docs/validation-2026-12-01-ios-corners/` records computed Chrome styles, desktop/narrow/dark screenshots, and the re-captured README/`/guide/` images. `npm run check` plus the current spec's linked acceptance matrix remain the delivery gate.

## Content Format & Naming Conventions

`vocab.md` entries use a multi-line block separated by a blank line. Use a word label in brackets, Title Case; then one meaning line, optional `- Word Origin:` and `- Related Word:` lines, followed by 2-3 numbered sentence/focus pairs with `- Sentence 1:`, `- Focus 1:`, `- Sentence 2:`, `- Focus 2:` and so on. Each `Focus` must match the exact substring that should be emphasized inside its sentence. Keep the Word Origin / Related Word lines identical to the corresponding `baseDeck` fields; the Markdown importer recognizes both lines. Avoid extra indentation or nested lists, and prefer ASCII unless a word requires otherwise.

Example format:

```md
[Word]

- Meaning (EN): short, clear definition
- Word Origin: 中文词源拆解，与 baseDeck 一致
- Related Word: counterpart — 中文区别说明
- Sentence 1: A full sentence that ends with a period.
- Focus 1: Exact phrase from sentence 1 to emphasize.
- Sentence 2: Another sentence that shows the same or a related usage.
- Focus 2: Exact phrase from sentence 2 to emphasize.
```

`src/data/baseDeck.js` entries include `term`, `syllables`, `respell`, `pos`, `meaning`, `meaningZh`, `examples`, `wordOrigin`, and `relatedWord`. The built-in 24 entries fill both etymology fields; on imports they stay optional and default to empty strings. `wordOrigin` is 1-2 concise Chinese sentences explaining reliable roots, affixes, and etymology (Latin, Greek, or Old French sources; mark unverified memory aids explicitly). `relatedWord` uses the `English word — Chinese distinction` format with a B1-B2-level opposite or counterpart concept. Keep `term` in Title Case, use short part-of-speech tags with trailing periods (e.g. `adj.`), and keep `examples` as a 2-3 item array of `{ sentence, focus }` objects where `focus` appears verbatim inside `sentence`. Prefer B1-B2-friendly daily-life contexts and avoid adding several extra hard words to the same sentence.

Example `baseDeck` entry:

```js
{
  term: "Vacant",
  syllables: "Va·cant",
  respell: "[VAY-kunt]",
  pos: "adj.",
  meaning: "empty; not occupied",
  meaningZh: "空的；未被占用",
  wordOrigin: "来自拉丁 vacare，意为「空着、未被占用」。词根 vac- 表示空，同根词有 vacuum（真空）、vacation（假期）。",
  relatedWord: "occupied — 已被占用",
  examples: [
    {
      sentence: "The bus had a vacant seat by the door.",
      focus: "vacant seat",
    },
    {
      sentence: "We found a vacant room at the hotel.",
      focus: "vacant room",
    },
  ],
},
```

Append new words to the end of both `vocab.md` and `baseDeck` unless you are deliberately reordering for a study plan.

## Build, Test, and Development Commands

- `npm install` (or `npm ci`)
- `./run.sh`
- `npm run dev`
- `npm run lint`
- `npm test`
- `npm run test:unit`
- `npm run test:ui`
- `npm run build`
- `npm run preview`
- `npm run check`

## Testing Guidelines

Run `npm run check` before delivery. It runs ESLint, the Node logic tests, the Vitest/jsdom UI characterization suite, and the production build. Coverage includes stable duplicate IDs, independent study/spell scoring, exact one-round rest and return, bounded empty-round advancement, safe asset persistence, import/export, recognition/spelling/pause/remove/undo flows, natural voice selection, active-queue interruption, and Strict Mode cleanup that does not cancel speech.

For deeper behavior checks, build and serve the production app, then drive the UI in a real browser. Pronunciation checks must record `start` and `end`/`error` events and include an audible check; the `speaking` flag alone is insufficient.

## Commit & Pull Request Guidelines

This is a git repository. Use short, imperative commit messages like “Add 5 new words” and keep PRs focused; include a brief summary, the number of entries added or edited, and note any reorderings.

Small fixes and UI adjustments: once `npm run check` passes and the docs and evidence are synced, commit them directly in the same turn without waiting for an explicit request. Keep each such commit focused on one change.

## Document Navigation

When a document has a numbered summary, decision table, checklist, or index whose detailed content appears elsewhere in the same document, every item number must be an internal link to a stable anchor at the corresponding detailed section. Apply this to both opening and closing summaries so readers never need to manually search backward through a long document.

## Interface development

- The user retired `ui-ux-pro-max` on 2026-10-26 because its guidance is outdated. Do not use that skill, its library, or any global/mirrored copy to guide this project's development.
- Follow the user's current requirements, the current application contract and observed browser behavior. Earlier UIUX reviews and skill-installation notes are historical records, not development instructions.

### UI copy rules (2026-11-19)

- No always-on eyebrows or subtitles that repeat the heading; spacing, dividers, weight, and the primary action carry the hierarchy instead.
- No helper paragraph under every section. Persistent explanations belong in the help panel or an opt-in disclosure; a short fact attached to a control uses `InfoTip`.
- Do not add slogan-like copy, teaching paragraphs, or per-button descriptions. A control's label must be enough to operate it.
- Keep dynamic feedback (answer result, copy success, parse error, progress) to one short line. Progress positions stay as quiet counters, not sentences.
- When visible text is removed, preserve accessible names with `aria-label`/`aria-labelledby`, `role="status"`, and visually hidden announcements.
- Prefer removing a redundant datum over rendering it smaller; only keep a number when it changes a decision.
