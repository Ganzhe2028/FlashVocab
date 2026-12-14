import { createCardIds } from "./cardIdentity.js";
import { getCurrentStudyCardId } from "./learningAlgorithm.js";
import { getMastery } from "./mastery.js";
import { getEntryWaveId } from "./waveModel.js";

export const IDLE_MS = 30 * 60 * 1000;
export const ALGORITHM_VERSION = "study-2x-gap3-v1";

const deckCache = new WeakMap();
function catalog(deck) {
  if (!deckCache.has(deck)) {
    const ids = createCardIds(deck);
    const counts = new Map();
    const cards = new Map(deck.map((entry, i) => {
      const waveId = getEntryWaveId(entry);
      counts.set(waveId, (counts.get(waveId) ?? 0) + 1);
      return [ids[i], { cardId: ids[i], waveId, term: entry.term, pos: entry.pos ?? "" }];
    }));
    deckCache.set(deck, { ids, cards, counts });
  }
  return deckCache.get(deck);
}

function context(state) {
  const { counts } = catalog(state.sourceDeck);
  return {
    spellingMode: state.spellingMode, quickKnown: state.quickKnownEnabled,
    activeDecks: state.waves.filter(w => w.status === "active").map(({ id, name }) =>
      ({ waveId: id, name, count: counts.get(id) })),
  };
}

function queue(state) {
  const round = state.completedRounds.study + 1;
  return {
    pendingWords: state.studyPractices.length,
    pendingRepeats: state.studyPractices.reduce((n, p) => n + p.remaining, 0),
    unseenThisRound: state.studyQueueIds.reduce((n, id) =>
      n + (state.learningState[id]?.study?.lastScoredRound === round ? 0 : 1), 0),
  };
}

function show(state, at, review) {
  if (state.mode !== "study") return null;
  const id = getCurrentStudyCardId(state);
  if (!id) return null;
  const round = state.completedRounds.study + 1;
  const practice = state.studyPracticeId && state.studyPractices.find(p => p.cardId === id);
  const scored = state.learningState[id]?.study?.lastScoredRound === round;
  return {
    ...catalog(state.sourceDeck).cards.get(id), at, round,
    ...context(state), masteryBefore: getMastery(state.mastery, id),
    reason: practice ? (practice.remaining === 2 ? "practice_1" : "practice_2")
      : review || scored ? "review" : "first",
    before: queue(state), after: null,
    resumedRevealed: state.revealed, initial: null, final: null, changed: false, scored: false,
    thoughtMs: null, readingMs: null, activeMs: 0, elapsedMs: 0, interrupted: false,
    endedAt: null, endReason: null,
  };
}

const management = new Set([
  "ADD_WAVE", "RENAME_WAVE", "DELETE_WAVE", "DELETE_WAVES", "REVIEW_WAVES",
  "SELECT_WAVE", "COLD_WAVE", "REVIVE_ALL_WAVES", "RESET_PROGRESS", "USE_SAMPLE",
  "APPLY_PREPARATION", "RESTORE_GRADUATED", "RESTORE_REMOVED", "UNDO",
  "SET_QUICK_KNOWN", "SET_SPELLING_MODE", "OPEN_PREPARE", "CONTINUE_LEARNING",
]);

const randomId = () => crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-");

