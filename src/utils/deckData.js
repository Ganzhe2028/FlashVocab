import { normalizeMemorySketch } from "../memorySketch.js";

const normalizeEntry = (entry) => {
  const toText = (value) => (value == null ? "" : String(value)).trim();
  const sourceEntry =
    entry && typeof entry === "object" && !Array.isArray(entry) ? entry : {};
  const toList = (value) => {
    if (Array.isArray(value)) return value;
    if (typeof value === "string") {
      try { const parsed = JSON.parse(value); if (Array.isArray(parsed)) return parsed; } catch { /* Legacy plain labels remain readable. */ }
      return value.split(/[,，]/).map((part) => part.trim()).filter(Boolean);
    }
    return [];
  };
  const normalizeExample = (example) => {
    if (typeof example === "string") {
      const sentence = toText(example);
      return sentence ? { sentence, focus: "" } : null;
    }

    const sentence = toText(
      example?.sentence ?? example?.text ?? example?.example,
    );
    const focus = toText(
      example?.focus ??
        example?.sentenceFocus ??
        example?.sentence_focus ??
        example?.highlight,
    );

    return sentence ? { ...example, sentence, focus } : null;
  };

  const rawExamples =
    entry?.examples ?? entry?.sentences ?? entry?.usageExamples ?? [];
  const examples = Array.isArray(rawExamples)
    ? rawExamples.map(normalizeExample).filter(Boolean)
    : [];

  if (!examples.length) {
    const legacySentence = toText(
      entry?.sentence ??
        entry?.example ??
        entry?.exampleSentence ??
        entry?.example_sentence,
    );
    const legacyFocus = toText(
      entry?.sentenceFocus ??
        entry?.sentence_focus ??
        entry?.focus ??
        entry?.highlight,
    );
    if (legacySentence) {
      examples.push({ sentence: legacySentence, focus: legacyFocus });
    }
  }

  let meaning = toText(entry?.meaning ?? entry?.definition);
  let normalizedExamples = examples;
  if (!meaning && examples.length === 1 && !examples[0].focus &&
    /^[a-z]/.test(examples[0].sentence) && !/[.!?。！？]\s*$/.test(examples[0].sentence)) {
    meaning = examples[0].sentence;
    normalizedExamples = [];
  }

  return {
    ...sourceEntry,
    term: toText(entry?.term ?? entry?.word ?? entry?.name),
    syllables: toText(entry?.syllables),
    respell: toText(entry?.respell),
    pos: toText(entry?.pos),
    meaning,
    meaningZh: toText(
      entry?.meaningZh ??
        entry?.meaning_zh ??
        entry?.meaningZH ??
        entry?.meaningzh,
    ),
    wordOrigin: toText(
      entry?.wordOrigin ?? entry?.word_origin ?? entry?.etymology,
    ),
    relatedWord: toText(
      entry?.relatedWord ?? entry?.related_word ?? entry?.counterpart,
    ),
    microScene: toText(entry?.microScene ?? entry?.micro_scene),
    memorySketch: normalizeMemorySketch(entry?.memorySketch ?? entry?.memory_sketch),
    distractors: toList(entry?.distractors).map(toText).filter(Boolean),
    usageTags: toList(entry?.usageTags ?? entry?.usage_tags).map(toText).filter(Boolean),
    miniScenario: toText(entry?.miniScenario ?? entry?.mini_scenario),
    contrastScenarios: toList(entry?.contrastScenarios ?? entry?.contrast_scenarios).filter((variant) => variant && typeof variant === "object" && !Array.isArray(variant)),
    examples: normalizedExamples,
  };
};

export const normalizeDeck = (importedDeck) =>
  (Array.isArray(importedDeck) ? importedDeck : [])
    .map(normalizeEntry)
    .filter((entry) => entry.term);

export const buildMarkdownExport = (items) =>
  items
    .map((entry) => {
      const lines = [
        `[${entry.term}]`,
        "",
        entry.pos ? `- POS: ${entry.pos}` : "",
        entry.syllables ? `- Syllables: ${entry.syllables}` : "",
        entry.respell ? `- Respell: ${entry.respell}` : "",
        entry.meaning ? `- Meaning (EN): ${entry.meaning}` : "",
        entry.meaningZh ? `- Meaning (ZH): ${entry.meaningZh}` : "",
        entry.wordOrigin ? `- Word Origin: ${entry.wordOrigin}` : "",
        entry.relatedWord ? `- Related Word: ${entry.relatedWord}` : "",
        entry.microScene ? `- Micro Scene: ${entry.microScene.replaceAll("\n", " ")}` : "",
        entry.memorySketch ? `- Memory Sketch: ${JSON.stringify(entry.memorySketch)}` : "",
        entry.distractors?.length ? `- Near Distractors: ${JSON.stringify(entry.distractors)}` : "",
        entry.usageTags?.length ? `- Usage Tags: ${JSON.stringify(entry.usageTags)}` : "",
        entry.miniScenario ? `- Mini Scenario: ${entry.miniScenario}` : "",
        entry.contrastScenarios?.length ? `- Contrast Scenarios: ${JSON.stringify(entry.contrastScenarios)}` : "",
      ];
      (entry.examples ?? []).forEach((example, index) => {
        lines.push(`- Sentence ${index + 1}: ${example.sentence || ""}`);
        lines.push(`- Focus ${index + 1}: ${example.focus || ""}`);
      });
      return lines.filter((line, index) => line || index < 2).join("\n");
    })
    .join("\n\n");
