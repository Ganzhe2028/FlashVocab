import { ALGORITHM_VERSION } from "./learningLog.js";
import { DAY } from "./storage/learningLogStorage.js";

const dictionary = {
  time: "at、startedAt、endedAt、chosenAt、lastSeen 为 Unix 毫秒，*Ms 为时长毫秒。seq 是场次内展示与事件的共同顺序号。",
  sessions: "sessionId 关联场次。at 是最后一次操作时间，activityAt 为空表示只有管理操作。endReason 为空可能仍在学习或意外关闭。",
  settings: "spellingMode 为 off 只认词、mistakes 拼错词、all 拼全部。quickKnown 表示认识直接下一词。",
  decks: "waveId 标识词表，activeDecks 按当时名称、总词数记录在背范围。cardId 标识词条，补全前后 ID 见 apply_preparation.idChanges。",
  reason: "first 本轮首次，practice_1/2 第一次或第二次加练，review 回看。round 是当前学习队列的认词轮次。",
  judgment: "initial 初次选择，final 前进时的最终判断，true 认识，false 不认识，null 未记录。changed 改判，scored 计入掌握度。resumedRevealed 为从答案页续记。",
  timing: "thoughtMs 是判断前有效用时，readingMs 是答案页有效用时，activeMs 排除失焦、后台和面板时间，elapsedMs 含中断。未完成展示按最后观测值记录。",
  loop: "before/after 为展示前后队列。pendingWords 是仍需加练的词数（含当前加练），pendingRepeats 是剩余加练次数，unseenThisRound 是本轮未首判词数。",
  gap: "gapCards 和 gapMs 为同场次内同卡片两次展示间隔的认词卡数和起始时间差。无上次展示时为 null。",
  copy: "copy_word 复制词，copy_deep_prompt 复制深度理解提示词。phase 为 before 判断前、answer 答案页。success 写入成功，manual 失败后提供手动复制，pending 未返回。无法判断是否使用外部讲解。",
  practice: "spell 首次拼写 firstCorrect，requestedAnswer 主动看答案，answerShown 已显示答案，completed 最终拼对。quiz 的 kind 为 mcq 释义、scenario 情景、bank 搭配、contrast 辨析，unknown 表示选择不知道。",
  history: "undoOf 指向被撤销的 eventId，历史行为仍保留。interrupt/resume 表示计时中断与恢复。缺失记录、未完成或没有后测不等于答错。",
};

const compare = (a, b) => a.at - b.at || a.seq - b.seq;
export function buildLogExport({ sessions, exposures, events, failed }, range, now = Date.now()) {
  const decks = new Map();
  const previous = new Map();
  const remember = row => {
    for (const { waveId, name, count } of row.activeDecks ?? []) {
      if (!decks.has(waveId)) decks.set(waveId, { waveId, names: [], count, cards: new Map() });
      const deck = decks.get(waveId);
      if (!deck.names.includes(name)) deck.names.push(name);
    }
    if (row.waveId && row.term) {
      const { cardId, term, pos } = row;
      decks.get(row.waveId)?.cards.set(cardId, { cardId, term, pos });
    }
  };
  sessions.sort((a, b) => a.startedAt - b.startedAt).forEach(remember);
  events.sort(compare).forEach(remember);
  const positions = new Map();
  const ordered = exposures.sort(compare).map(row => {
    remember(row);
    const index = positions.get(row.sessionId) ?? 0;
    positions.set(row.sessionId, index + 1);
    const key = row.sessionId + "/" + row.cardId;
    const last = previous.get(key);
    previous.set(key, { index, at: row.at });
    return { ...row, gapCards: last ? index - last.index - 1 : null, gapMs: last ? row.at - last.at : null };
  });
  return {
    metadata: {
      schemaVersion: 1, algorithmVersion: ALGORITHM_VERSION, exportedAt: new Date(now).toISOString(),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, range,
      storageDegraded: failed, unfinishedExposures: ordered.filter(r => r.final === null).length,
      clippedSessions: sessions.filter(s => s.startedAt < now - (range === "week" ? 7 : 90) * DAY).map(s => s.sessionId),
      dictionary,
    },
    sessions, decks: [...decks.values()].map(deck => ({ ...deck, cards: [...deck.cards.values()] })),
    exposures: ordered, events,
  };
}

export function logFilename(now) {
  const date = new Date(now);
  const pad = n => String(n).padStart(2, "0");
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join("");
  return `flashvocab-learning-log-${day}-${time}.json`;
}
