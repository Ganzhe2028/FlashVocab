import {
  DECK_STORAGE_KEY,
  readDeckAssets,
  writeDeckAssets,
} from "./learningStorage.js";
import {
  MASTERY_STORAGE_KEY,
  readMastery,
  writeMastery,
} from "./masteryStorage.js";

// Remember exactly what this page read, including missing keys and legacy data.
export function loadLearningData() {
  const snapshot = new Map();
  const storage = {
    getItem(key) {
      const value = window.localStorage.getItem(key);
      snapshot.set(key, value);
      return value;
    },
    setItem(key, value) {
      window.localStorage.setItem(key, value);
      snapshot.set(key, value);
    },
  };
  const deck = readDeckAssets(storage);
  const progress = readMastery(storage);
  const warnings = [deck.warning, progress.warning].filter(Boolean);
  if (warnings.length)
    warnings.push("为保留原数据，本页暂停保存词表和进度，请刷新重试。");

  let previous;
  let conflict = false;
  const save = (state, report) => {
    if (warnings.length || conflict) return;
    // Keep a baseline even when the first save fails, so retry includes later edits.
    previous ??= {
      ...(snapshot.get(DECK_STORAGE_KEY) !== null ? state : {}),
      mastery: snapshot.get(MASTERY_STORAGE_KEY) !== null ? state.mastery : null,
    };
    const commit = () => {
      if (conflict) return;
      try {
        for (const [key, value] of snapshot) {
          if (window.localStorage.getItem(key) !== value) {
            conflict = true;
            report(
              "其他页面已更新词表或进度。本页的新操作未保存，请刷新后继续。",
            );
            return;
          }
        }
      } catch {
        report("无法核对本地数据，本次操作未保存，请刷新重试。");
        return;
      }

      const changedDeck = ["sourceDeck", "removedCardIds", "waves"].some(
        (key) => previous[key] !== state[key],
      );
      const changedProgress = previous.mastery !== state.mastery;
      if (changedDeck && !writeDeckAssets(state, storage).success) {
        report("浏览器未允许保存词表，本次更改可能丢失。");
        return;
      }
      if (changedProgress && !writeMastery(state.mastery, storage).success) {
        report("浏览器未允许保存进度，本次进度可能丢失。");
        return;
      }
      previous = state;
      report("");
    };
    // Serialize the read/check/write sequence across tabs where Web Locks is available.
    if (navigator.locks?.request) {
      navigator.locks
        .request("flashvocab-learning", commit)
        .catch(() => report("无法保存词表或进度，请刷新重试。"));
    } else commit();
  };
  return {
    assets: deck.assets,
    mastery: progress.mastery,
    warning: warnings.join(" "),
    save,
  };
}