// Observe accepted transitions without dispatching, using shuffle randomness or storing raw actions.
export function createLearningLog({ write, now = Date.now, newId = randomId, enabled = true }) {
  let session, exposure, spell, lastTime, lastAction, sequence, generation = 0;
  let blocked = false;
  let undoIds = new WeakMap();
  const changes = { events: [], exposures: [] };

  function flush() {
    if (!session) return;
    write({ sessions: [{ ...session }], events: changes.events.splice(0), exposures: changes.exposures.splice(0) });
  }

  function tick(at) {
    if (exposure) {
      exposure.elapsedMs = Math.max(0, at - exposure.at);
      if (!blocked) exposure.activeMs += Math.max(0, at - lastTime);
      if (exposure.thoughtMs !== null) exposure.readingMs = exposure.activeMs - exposure.thoughtMs;
    }
    lastTime = at;
  }

  function row(at) {
    return { sessionId: session.sessionId, seq: ++sequence, at };
  }

  function attach() {
    if (exposure && !exposure.exposureId) {
      Object.assign(exposure, row(exposure.at), { exposureId: newId() });
    }
  }

  function saveExposure() {
    if (exposure?.exposureId) changes.exposures.push({ ...exposure });
  }

  function finish(at, reason) {
    if (!exposure) return;
    exposure.endedAt = at;
    exposure.endReason = reason;
    saveExposure();
    exposure = null;
  }

  function end(reason, at = now()) {
    tick(at);
    finish(at, reason);
    if (session) {
      session.endedAt = at;
      session.endReason = reason;
      flush();
    }
    session = spell = lastAction = null;
  }

  function mount(state, at = now()) {
    if (!enabled || exposure) return;
    lastTime = at;
    exposure = show(state, at, false);
  }

  function expire(at = now()) {
    const start = lastAction ?? exposure?.at;
    if (start != null && at - start >= IDLE_MS) end("idle", start + IDLE_MS);
  }

  function begin(state, at, activity = true) {
    expire(at);
    mount(state, at);
    tick(at);
    if (!session) {
      sequence = 0;
      session = {
        sessionId: newId(), startedAt: exposure?.at ?? at, endedAt: null, endReason: null,
        algorithmVersion: ALGORITHM_VERSION, ...context(state), activityAt: null,
      };
    }
    lastAction = session.at = at;
    if (activity) session.activityAt = at;
    attach();
  }

  function event(type, at, data = {}) {
    const record = { ...row(at), eventId: newId(), type, exposureId: exposure?.exposureId ?? null, ...data };
    changes.events.push(record);
    return record;
  }

  function suspend(value, reason) {
    if (blocked === value) return;
    const at = now();
    expire(at);
    tick(at);
    blocked = value;
    if (exposure && value) exposure.interrupted = true;
    if (session && exposure) {
      session.at = at;
      event(value ? "interrupt" : "resume", at, { reason });
      saveExposure();
      flush();
    }
  }

  function copy(state, deep) {
    if (!enabled) return;
    const at = now();
    begin(state, at);
    const record = event(deep ? "copy_deep_prompt" : "copy_word", at, {
      phase: state.revealed ? "answer" : "before", elapsedMs: exposure.elapsedMs, result: "pending",
    });
    saveExposure();
    flush();
    const token = generation;
    return success => {
      if (generation === token) write({ events: [{ ...record, result: success ? "success" : "manual" }] });
    };
  }

  function intervention(previous, action, next, at) {
    const data = { ...context(next) };
    if (action.waveId) data.waveId = action.waveId;
    if (action.waveIds) data.waveIds = [...action.waveIds];
    if (action.cardId) data.cardId = action.cardId;
    if (action.type === "REMOVE_CURRENT") {
      data.cardId = previous.mode === "spell" ? previous.spellQueueIds[previous.spellIndex] : getCurrentStudyCardId(previous);
    }
    if (action.type === "RENAME_WAVE") {
      data.from = previous.waves.find(w => w.id === action.waveId)?.name;
      data.to = next.waves.find(w => w.id === action.waveId)?.name;
    }
    if (action.type === "APPLY_PREPARATION") {
      const old = catalog(previous.sourceDeck).ids;
      data.idChanges = catalog(next.sourceDeck).ids.flatMap((id, i) => id === old[i] ? [] : [{ from: old[i], to: id }]);
    }
    if (action.type === "UNDO") {
      data.undoOf = undoIds.get(previous.undo) ?? null;
      data.restoredMode = next.mode;
      data.restoredRound = next.completedRounds.study + 1;
    }
    const item = event(action.type.toLowerCase(), at, data);
    if (next.undo && next.undo !== previous.undo) undoIds.set(next.undo, item.eventId);
  }

  function transition(previous, action, next) {
    const type = action.type;
    if (!enabled || previous === next || ["CLEAR_NOTICE", "SET_SPELL_INPUT", "SET_AUTO_PRONOUNCE"].includes(type)) return;
    const at = now();
    const choosing = type === "CHOOSE_STUDY";
    const advance = type === "ADVANCE_STUDY" || (choosing && previous.quickKnownEnabled && action.correct);
    if (type === "START_QUIZ" && next.quiz === previous.quiz) return;
    // Opening a deck or changing a preference alone must not replace the last study session.
    if (!session && (type === "SET_QUICK_KNOWN" || type === "SET_SPELLING_MODE")) {
      if (exposure) Object.assign(exposure, context(next));
      return;
    }
    begin(previous, at, !management.has(type));
    if (choosing) {
      exposure.quickKnown = previous.quickKnownEnabled;
      exposure.spellingMode = previous.spellingMode;
      exposure.initial = action.correct;
      exposure.chosenAt = at;
      exposure.thoughtMs = exposure.activeMs;
      exposure.readingMs = 0;
    }
    if (advance) {
      const answer = action.correct ?? previous.studyResult;
      exposure.final = answer;
      exposure.changed = exposure.initial !== null && exposure.initial !== answer;
      exposure.scored = !previous.studyPracticeId &&
        previous.learningState[exposure.cardId]?.study?.lastScoredRound !== exposure.round;
      exposure.after = next.mode === "study" ? queue(next)
        : { pendingWords: 0, pendingRepeats: 0, unseenThisRound: 0 };
      finish(at, "advance");
    } else if (type === "SUBMIT_SPELL") {
      const id = previous.spellQueueIds[previous.spellIndex];
      const correct = next.spellResult === "correct";
      if (previous.spellResult === null || spell?.cardId !== id) {
        spell = event("spell", at, {
          ...catalog(previous.sourceDeck).cards.get(id), round: previous.completedRounds.spell + 1,
          firstCorrect: previous.spellResult === null ? correct : null,
          requestedAnswer: previous.spellResult === null ? !previous.spellInput.trim() : null,
          answerShown: !correct, completed: correct,
        });
      }
      if (next.spellResult === "corrected") {
        spell = { ...spell, completed: true, completedAt: at };
        changes.events.push(spell);
      }
    } else if (type === "ANSWER_QUIZ") {
      const { quiz } = previous;
      event("quiz", at, {
        ...catalog(previous.sourceDeck).cards.get(quiz.queueIds[quiz.index]),
        kind: quiz.kind, correct: next.quiz.results.at(-1).correct, unknown: action.answer === false,
      });
    } else if (!choosing && !["NEXT_QUIZ", "ADVANCE_SPELL"].includes(type)) {
      intervention(previous, action, next, at);
    }
    const replace = next.mode !== "study" || type === "PREVIOUS_STUDY" || previous.revealed !== next.revealed && !choosing ||
      previous.studyQueueIds !== next.studyQueueIds || getCurrentStudyCardId(previous) !== getCurrentStudyCardId(next);
    if (replace) finish(at, type.toLowerCase());
    if (!exposure && next.mode === "study") {
      exposure = show(next, at, type === "PREVIOUS_STUDY");
      attach();
    }
    saveExposure();
    flush();
  }

  return {
    mount, transition, copy, suspend, expire, end,
    setEnabled(value, state) {
      if (enabled === value) return;
      if (!value) end("paused");
      enabled = value;
      mount(state);
    },
    clear(state) {
      generation++;
      undoIds = new WeakMap();
      session = exposure = spell = lastAction = null;
      mount(state);
    },
  };
}
