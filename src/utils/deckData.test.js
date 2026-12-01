import test from "node:test";
import assert from "node:assert/strict";

import { buildMarkdownExport, normalizeDeck } from "./deckData.js";

test("normalization preserves legacy aliases, modern fields, and custom metadata", () => {
  const deck = normalizeDeck([{
    word: "  Preserve  ",
    definition: "  keep something safe  ",
    meaning_zh: " 保留 ",
    word_origin: " Latin praeservare ",
    counterpart: "discard — throw away",
    customScore: 7,
    examples: [{
      text: "We preserve fruit in jars.",
      highlight: "preserve fruit",
      source: "teacher",
    }],
  }]);

  assert.equal(deck.length, 1);
  assert.deepEqual(deck[0], {
    word: "  Preserve  ",
    definition: "  keep something safe  ",
    meaning_zh: " 保留 ",
    word_origin: " Latin praeservare ",
    counterpart: "discard — throw away",
    customScore: 7,
    examples: [
      {
        text: "We preserve fruit in jars.",
        highlight: "preserve fruit",
        source: "teacher",
        sentence: "We preserve fruit in jars.",
        focus: "preserve fruit",
      },
    ],
    term: "Preserve",
    syllables: "",
    respell: "",
    pos: "",
    meaning: "keep something safe",
    meaningZh: "保留",
    wordOrigin: "Latin praeservare",
    relatedWord: "discard — throw away",
    microScene: "",
    memorySketch: null,
    distractors: [],
    usageTags: [],
    miniScenario: "",
    contrastScenarios: [],
  });
});

test("normalization supports legacy sentence aliases and safely ignores invalid cards", () => {
  const deck = normalizeDeck([
    {
      name: " Legacy ",
      example_sentence: "A legacy example.",
      sentence_focus: "legacy example",
      etymology: " old source ",
      related_word: " modern — current ",
      custom: { retained: true },
    },
    null,
    { meaning: "missing term" },
  ]);

  assert.equal(deck.length, 1);
  assert.equal(deck[0].term, "Legacy");
  assert.deepEqual(deck[0].examples, [
    { sentence: "A legacy example.", focus: "legacy example" },
  ]);
  assert.deepEqual(deck[0].custom, { retained: true });
  assert.equal(deck[0].wordOrigin, "old source");
  assert.equal(deck[0].relatedWord, "modern — current");
  assert.deepEqual(normalizeDeck(null), []);
});

test("normalization accepts string examples and preserves every imported example", () => {
  const deck = normalizeDeck([
    {
      term: "Many",
      sentences: ["One.", "Two.", "Three.", "Four."],
    },
  ]);

  assert.deepEqual(deck[0].examples, [
    { sentence: "One.", focus: "" },
    { sentence: "Two.", focus: "" },
    { sentence: "Three.", focus: "" },
    { sentence: "Four.", focus: "" },
  ]);
});

test("legacy entries with a lone lowercase definition example are repaired on load", () => {
  const deck = normalizeDeck([{
    term: "sacrilegious",
    meaningZh: "亵渎神圣的",
    examples: [{ sentence: "treating a holy thing or place without respect", focus: "" }],
  }]);
  assert.equal(deck[0].meaning, "treating a holy thing or place without respect");
  assert.deepEqual(deck[0].examples, []);

  const realExample = normalizeDeck([{
    term: "abandon",
    examples: [{ sentence: "He abandoned the plan.", focus: "" }],
  }]);
  assert.equal(realExample[0].meaning, "");
  assert.deepEqual(realExample[0].examples, [{ sentence: "He abandoned the plan.", focus: "" }]);
});

test("Markdown export emits reading material and all examples in order", () => {
  const markdown = buildMarkdownExport([
    {
      term: "Devise",
      pos: "v.",
      syllables: "de·vise",
      respell: "[dih-VIZE]",
      meaning: "make a plan",
      meaningZh: "想出",
      wordOrigin: "From Latin.",
      relatedWord: "improvise — 当场发挥",
      microScene: "散乱纸条\n排成计划",
      memorySketch: {
        left: { icon: "notes", label: "纸条" },
        right: { icon: "plan", label: "计划" },
        link: "排好",
      },
      distractors: ["invent"],
      usageTags: ["动作"],
      miniScenario: "The team plans each step.",
      contrastScenarios: [{ scenario: "The team plans each step.", answer: "Devise", explanation: "事先安排。" }],
      examples: [
        { sentence: "We devise a plan.", focus: "devise a plan" },
        { sentence: "They devise a new route.", focus: "devise a new route" },
        { sentence: "She will devise a quiz.", focus: "devise a quiz" },
        { sentence: "Can you devise a game?", focus: "devise a game" },
      ],
      custom: { retainedInJson: true },
    },
    { term: "Vacant" },
  ]);

  assert.equal(markdown, `[Devise]

- POS: v.
- Syllables: de·vise
- Respell: [dih-VIZE]
- Meaning (EN): make a plan
- Meaning (ZH): 想出
- Word Origin: From Latin.
- Related Word: improvise — 当场发挥
- Micro Scene: 散乱纸条 排成计划
- Memory Sketch: {"left":{"icon":"notes","label":"纸条"},"right":{"icon":"plan","label":"计划"},"link":"排好"}
- Near Distractors: ["invent"]
- Usage Tags: ["动作"]
- Mini Scenario: The team plans each step.
- Contrast Scenarios: [{"scenario":"The team plans each step.","answer":"Devise","explanation":"事先安排。"}]
- Sentence 1: We devise a plan.
- Focus 1: devise a plan
- Sentence 2: They devise a new route.
- Focus 2: devise a new route
- Sentence 3: She will devise a quiz.
- Focus 3: devise a quiz
- Sentence 4: Can you devise a game?
- Focus 4: devise a game

[Vacant]
`);
});
