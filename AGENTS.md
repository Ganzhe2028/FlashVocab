# Repository guidelines

Read this guide at the start of each task, then open the sections relevant to the change. FlashVocab is a client-side vocabulary app. The [README](README.md) describes it for a first-time learner. Keep its examples and labels in step with the app and use the words learners see on screen. Reserve internal terms such as wave, cold storage and reducer for technical documentation.

## Where to make a change

- For code ownership, start with the [source map](docs/TECHNICAL.md#2-目录结构) and [common changes](docs/TECHNICAL.md#13-常见改动的落点). Add new top-level source or tooling directories to the map. App handles browser side effects and dispatches learning actions to the reducer.
- For recognition, spelling, mastery or shortcuts, read the [learning algorithm](docs/TECHNICAL.md#5-学习算法). For quizzes, use the [question builders](docs/TECHNICAL.md#9-题目生成). Check storage changes against the [card IDs and migration rules](docs/TECHNICAL.md#4-数据模型与存储) so existing decks, removals and mastery still line up.
- For the import screens and first card, read the [first-use spec](docs/flashvocab-import-first-2026-10-27.md#first-run-2026-11-26). The [import pipeline](docs/TECHNICAL.md#6-导入管线) defines which JSON the app accepts. Use the [manual AI reply rules](docs/TECHNICAL.md#7-导入时的-ai-补全) for material pasted during import and [DeepSeek preparation](docs/TECHNICAL.md#8-可选的-deepseek-进阶补全) for updates to an existing deck.
- For changes to the learning design, consult the [redesign implementation and acceptance checks](docs/flashvocab-redesign-2026-10-19.md#implementation). The [3.0 rewrite](docs/flashvocab-3-rewrite-plan.md) explains the original architecture. Later shipped decisions take precedence over earlier design proposals, UI reviews and task notes.

For queue and Undo edge cases, consult the [reducer tests](src/learningAlgorithm.test.js). The [UI tests](src/App.test.jsx) exercise these flows through the keyboard, settings and deck panel. Prior changes and their dated browser evidence are indexed in [Updates.md](Updates.md).

After each task, commit the changes. No need to ask if you are approved to commit. Do not push automatically.

## Interface development

Use clear action labels, spacing and headings to guide the learner. Omit repeated subtitles, slogans and descriptions under individual buttons. Put a short explanation beside its control in an `InfoTip`. Put longer instructions in Help or a disclosure. Keep answer feedback, errors and progress brief.

Preserve accessible names, announcements, visible keyboard focus and native Tab navigation. Check narrow layouts at 390px and 280px, 200% zoom and reduced motion when changing the interface. Follow the existing [recognition layout](docs/TECHNICAL.md#认词页布局) and [button corner rules](docs/TECHNICAL.md#按钮圆角). Do not use the retired `ui-ux-pro-max` skill, its library or any mirrored copy.

## Editing the built-in vocabulary

Use the first Vacant entry in [vocab.md](vocab.md) and its [baseDeck counterpart](src/data/baseDeck.js) as templates. Append new terms to both in the same order unless deliberately reordering for a study plan. Keep the English meaning, word origin, related word and numbered sentence/focus pairs consistent across both files.

Use Title Case for terms and short part-of-speech tags with a trailing period. Write two or three everyday B1–B2 examples. Each focus must appear verbatim in its sentence. Give the origin in one or two concise Chinese sentences and label unverified memory aids. For the related word, give an accessible English counterpart followed by an em dash and the Chinese distinction.

## Documentation and delivery

- Update the affected technical section and product spec when behavior changes. Record shipped changes in [Updates.md](Updates.md). Keep this guide current when contributor instructions or their destinations change. When a summary, checklist, decision table or index refers to numbered details elsewhere in the document, link each number to its section.
- When import, recognition or practice screens change, refresh the affected [README screenshots](docs/screenshots/) from a production build with a clean demo deck at 1280×800 and 2× resolution. Refresh the matching [guide images](public/guide/images/) where used. Update the [static guide](public/guide/index.html) and sitemap dates when the corresponding page changes.
- Install with `npm ci` and start locally with `npm run dev` or `./run.sh`. Run `npm run check` before delivery for ESLint, Node tests, UI tests and the production build. Update the [test baseline](docs/TECHNICAL.md#11-测试与-ci) if totals change. Rebuild tracked `dist/` with source changes and leave generated `node_modules/` alone.
- For layout, import or speech changes, exercise the affected flow in a real browser against the production build and save evidence under `docs/validation-<date>/`. For [pronunciation](docs/TECHNICAL.md#10-发音), record start and end/error events and listen to playback.
- Commit small fixes and UI adjustments in the same turn after checks pass and documentation and evidence are current. Use a short imperative commit subject. Keep each PR focused and, for vocabulary changes, report entry counts and any deliberate reordering.
