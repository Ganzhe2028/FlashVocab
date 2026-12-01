import { LEGACY_WAVE_ID } from "./waveModel.js";

const hashText = (value) => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
};

export const createCardIds = (entries) => {
  const occurrences = new Map();
  return entries.map((entry) => {
    const signature = [entry?.term, entry?.pos, entry?.meaning, entry?.meaningZh]
      .concat(entry?.waveId && entry.waveId !== LEGACY_WAVE_ID ? [entry.waveId] : [])
      .map((value) => (typeof value === "string" ? value.trim() : ""))
      .join("\u001f");
    const occurrence = (occurrences.get(signature) ?? 0) + 1;
    occurrences.set(signature, occurrence);
    return `card-${hashText(signature)}-${occurrence}`;
  });
};
