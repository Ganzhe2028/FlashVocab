import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { createInitialState, learningReducer, getCurrentStudyCardId } from "./learningAlgorithm.js";
import { createLearningLog, IDLE_MS } from "./learningLog.js";
import { buildLogExport, logFilename } from "./learningLogExport.js";
import { createLogStorage, DAY } from "./storage/learningLogStorage.js";

const random = () => 0.99999;
const sourceDeck = Array.from({ length: 12 }, (_, i) => ({ term: String.fromCharCode(i + 65) }));

function fixture(deck = sourceDeck) {
  let time = 1000;
  let state = createInitialState({ assets: { sourceDeck: deck }, random });
  const storage = createLogStorage();
  const log = createLearningLog({ now: () => time, write: storage.write });
  log.mount(state);
  const act = (type, values = {}) => {
    const action = { type, now: time, random, ...values };
    const next = learningReducer(state, action);
    log.transition(state, action, next);
    state = next;
  };
  const answer = correct => {
    act("CHOOSE_STUDY", { correct });
    if (state.revealed) act("ADVANCE_STUDY");
  };
  const read = async (range = "all") => buildLogExport(await storage.query(range, time), range, time);
  return {
    log, storage, act, answer, read, get state() { return state; }, tick(ms) { time += ms; },
  };
}

test("all 4096 decision patterns preserve baseline order, scoring and scheduled state", () => {
  const hash = createHash("sha256");
  let count = 0;
  for (let pattern = 0; pattern < 4096; pattern++) {
    let state = createInitialState({ assets: { sourceDeck }, random });
    let id = 0, index = 0;
    const log = createLearningLog({ newId: () => String(++id), now: () => 0, write() {} });
    log.mount(state);
    while (state.mode === "study") {
      const correct = state.studyPracticeId ? true : !(pattern & (1 << index++));
      hash.update(getCurrentStudyCardId(state));
      for (const action of [{ type: "CHOOSE_STUDY", correct, random }, { type: "ADVANCE_STUDY", now: 100 + state.studySteps, random }]) {
        const next = learningReducer(state, action);
        log.transition(state, action, next);
        state = next;
      }
      count++;
    }
    hash.update(JSON.stringify(state));
  }
  assert.equal(count, 98304);
  // Captured from f857f21 with no observer, fixed shuffle and scoring time.
  assert.equal(hash.digest("hex"), "82a8fa16e86efba4a11f3e8490744682b9a821be4c89bad095b1fb897c71e14a");
});

test("log records first judgments, both practice answers and real queue sizes", async () => {
  for (const count of [0, 4]) {
    for (const known of [true, false]) {
      const f = fixture();
      let step = 0;
      while (f.state.mode === "study") f.answer(f.state.studyPracticeId ? known : step++ >= count);
      const { exposures: rows } = await f.read();
      assert.equal(rows.length, count ? 20 : 12);
      assert.equal(rows.filter(r => r.scored).length, 12);
      if (count) {
        assert.deepEqual(rows[3].after, { pendingWords: 4, pendingRepeats: 8, unseenThisRound: 8 });
        assert.equal(rows.slice(4, 12).every(r => r.final === known && !r.scored), true);
        assert.deepEqual(rows.slice(4, 12).map(r => r.reason), [...Array(4).fill("practice_1"), ...Array(4).fill("practice_2")]);
        assert.equal(rows[8].gapCards, 3);
      }
    }
  }
});

test("consecutive tail cards, override, and quick known remain distinct", async () => {
  const f = fixture(sourceDeck.slice(0, 1));
  f.act("CHOOSE_STUDY", { correct: true });
  f.act("ADVANCE_STUDY", { correct: false });
  f.act("SET_QUICK_KNOWN", { value: true });
  f.answer(true);
  f.answer(true);
  const { exposures } = await f.read();
  assert.deepEqual(exposures.map(r => r.gapCards), [null, 0, 0]);
  assert.deepEqual(exposures.map(r => r.final), [false, true, true]);
  assert.equal(exposures[0].changed, true);
  assert.equal(exposures[1].readingMs, 0);
  assert.equal(exposures[2].quickKnown, true);
});

test("active times exclude interruptions and a reviewed card never scores twice", async () => {
  const f = fixture();
  f.tick(35);
  f.log.suspend(true, "panel");
  f.tick(12000);
  f.log.suspend(false);
  f.tick(15);
  f.act("CHOOSE_STUDY", { correct: false });
  f.tick(200);
  f.act("ADVANCE_STUDY");
  f.act("PREVIOUS_STUDY");
  f.answer(true);
  const { exposures: [first, unfinished, back] } = await f.read();
  assert.deepEqual([first.thoughtMs, first.readingMs, first.activeMs, first.elapsedMs], [50, 200, 250, 12250]);
  assert.equal(first.interrupted, true);
  assert.equal(unfinished.final, null);
  assert.equal(back.reason, "review");
  assert.equal(back.scored, false);
});

