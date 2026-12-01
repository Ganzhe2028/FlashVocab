import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDeck } from "./deckData.js";
import { parseJsonDeck, JSON_TEMPLATE } from "./jsonDeck.js";


test("fixed JSON template and normalized export round-trip without losing data", () => {
  const input = [{ ...JSON_TEMPLATE[0], custom: { retained: true }, contrastScenarios: [{ scenario: "A seat is empty.", answer: "vacant", explanation: "空的" }] }];
  assert.deepEqual(parseJsonDeck('\uFEFF' + JSON.stringify(input)), input);
  const normalized = normalizeDeck(input);
  assert.deepEqual(parseJsonDeck(JSON.stringify(normalized)), normalized);
});

test("rejects guessing, wrappers, truncated arrays and partial valid results", () => {
  for (const input of ["vacant", "vacant 空的", "[Vacant]\n- Meaning (EN): empty", "term,meaning\nvacant,empty", '{"cards":[{"term":"vacant","meaning":"empty"}]}', '```json\n[{"term":"vacant","meaning":"empty"}]\n```\n\n说明：以上是词表。', '[{"term":"vacant","meaning":"empty"},', '[]', '[null]', '["vacant"]']) {
    assert.throws(() => parseJsonDeck(input));
  }
  assert.throws(() => parseJsonDeck(JSON.stringify([JSON_TEMPLATE[0], { meaning: "missing word" }])), /第 2 个词.*缺少非空字符串 term/);
});

test("a single outer code block is unwrapped before parsing", () => {
  const deck = [{ term: "vacant", meaning: "empty" }];
  for (const input of [
    '```json\n' + JSON.stringify(deck) + '\n```',
    '```\n' + JSON.stringify(deck, null, 2) + '\n```',
    '\uFEFF```JSON\n' + JSON.stringify(deck) + '\n```\n',
  ]) {
    assert.deepEqual(parseJsonDeck(input), deck);
  }
  assert.throws(() => parseJsonDeck('```json\n' + JSON.stringify(deck)), /JSON 格式有误/);
});

test("validates canonical fields, types, meanings and exact example focus", () => {
  for (const patch of [{ term: 123 }, { meaning: [], meaningZh: "空" }, { examples: "text" }, { examples: [{ sentence: "An empty seat.", focus: "vacant" }] }, { examples: ["A sentence"] }, { distractors: "other" }, { contrastScenarios: [{ scenario: "empty" }] }, { word: "alias" }]) {
    assert.throws(() => parseJsonDeck(JSON.stringify([{ ...JSON_TEMPLATE[0], ...patch }])), /第 1 个词/);
  }
  assert.throws(() => parseJsonDeck('[{"term":"vacant"}]'), /meaning 和 meaningZh 至少填写一个/);
  assert.deepEqual(parseJsonDeck('[{"term":"coup d’état","meaningZh":"政变"}]'), [{ term: "coup d’état", meaningZh: "政变" }]);
});
