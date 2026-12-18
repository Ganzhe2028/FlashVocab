import { test, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import App from "./App.jsx";
import { DECK_STORAGE_KEY as D } from "./storage/learningStorage.js";
import { MASTERY_STORAGE_KEY as M } from "./storage/masteryStorage.js";
import { createCardIds } from "./cardIdentity.js";
const d = [
  { term: "receive", meaningZh: "收到" },
  { term: "necessary", meaningZh: "必要的" },
];
function save(deck = d) {
  localStorage.setItem(D, JSON.stringify({ version: 2, sourceDeck: deck }));
}
function click(name, scope = screen) {
  fireEvent.click(scope.getByRole("button", { name }));
}
const data = (key) => JSON.parse(localStorage.getItem(key));
test("A | preserve corrupt storage and warn on mount", () => {
  localStorage.setItem(D, '{"version":2,"sourceDeck":[{"term":"receive"}');
  localStorage.setItem(M, '{"version":1,"mastery":{');
  render(<App />);
  expect(localStorage.getItem(D)).toBe(
    '{"version":2,"sourceDeck":[{"term":"receive"}',
  );
  expect(localStorage.getItem(M)).toBe('{"version":1,"mastery":{');
  expect(screen.getByRole("alert").textContent).toContain("已损坏");
});
test("B | a transient deck read failure preserves valid words when writing remains available", () => {
  save();
  const old = Storage.prototype.getItem;
  const spy = vi
    .spyOn(Storage.prototype, "getItem")
    .mockImplementation(function (key) {
      if (key === D) throw Error("read failure");
      return old.call(this, key);
    });
  render(<App />);
  spy.mockRestore();
  expect(data(D).sourceDeck).toEqual(d);
});
test("C | failed save is visible during study and visible in the deck panel", () => {
  save();
  const set = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (k, v) {
    if (k === M) throw Error("write failure");
    return set.call(this, k, v);
  });
  render(<App />);
  click("认识 Q");
  click("下一个 Q");
  expect(screen.getByRole("alert").textContent).toContain("未允许保存进度");
  click("词表");
  expect(screen.getByText(/未允许保存进度/)).toBeTruthy();
});
test("D | a stale second view preserves the first view progress", () => {
  save();
  const a = within(render(<App />).container),
    b = within(render(<App />).container);
  for (const _x of [1, 2]) {
    click("认识 Q", a);
    click("下一个 Q", a);
  }
  expect(Object.keys(data(M).mastery)).toHaveLength(2);
  const saved = data(M);
  click("不认识 E", b);
  click("下一个 E", b);
  expect(data(M)).toEqual(saved);
  expect(b.getByRole("alert").textContent).toContain("未保存");
});
test("E | an accepted spelling target with NBSP accepts pasted and ordinary spaces", () => {
  const term = "take\u00a0off";
  const row = { term, meaningZh: "起飞" };
  render(<App />);
  fireEvent.change(screen.getByRole("textbox", { name: "词表内容" }), {
    target: { value: JSON.stringify([row]) },
  });
  click("识别词表");
  click(/开始背这/);
  for (let n = 0; n < 3; n++) {
    click("不认识 E");
    click("下一个 E");
  }
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: term } });
  expect(input.value).toBe("take off");
  fireEvent.change(input, { target: { value: "" } });
  fireEvent.change(input, { target: { value: "take off" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(input.readOnly).toBe(true);
  expect(screen.queryByText(/再拼一次/)).toBeNull();
});
test("F | 0 of 2 from a mastered deck returns directly to study", () => {
  save();
  localStorage.setItem(
    M,
    JSON.stringify({
      version: 1,
      mastery: Object.fromEntries(
        createCardIds(d).map((id) => [id, { streak: 3 }]),
      ),
    }),
  );
  const { unmount } = render(<App />);
  click("看释义选词");
  for (const _n of [1, 2]) {
    click("不知道 5");
    click("下一题 N");
  }
  expect(screen.getByText("答对 0 / 2")).toBeTruthy();
  click("返回学习");
  expect(screen.getByRole("button", { name: "认识 Q" })).toBeTruthy();
  unmount();
  render(<App />);
  expect(screen.getByRole("button", { name: "认识 Q" })).toBeTruthy();
});