test("late clipboard results retain the click context and cannot repopulate cleared history", async () => {
  const f = fixture();
  const done = f.log.copy(f.state, false);
  f.act("CHOOSE_STUDY", { correct: false });
  f.log.copy(f.state, true)(false);
  const late = f.log.copy(f.state, true);
  f.act("ADVANCE_STUDY");
  done(true);
  const exportData = await f.read();
  assert.deepEqual(exportData.events.map(e => [e.phase, e.type, e.result]), [
    ["before", "copy_word", "success"], ["answer", "copy_deep_prompt", "manual"], ["answer", "copy_deep_prompt", "pending"],
  ]);
  assert.ok(exportData.events.every(e => e.exposureId === exportData.exposures[0].exposureId));
  f.log.clear(f.state);
  const cleared = f.storage.clear();
  late(true);
  await cleared;
  assert.equal((await f.read()).events.length, 0);
});

test("idle, pause, resume, clipping and retention respect timestamps, even without IndexedDB", async () => {
  const f = fixture();
  f.answer(true);
  f.tick(IDLE_MS);
  f.answer(true);
  f.log.setEnabled(false, f.state);
  f.answer(false);
  assert.equal((await f.read()).sessions.length, 2);
  assert.equal((await f.read("latest")).exposures[0].term, "B");
  f.tick(8 * DAY);
  f.log.setEnabled(true, f.state);
  f.answer(true);
  assert.equal((await f.read("week")).sessions.length, 1);
  assert.equal((await f.read()).sessions.length, 3);
  f.tick(83 * DAY);
  assert.equal((await f.read()).sessions.length, 1);
  assert.match(logFilename(0), /^flashvocab-learning-log-\d{4}-\d\d-\d\d-\d{6}\.json$/);
});

test("spell and quiz only export outcomes and never the typed answer", async () => {
  const f = fixture([{ term: "A", meaning: "alpha" }, { term: "B", meaning: "beta" }]);
  f.answer(false);
  while (f.state.mode === "study") f.answer(true);
  f.act("SET_SPELL_INPUT", { value: "private-guess" });
  f.act("SUBMIT_SPELL");
  f.act("SET_SPELL_INPUT", { value: "A" });
  f.act("SUBMIT_SPELL");
  f.act("ADVANCE_SPELL");
  f.act("START_QUIZ", { kind: "mcq" });
  f.act("ANSWER_QUIZ", { answer: false });
  const data = await f.read();
  const spell = data.events.filter(e => e.type === "spell");
  assert.equal(spell.length, 1);
  assert.equal(spell[0].completed, true);
  assert.equal(spell[0].firstCorrect, false);
  assert.equal(data.events.at(-1).unknown, true);
  assert.ok(!JSON.stringify(data).includes("private-guess"));
});

test("mixed decks retain historical identities across renaming, preparation, deletion and undo", async () => {
  const f = fixture([{ term: "A", waveId: "a" }, { term: "B", waveId: "b" }]);
  f.answer(true);
  f.act("RENAME_WAVE", { waveId: "a", name: "School" });
  f.act("APPLY_PREPARATION", { entries: [{ cardId: f.state.studyQueueIds[0], entry: { meaning: "new" } }] });
  f.act("DELETE_WAVES", { waveIds: ["a", "b"] });
  f.act("UNDO");
  const { decks, exposures, events } = await f.read();
  assert.deepEqual(exposures.slice(0, 2).map(r => r.waveId), ["a", "b"]);
  assert.equal(decks.length, 2);
  assert.ok(decks[0].names.includes("School"));
  assert.equal(events.find(e => e.type === "apply_preparation").idChanges[0].from, exposures[0].cardId);
  assert.equal(events.at(-1).undoOf, events.at(-2).eventId);
});

test("a fresh page, settings or reset cannot replace the latest study; interrupted judgments stay open", async () => {
  const f = fixture();
  f.act("SET_QUICK_KNOWN", { value: true });
  assert.equal((await f.read()).sessions.length, 0);
  f.answer(true);
  f.act("CHOOSE_STUDY", { correct: false });
  f.log.end("pagehide");
  f.log.mount(f.state);
  f.act("RESET_PROGRESS");
  const latest = await f.read("latest");
  assert.equal(latest.exposures[0].quickKnown, true);
  assert.equal(latest.exposures[1].initial, false);
  assert.equal(latest.exposures[1].final, null);
  assert.equal(latest.sessions[0].endReason, "pagehide");
  assert.equal((await f.read()).events.at(-1).type, "reset_progress");
});
