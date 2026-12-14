import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import App from "./App.jsx";
import { createCardIds } from "./cardIdentity.js";
import {
  DECK_STORAGE_KEY,
  DECK_STORAGE_VERSION,
} from "./storage/learningStorage.js";
import { THEME_STORAGE_KEY } from "./hooks/useThemePreference.js";
import { MASTERY_STORAGE_KEY } from "./storage/masteryStorage.js";

const alpha = {
  term: "Alpha",
  syllables: "Al-pha",
  respell: "[AL-fuh]",
  pos: "n.",
  meaning: "the first item in a group",
  meaningZh: "第一项",
  wordOrigin: "来自希腊字母 alpha。",
  relatedWord: "omega — 最后一项",
  examples: [
    { usage: "order", sentence: "Alpha comes first.", focus: "Alpha" },
    { usage: "order", sentence: "Alpha is here.", focus: "Alpha" },
    { usage: "name", sentence: "The team is called Alpha.", focus: "Alpha" },
  ],
};

const beta = {
  term: "Beta",
  syllables: "Be·ta",
  respell: "[BAY-tuh]",
  pos: "n.",
  meaning: "the second item in a group",
  meaningZh: "第二项",
  examples: [{ sentence: "Beta comes second.", focus: "Beta" }],
};

const nasa = {
  ...alpha,
  term: "NASA",
  syllables: "N-A-S-A",
};

const saveAssets = (sourceDeck = [alpha], removedCardIds = [], waves = []) => {
  window.localStorage.setItem(
    DECK_STORAGE_KEY,
    JSON.stringify({
      version: DECK_STORAGE_VERSION,
      sourceDeck,
      removedCardIds,
      waves,
    }),
  );
};

const press = (key, code = key) => fireEvent.keyDown(document, { key, code });
const currentWordButton = () => document.querySelector(".word-copy");
const openSettings = () => {
  fireEvent.click(screen.getByRole("button", { name: "设置" }));
  return screen.getByRole("dialog", { name: "设置" });
};

const closePanel = () =>
  fireEvent.click(screen.getByRole("button", { name: "关闭面板" }));

const openDeck = () => {
  fireEvent.click(screen.getByRole("button", { name: "词表", exact: true }));
  return screen.getByRole("dialog", { name: "词表" });
};

const openImport = () => {
  if (document.querySelector(".import-view")) return;
  if (screen.queryByRole("button", { name: "词表", exact: true })) {
    openDeck();
    fireEvent.click(screen.getByRole("button", { name: /添加新词表/ }));
    return;
  }
  // Empty/deck-less pages may already be showing the import view.
  expect(document.querySelector(".import-view")).toBeTruthy();
};

const previewImport = (text) => {
  openImport();
  fireEvent.click(screen.getByRole("button", { name: "粘贴" }));
  fireEvent.change(screen.getByRole("textbox", { name: "词表内容" }), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole("button", { name: "识别词表" }));
};

const importViaPaste = (text) => {
  previewImport(text);
  fireEvent.click(screen.getByRole("button", { name: /开始背这/ }));
};

const openPractice = (label) => {
  openDeck();
  fireEvent.click(screen.getByText("小练习"));
  fireEvent.click(screen.getByRole("button", { name: label }));
};

const enableAutomaticPronunciation = () => {
  openSettings();
  fireEvent.click(screen.getByRole("switch", { name: /自动朗读/ }));
  closePanel();
};

const enableSpelling = () => {
  openSettings();
  fireEvent.click(screen.getByRole("radio", { name: /认词\+拼全部/ }));
  closePanel();
};

const startSingleCardSpelling = () => {
  enableSpelling();
  press("q", "KeyQ");
  expect(screen.getByText(alpha.meaning)).toBeTruthy();
  press("q", "KeyQ");
  expect(screen.getByRole("heading", { name: alpha.meaningZh })).toBeTruthy();
  expect(document.querySelector(".meaning-en").textContent).toBe(alpha.meaning);
  return screen.getByRole("textbox", { name: "输入英文拼写" });
};

const aiResponse = (request) => {
  const items = JSON.parse(
    JSON.parse(request.body).messages[1].content,
  ).items.map((item) => {
    const counterpart = item.relatedWord
      ? item.relatedWord.split(" — ")[0]
      : "improvise";
    return {
      index: item.index,
      term: item.term,
      meaning: "make a plan",
      meaningZh: "计划",
      relatedWord: `${counterpart} — 当场发挥，目标词事先计划`,
      microScene: "把散乱纸条排成一步步计划。",
      distractors: ["invent", "design"],
      usageTags: ["动作"],
      memorySketch: {
        left: { icon: "notes", label: "散乱纸条" },
        right: { icon: "plan", label: "执行步骤" },
        link: "事先排好",
      },
      miniScenario: "She plans every step in advance.",
      examples: [
        { sentence: `They ${item.term} a plan.`, focus: `${item.term} a plan` },
      ],
      contrastScenarios: [
        {
          scenario: "She prepares every step before starting.",
          answer: item.term,
          explanation: "事先计划。",
        },
        {
          scenario: "A plan fails and she makes up a solution on the spot.",
          answer: counterpart,
          explanation: "当场发挥。",
        },
      ],
    };
  });
  return {
    ok: true,
    json: async () => ({
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify({ items }) },
        },
      ],
    }),
  };
};

const enableAI = (apiKey = "test-key-not-a-secret") => {
  openDeck();
  fireEvent.click(screen.getByText("DeepSeek 自动补全（进阶）"));
  fireEvent.change(screen.getByLabelText("DeepSeek API key"), {
    target: { value: apiKey },
  });
};

describe("FlashVocab 3.0", () => {
  test("mouse activation keeps the shortcut field focused until a key is pressed", async () => {
    saveAssets([alpha]);
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "设置" }));
    const field = screen.getByRole("button", { name: "设置认识快捷键" });
    field.focus();
    fireEvent.click(field, { detail: 1 });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(document.activeElement).toBe(field);
    expect(field.getAttribute("aria-pressed")).toBe("true");
    expect(field.textContent).toContain("按下新按键");
    fireEvent.keyDown(field, { key: "a", code: "KeyA" });
    expect(field.textContent).toBe("A");
    expect(field.getAttribute("aria-pressed")).toBe("false");
  });
  test("Tab and Shift+Tab leave shortcut recording and clear its prompt", async () => {
    saveAssets([alpha]);
    render(<App />);
    openSettings();
    const known = screen.getByRole("button", { name: "设置认识快捷键" });
    const unknown = screen.getByRole("button", { name: "设置不认识快捷键" });

    await userEvent.click(known);
    await userEvent.tab();
    expect(document.activeElement).toBe(unknown);
    expect(known.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByText("请按下新按键。")).toBeNull();

    await userEvent.click(unknown);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(known);
    expect(unknown.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByText("请按下新按键。")).toBeNull();
  });

  test("default recognition shortcuts follow physical Q and E positions", () => {
    saveAssets([alpha, beta]);
    render(<App />);

    press("q", "KeyA");
    expect(screen.queryByRole("button", { name: "下一个 Q" })).toBeNull();
    press("a", "KeyQ");
    expect(screen.getByRole("button", { name: "记错了 E" })).toBeTruthy();
    press(".", "KeyE");
    expect(screen.getByRole("button", { name: "认识 Q" })).toBeTruthy();
  });

  test("a single character with a multi-character uppercase form survives reload", () => {
    saveAssets([alpha, beta]);
    const app = render(<App />);
    openSettings();
    const known = screen.getByRole("button", { name: "设置认识快捷键" });
    const unknown = screen.getByRole("button", { name: "设置不认识快捷键" });
    fireEvent.click(known);
    fireEvent.keyDown(known, { key: "ß", code: "Minus" });
    fireEvent.click(unknown);
    fireEvent.keyDown(unknown, { key: "d", code: "KeyD" });

    app.unmount();
    render(<App />);
    expect(screen.getByRole("button", { name: "认识 ß" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "不认识 D" })).toBeTruthy();
    press("ß", "Minus");
    expect(screen.getByRole("button", { name: "下一个 ß" })).toBeTruthy();
  });

  test("recognition shortcuts can be changed, reject conflicts, and persist", () => {
    saveAssets([alpha, beta]);
    const app = render(<App />);
    openSettings();
    const known = screen.getByRole("button", { name: "设置认识快捷键" });
    fireEvent.click(known);
    fireEvent.keyDown(known, { key: "e", code: "KeyE" });
    expect(screen.getByText("这个按键已被使用，请选择其他按键。")).toBeTruthy();
    fireEvent.keyDown(known, { key: "a", code: "KeyA" });
    const unknown = screen.getByRole("button", { name: "设置不认识快捷键" });
    fireEvent.click(unknown);
    fireEvent.keyDown(unknown, { key: "d", code: "KeyD" });
    closePanel();
    expect(screen.getByRole("button", { name: "认识 A" })).toBeTruthy();
    press("q", "KeyQ");
    expect(screen.queryByRole("button", { name: /下一个/ })).toBeNull();
    press("a", "KeyQ");
    expect(screen.getByRole("button", { name: "下一个 A" })).toBeTruthy();
    press("a", "KeyQ");
    press("d", "KeyD");
    expect(screen.getByRole("button", { name: "下一个 D" })).toBeTruthy();
    press("d", "KeyD");
    app.unmount();
    const reloaded = render(<App />);
    expect(screen.getByRole("button", { name: "不认识 D" })).toBeTruthy();
    openSettings();
    fireEvent.click(screen.getByRole("button", { name: "恢复默认" }));
    closePanel();
    expect(screen.getByRole("button", { name: "认识 Q" })).toBeTruthy();
    reloaded.unmount();
    render(<App />);
    press("a", "KeyQ");
    expect(screen.getByRole("button", { name: "下一个 Q" })).toBeTruthy();
  });
  test.each(["", "[AL-fuh]"])(
    "missing part of speech leaves no placeholder and retains supplied pronunciation (%s)",
    (respell) => {
      saveAssets([{ term: "Alpha", respell }]);
      render(<App />);
      expect(screen.queryByText("词性未提供")).toBeNull();
      expect(document.querySelector(".learning-context")).toBeNull();
      expect(document.querySelector(".study-view .eyebrow")).toBeNull();
      expect(Boolean(document.querySelector(".word-meta"))).toBe(
        Boolean(respell),
      );
      if (respell) expect(screen.getByText(respell)).toBeTruthy();
    },
  );
  test("large word banks label only nine shortcuts and keep later choices clickable", () => {
    saveAssets(
      Array.from({ length: 12 }, (_, index) => ({
        term: `word${index}`,
        examples: [
          { sentence: `Use word${index} here.`, focus: `word${index}` },
        ],
      })),
    );
    render(<App />);
    openPractice("填搭配");
    const choices = within(
      screen.getByRole("group", { name: "选择答案" }),
    ).getAllByRole("button");
    expect(choices).toHaveLength(12);
    expect(document.querySelectorAll(".question-options kbd")).toHaveLength(9);
    expect(choices[9].querySelector("kbd")).toBeNull();
    expect(screen.getByText(/前 9 项按 1–9/)).toBeTruthy();
    press("0", "Digit0");
    expect(document.querySelector(".question-feedback")).toBeNull();
    expect(screen.queryByRole("button", { name: /不知道/ })).toBeNull();
    fireEvent.click(choices[9]);
    expect(document.querySelector(".question-feedback")).toBeTruthy();
    expect(choices[9].disabled).toBe(true);
    press("n", "KeyN");
    const fifth = within(screen.getByRole("group", { name: "选择答案" })).getAllByRole("button")[4];
    press("5", "Digit5");
    expect(fifth.className).toMatch(/is-correct|is-incorrect/);
  });
  test("quick-known skips only recognized cards and speaks the next card synchronously", () => {
    saveAssets([alpha, beta]);
    render(<App />);
    openSettings();
    fireEvent.click(screen.getByRole("radio", { name: "只认词" }));
    fireEvent.click(screen.getByText("进阶"));
    const setting = screen.getByRole("switch", { name: /认识直接下一词/ });
    expect(setting.checked).toBe(false);
    fireEvent.click(setting);
    fireEvent.click(screen.getByRole("switch", { name: /自动朗读/ }));
    closePanel();
    const before = currentWordButton().textContent;
    window.speechSynthesis.speak.mockClear();
    window.speechSynthesis.speak.mockImplementationOnce(() =>
      expect(currentWordButton().textContent).toBe(before),
    );
    press("q", "KeyQ");
    const after = currentWordButton().textContent;
    expect(after).not.toBe(before);
    expect(
      window.speechSynthesis.speak.mock.calls[0][0].text.toLowerCase(),
    ).toBe(after);
    expect(screen.queryByTestId("study-answer")).toBeNull();
    press("e", "KeyE");
    expect(currentWordButton().textContent).not.toBe("");
    expect(screen.getByTestId("study-answer")).toBeTruthy();
    press("q", "KeyQ");
    press("q", "KeyQ");
    press("q", "KeyQ");
    expect(
      screen.getByRole("heading", { name: "这轮背完了" }),
    ).toBeTruthy();
  });
  test("file import only accepts JSON and does not save before confirmation", async () => {
    render(<App />);
    const fileInput = document.querySelector('input[type="file"]');
    fireEvent.change(fileInput, {
      target: {
        files: [{ name: "words.md", text: async () => "alpha 第一项" }],
      },
    });
    expect((await screen.findByRole("alert")).textContent).toContain(
      "暂不支持直接读取",
    );
    fireEvent.change(fileInput, {
      target: {
        files: [
          {
            name: "words.json",
            text: async () => JSON.stringify([alpha, beta]),
          },
        ],
      },
    });
    await screen.findByRole("heading", { name: "核对词表" });
    expect(
      JSON.parse(window.localStorage.getItem(DECK_STORAGE_KEY)).sourceDeck,
    ).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "开始背这 2 个词" }));
    expect(
      JSON.parse(window.localStorage.getItem(DECK_STORAGE_KEY)).sourceDeck,
    ).toHaveLength(2);
  });

  test("file recovery offers a revision prompt and saves the corrected deck only on confirmation", async () => {
    render(<App />);
    const storedBefore = window.localStorage.getItem(DECK_STORAGE_KEY);
    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [{ name: "words.md" }] },
    });
    fireEvent.click(await screen.findByRole("button", { name: "改用粘贴 AI 回复" }));
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "先用 AI 整理词表" }));
    expect(screen.getByText("words.md")).toBeTruthy();

    const reply = '[{"meaningZh":"第一项"}]';
    const replyField = screen.getByRole("textbox", { name: "AI 回复" });
    fireEvent.change(replyField, { target: { value: reply } });
    fireEvent.click(screen.getByRole("button", { name: "生成词表" }));
    expect(screen.getByRole("alert").textContent).toContain("缺少单词");
    fireEvent.click(screen.getByRole("button", { name: "复制给 AI 重改" }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(
      expect.stringContaining(reply),
    ));

    const corrected = "```json\n" + JSON.stringify([alpha]) + "\n```";
    fireEvent.change(replyField, { target: { value: corrected } });
    fireEvent.click(screen.getByRole("button", { name: "生成词表" }));
    expect(screen.getByRole("heading", { name: "核对词表" })).toBeTruthy();
    expect(window.localStorage.getItem(DECK_STORAGE_KEY)).toBe(storedBefore);
    fireEvent.click(screen.getByRole("button", { name: "开始背这 1 个词" }));
    expect(currentWordButton().textContent).toBe("alpha");
    expect(JSON.parse(window.localStorage.getItem(DECK_STORAGE_KEY)).sourceDeck[0].term).toBe("Alpha");
  });

  test("a bad second JSON entry cannot silently import the valid first entry", async () => {
    render(<App />);
    const reply = JSON.stringify([alpha, { meaningZh: "缺单词" }]);
    previewImport(reply);
    expect(screen.getByRole("alert").textContent).toContain("第 2 个词缺少单词");
    expect(screen.getByRole("alert").textContent).not.toContain("term");
    expect(
      JSON.parse(window.localStorage.getItem(DECK_STORAGE_KEY)).sourceDeck,
    ).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /开始背这/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "复制给 AI 重改" }));
    await screen.findByText(/已复制，发给 AI 后粘贴新回复/);
    expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(
      expect.stringContaining(reply),
    );
    expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(
      expect.stringContaining("缺少非空字符串 term"),
    );
  });

  test("a fixed JSON word list previews and starts learning", () => {
    render(<App />);
    previewImport(
      JSON.stringify([
        { term: "delta", meaningZh: "德尔塔" },
        { term: "omega", meaningZh: "欧米伽" },
      ]),
    );
    expect(screen.getByRole("heading", { name: "核对词表" })).toBeTruthy();
    const steps = screen.getByRole("list", { name: "导入步骤" });
    expect(
      within(steps)
        .getByText("核对")
        .closest("li")
        .getAttribute("aria-current"),
    ).toBe("step");
    expect(screen.getByText(/2 个有中文释义/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "开始背这 2 个词" }));
    expect(currentWordButton()).toBeTruthy();
    expect(document.querySelector(".undo-toast").textContent).toContain(
      "已加入 2 个词",
    );
    expect(document.querySelector(".undo-toast").textContent).not.toContain("W1");
    expect(screen.getByText("先想意思，再选认识或不认识。")).toBeTruthy();
    press("q", "KeyQ");
    expect(screen.getByTestId("study-answer")).toBeTruthy();
    expect(screen.queryByText("先想意思，再选认识或不认识。")).toBeNull();
    expect(document.querySelector(".undo-toast")).toBeNull();
    expect(screen.getByRole("button", { name: "撤销新增" })).toBeTruthy();
  });
  test("word banks display title-cased terms while scoring and saving original values", () => {
    saveAssets([{ ...alpha, term: "alpha" }]);
    render(<App />);
    openPractice("填搭配");
    const options = screen.getByRole("group", { name: "选择答案" });
    expect(
      within(options).getByRole("button", { name: /^Omega \d/ }),
    ).toBeTruthy();
    fireEvent.click(within(options).getByRole("button", { name: /^Alpha \d/ }));
    expect(screen.getByText("答对了")).toBeTruthy();
    expect(
      JSON.parse(window.localStorage.getItem(DECK_STORAGE_KEY)).sourceDeck[0]
        .term,
    ).toBe("alpha");
  });
  test("missing contrast material gives a preparation path without exposing schema names", () => {
    saveAssets();
    render(<App />);
    openPractice("辨析易混词");
    const notice = screen.getByRole("status").textContent;
    expect(notice).toContain("在「词表」用 DeepSeek 补全");
    expect(notice).not.toMatch(/relatedWord|miniScenario|contrastScenarios/);
    expect(currentWordButton().textContent).toBe("alpha");
    expect(screen.queryByRole("group", { name: "选择答案" })).toBeNull();
  });
  test.each([false, true])(
    "sample feedback distinguishes first load from replacement (existing=%s)",
    (existing) => {
      if (existing) saveAssets();
      render(<App />);
      if (existing) {
        openDeck();
        fireEvent.click(screen.getByText("重置与示例"));
        fireEvent.click(
          screen.getByRole("button", { name: "试用 24 个示例词" }),
        );
        fireEvent.click(screen.getByRole("button", { name: "确认替换" }));
        closePanel();
      } else
        fireEvent.click(
          screen.getByRole("button", { name: /试用 24 个示例词/ }),
        );
      expect(
        screen.getByText(
          existing ? "已替换为 24 个示例词。" : "已加入 24 个示例词。",
        ),
      ).toBeTruthy();
    },
  );
  test.each(["看释义选词", "看情景选词"].flatMap((label) =>
    ["click", "keyboard"].flatMap((method) => [2, 4].map((size) => [label, method, size]))))(
    "%s supports unknown via %s with %i word options and always labels it 5",
    (label, method, size) => {
      const entries = [alpha, beta, { ...alpha, term: "Gamma", examples: [{ sentence: "Gamma is here.", focus: "Gamma" }] }, { ...beta, term: "Delta", examples: [{ sentence: "Delta is here.", focus: "Delta" }] }].slice(0, size);
      saveAssets(entries);
      render(<App />);
      openPractice(label);
      const unknown = screen.getByRole("button", { name: "不知道 5" });
      expect(within(screen.getByRole("group", { name: "选择答案" })).getAllByRole("button")).toHaveLength(size + 1);
      if (method === "keyboard") press("5", "Digit5");
      else fireEvent.click(unknown);
      expect(unknown.classList.contains("is-incorrect")).toBe(true);
      expect(unknown.disabled).toBe(true);
      expect(screen.getByText("已选")).toBeTruthy();
      expect(screen.getByText("正确")).toBeTruthy();
      expect(screen.getByRole("status").textContent).toContain("正确答案：");
      const mistakes = () => Object.values(JSON.parse(window.localStorage.getItem(MASTERY_STORAGE_KEY)).mastery).reduce((sum, item) => sum + item.mistakes, 0);
      expect(mistakes()).toBe(1);
      press("5", "Digit5");
      fireEvent.click(unknown);
      expect(mistakes()).toBe(1);
      press("n", "KeyN");
      expect(screen.queryByText("已选")).toBeNull();
      expect(screen.getByRole("button", { name: "不知道 5" }).disabled).toBe(false);
    },
  );

  test.each([true, false])(
    "quiz feedback identifies the correct answer and selected mistake (correct=%s)",
    (correct) => {
      saveAssets([alpha, beta]);
      render(<App />);
      openPractice("看释义选词");
      const answer =
        document.querySelector(".question-prompt").textContent === alpha.meaning
          ? alpha.term
          : beta.term;
      const options = within(
        screen.getByRole("group", { name: "选择答案" }),
      ).getAllByRole("button");
      const selected = options.find(
        (option) => option.textContent.startsWith(answer) === correct,
      );
      fireEvent.click(selected);
      expect(
        within(document.querySelector(".is-correct")).getByText("正确"),
      ).toBeTruthy();
      expect(document.querySelectorAll(".is-incorrect")).toHaveLength(
        correct ? 0 : 1,
      );
      if (!correct)
        expect(within(selected).getByText("已选（错）")).toBeTruthy();
      expect(options.every((option) => option.disabled)).toBe(true);
    },
  );
  test("cycle summary separates continuation from the four practice choices", () => {
    saveAssets([alpha, beta]);
    render(<App />);
    for (let index = 0; index < 2; index += 1) {
      press("q", "KeyQ");
      press("q", "KeyQ");
    }
    const actions = screen.getByRole("group", { name: "结算操作" });
    expect(within(actions).getAllByRole("button")).toHaveLength(2);
    const practice = screen.getByRole("region", { name: "小练习" });
    expect(within(practice).getAllByRole("button")).toHaveLength(4);
    const mcq = within(practice).getByRole("button", { name: "看释义选词" });
    expect(within(practice).queryByText("给定义，选对应词")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "切换词表" }));
    expect(screen.getByRole("dialog", { name: "词表" })).toBeTruthy();
    expect(document.querySelector(".import-view")).toBeNull();
    closePanel();
    expect(screen.getByRole("heading", { name: "这轮背完了" })).toBeTruthy();
    fireEvent.click(mcq);
    expect(
      screen.getByRole("heading", { name: "选最贴切的词" }),
    ).toBeTruthy();
  });
  test("DeepSeek material is applied atomically, stays local without the key, and can be undone", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, request) =>
      aiResponse(request),
    );
    saveAssets();
    render(<App />);
    enableAI();
    fireEvent.click(screen.getByRole("button", { name: "开始补全" }));
    expect((await screen.findAllByText(/已补全 1 个词/)).length).toBeGreaterThan(0);
    expect(JSON.stringify(window.localStorage)).not.toContain(
      "test-key-not-a-secret",
    );
    const stored = JSON.parse(window.localStorage.getItem(DECK_STORAGE_KEY));
    expect(stored.sourceDeck[0].examples).toHaveLength(3);
    expect(stored.sourceDeck[0].microScene).toBe("把散乱纸条排成一步步计划。");
    fireEvent.click(screen.getByRole("button", { name: "关闭面板" }));
    press("e", "KeyE");
    expect(screen.queryByText("把散乱纸条排成一步步计划。")).toBeNull();
    expect(screen.queryByRole("img", { name: /Alpha 的记忆图/ })).toBeNull();
    expect(screen.getByLabelText("例句")).toBeTruthy();
    expect(screen.queryByText(alpha.wordOrigin)).toBeNull();
    fireEvent.click(document.querySelector(".undo-toast button"));
    expect(screen.queryByText("把散乱纸条排成一步步计划。")).toBeNull();
    expect(currentWordButton().textContent).toBe("alpha");
  });

  test("DeepSeek filling failures and cancellation keep the active wave and learning scene", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: false, status: 401 });
    saveAssets();
    render(<App />);
    enableAI();
    fireEvent.click(screen.getByRole("button", { name: "开始补全" }));
    await screen.findByText(/API key 无效/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockImplementation(
      (url, request) =>
        new Promise((resolve, reject) => {
          request.signal.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          );
        }),
    );
    fireEvent.click(screen.getByRole("button", { name: "开始补全" }));
    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    await screen.findByText(/已取消补全/);
    closePanel();
    expect(currentWordButton().textContent).toBe("alpha");
    expect(
      JSON.parse(window.localStorage.getItem(DECK_STORAGE_KEY)).sourceDeck,
    ).toHaveLength(1);
  });
  test("contrast practice gives a two-word boundary choice and shows the distinction after answering", () => {
    saveAssets([
      { ...alpha, miniScenario: "The item appears before all the others." },
    ]);
    render(<App />);
    openPractice("辨析易混词");
    expect(
      screen.getByRole("heading", { name: "选更合适的词" }),
    ).toBeTruthy();
    expect(document.querySelectorAll(".question-options button")).toHaveLength(
      2,
    );
    press("1", "Digit1");
    expect(screen.getByText(alpha.relatedWord)).toBeTruthy();
    press("n", "KeyN");
    expect(
      screen.getByRole("heading", { name: /答对 .+ \/ 1/ }),
    ).toBeTruthy();
  });
  test("word bank practice uses focus cloze with a shortcut tooltip and answer feedback", () => {
    saveAssets([alpha, beta]);
    render(<App />);
    openPractice("填搭配");
    expect(
      screen.getByRole("heading", { name: "选出正确搭配" }),
    ).toBeTruthy();
    expect(document.querySelector(".question-prompt").textContent).toContain(
      "____",
    );
    const tip = screen.getByRole("button", { name: "快捷键说明" });
    expect(
      document.getElementById(tip.getAttribute("aria-describedby")).textContent,
    ).toContain("前 9 项按 1–9");
    expect(screen.queryByText(/词库含当前词表全部词/)).toBeNull();
    press("1", "Digit1");
    expect(screen.getByText(/搭配：/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "返回学习" }));
    expect(currentWordButton()).toBeTruthy();
  });
  test("a new wave with usable examples still starts with recognition, not a surprise quiz", () => {
    render(<App />);
    importViaPaste(JSON.stringify([alpha, beta]));
    expect(currentWordButton()).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: /认词进度/ })).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "根据情景选词" }),
    ).toBeNull();
    openPractice("看情景选词");
    expect(
      screen.getByRole("heading", { name: "根据情景选词" }),
    ).toBeTruthy();
  });
  test("adding a second wave retains old words and allows switching or full review", () => {
    saveAssets();
    render(<App />);
    enableSpelling();
    importViaPaste(JSON.stringify([beta]));
    expect(currentWordButton().textContent).toBe("beta");
    const stored = JSON.parse(window.localStorage.getItem(DECK_STORAGE_KEY));
    expect(stored.sourceDeck).toHaveLength(2);
    expect(stored.waves.map((wave) => wave.status)).toEqual(["cold", "active"]);
    openDeck();
    fireEvent.click(screen.getByRole("button", { name: "背这组" }));
    expect(currentWordButton().textContent).toBe("alpha");
    openDeck();
    fireEvent.click(screen.getByRole("button", { name: "全部复习" }));
    openSettings();
    expect(screen.getByRole("radio", { name: "认词+拼全部" }).checked).toBe(true);
    closePanel();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuemax")).toBe(
      "2",
    );
  });
  test("round summary counts the first unknown once and agrees with persisted mastery", () => {
    saveAssets();
    render(<App />);
    press("e", "KeyE");
    press("q", "KeyQ");
    for (let repeat = 0; repeat < 2; repeat += 1) {
      press("q", "KeyQ");
      press("q", "KeyQ");
    }
    const input = screen.getByRole("textbox", { name: "输入英文拼写" });
    fireEvent.change(input, { target: { value: "alpha" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("认识 0 · 不认识 1")).toBeTruthy();
    expect(screen.queryByText(/模糊/)).toBeNull();
    expect(screen.getByText("还有 1 个词不熟。")).toBeTruthy();
    const details = screen.getByText("查看明细").closest("details");
    expect(details.open).toBe(false);
    fireEvent.click(screen.getByText("查看明细"));
    expect(details.open).toBe(true);
    expect(screen.getByText("不熟 1 · 未练 0 · 渐熟 0 · 已掌握 0")).toBeTruthy();
    const [cardId] = createCardIds([alpha]);
    const stored = JSON.parse(window.localStorage.getItem(MASTERY_STORAGE_KEY));
    expect(stored.mastery[cardId].fuzzy).toBe(0);
    expect(stored.mastery[cardId].mistakes).toBe(1);
  });
  test("a wave can be renamed from the deck panel and undone", () => {
    saveAssets();
    render(<App />);
    openDeck();
    fireEvent.click(screen.getByRole("button", { name: "改名" }));
    fireEvent.change(screen.getByRole("textbox", { name: "改名 W1" }), {
      target: { value: "Unit 5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    expect(screen.getAllByText("Unit 5").length).toBeGreaterThan(0);
    fireEvent.click(document.querySelector(".undo-toast button"));
    expect(screen.queryAllByText("Unit 5")).toHaveLength(0);
    expect(screen.getAllByText("W1").length).toBeGreaterThan(0);
  });
  test("a wave exports only its unremoved entries as a named JSON file", async () => {
    const sourceDeck = [
      { ...alpha, waveId: "wave-a" },
      { ...beta, term: "Removed", waveId: "wave-a" },
      { ...beta, waveId: "wave-b" },
    ];
    const ids = createCardIds(sourceDeck);
    saveAssets(sourceDeck, [ids[1]], [
      { id: "wave-a", name: "Unit / 5", status: "active", createdAt: 1 },
      { id: "wave-b", name: "Unit 6", status: "cold", createdAt: 2 },
    ]);
    let filename = "";
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () {
      filename = this.download;
    });
    render(<App />);
    const panel = openDeck();
    fireEvent.click(within(panel).getByRole("button", { name: "导出 Unit / 5 JSON" }));

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0];
    const content = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    const exported = JSON.parse(content);
    expect(exported).toHaveLength(1);
    expect(exported[0]).toMatchObject(sourceDeck[0]);
    expect(anchorClick).toHaveBeenCalledTimes(1);
    expect(filename).toBe("flashvocab-Unit _ 5.json");
    expect(screen.getByRole("dialog", { name: "词表" })).toBeTruthy();
    expect(currentWordButton().textContent).toBe("alpha");

    fireEvent.click(screen.getByText("备份与导出"));
    expect(screen.getByRole("button", { name: "导出全部 JSON（备份）" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "导出 Markdown（阅读）" })).toBeTruthy();
  });
  test("deck sorting uses full numbers and import dates while leaving undated lists at the end", () => {
    const waves = [
      { id: "wave-legacy", name: "Zebra", status: "cold" },
      { id: "wave-a", name: "W2", status: "cold", createdAt: 2 },
      { id: "wave-b", name: "w10", status: "active", createdAt: 1 },
    ];
    saveAssets([alpha, { ...alpha, waveId: "wave-a" }, { ...beta, waveId: "wave-b" }], [], waves);
    const app = render(<App />);
    const names = () => [...document.querySelectorAll(".wave-list .wave-name-row strong")].map((name) => name.textContent);

    openDeck();
    expect(names()).toEqual(["W2", "w10", "Zebra"]);
    fireEvent.change(screen.getByRole("combobox", { name: "词表排序" }), { target: { value: "oldest" } });
    expect(names()).toEqual(["w10", "W2", "Zebra"]);
    fireEvent.change(screen.getByRole("combobox", { name: "词表排序" }), { target: { value: "name" } });
    expect(names()).toEqual(["W2", "w10", "Zebra"]);
    expect(JSON.parse(localStorage.getItem(DECK_STORAGE_KEY)).waves.map(({ id }) => id)).toEqual(waves.map(({ id }) => id));

    app.unmount();
    render(<App />);
    openDeck();
    expect(screen.getByRole("combobox", { name: "词表排序" }).value).toBe("name");
    expect(names()).toEqual(["W2", "w10", "Zebra"]);
  });
  test("reviewing selected decks survives sorting and reload and brings back only their mastered words", () => {
    const sourceDeck = [alpha, { ...beta, waveId: "wave-b" }, { ...nasa, waveId: "wave-c" },
      { ...beta, term: "Removed", waveId: "wave-c" }];
    const [alphaId, betaId, nasaId, removedId] = createCardIds(sourceDeck);
    const waves = [
      { id: "wave-legacy", name: "W1", status: "cold" },
      { id: "wave-b", name: "W2", status: "active", createdAt: 2 },
      { id: "wave-c", name: "W3", status: "cold", createdAt: 3 },
    ];
    saveAssets(sourceDeck, [removedId], waves);
    const mastered = { streak: 3, mistakes: 1, fuzzy: 0, lastSeen: 100 };
    const mastery = Object.fromEntries([alphaId, betaId, nasaId].map((id) => [id, mastered]));
    localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify({ version: 1, mastery }));
    const stored = (key) => JSON.parse(localStorage.getItem(key));
    const app = render(<App />);

    openDeck();
    fireEvent.click(screen.getByRole("button", { name: "多选" }));
    const review = screen.getByRole("button", { name: "复习所选" });
    expect(review.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "W1" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "W3" }));
    fireEvent.change(screen.getByRole("combobox", { name: "词表排序" }), { target: { value: "name" } });
    expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(2);
    fireEvent.click(review);
    expect(stored(DECK_STORAGE_KEY).waves.map(({ status }) => status)).toEqual(["active", "cold", "active"]);
    expect(stored(DECK_STORAGE_KEY).removedCardIds).toEqual([removedId]);
    expect(stored(MASTERY_STORAGE_KEY).mastery).toEqual({
      [alphaId]: { ...mastered, streak: 0 }, [betaId]: mastered, [nasaId]: { ...mastered, streak: 0 },
    });
    expect(["alpha", "nasa"]).toContain(currentWordButton().textContent.toLowerCase());

    fireEvent.click(screen.getByRole("button", { name: "撤销切换" }));
    expect(stored(MASTERY_STORAGE_KEY).mastery).toEqual(mastery);
    openDeck();
    fireEvent.click(screen.getByRole("button", { name: "多选" }));
    expect(screen.queryAllByRole("checkbox", { checked: true })).toEqual([]);
    fireEvent.click(screen.getByRole("checkbox", { name: "W1" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "W3" }));
    fireEvent.click(screen.getByRole("button", { name: "复习所选" }));
    app.unmount();
    render(<App />);
    expect(["alpha", "nasa"]).toContain(currentWordButton().textContent.toLowerCase());
    expect(openDeck().querySelector(".deck-summary strong").textContent).toBe("W1、W3");
  });
  test("batch delete confirms the exact decks and undoes them together", () => {
    const sourceDeck = [alpha, { ...beta, waveId: "wave-b" }, { ...nasa, waveId: "wave-c" }];
    const [alphaId, betaId, nasaId] = createCardIds(sourceDeck);
    const waves = [
      { id: "wave-legacy", name: "W1", status: "cold" },
      { id: "wave-b", name: "W2", status: "active", createdAt: 2 },
      { id: "wave-c", name: "W3", status: "active", createdAt: 3 },
    ];
    saveAssets(sourceDeck, [alphaId], waves);
    const progress = { streak: 1, mistakes: 0, fuzzy: 0, lastSeen: 100 };
    const mastery = { [alphaId]: progress, [betaId]: progress, [nasaId]: progress };
    localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify({ version: 1, mastery }));
    const stored = (key) => JSON.parse(localStorage.getItem(key));
    render(<App />);
    openDeck();
    fireEvent.click(screen.getByRole("button", { name: "多选" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "W1" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "W2" }));
    const remove = screen.getByRole("button", { name: "删除所选" });
    fireEvent.click(remove);
    const confirmation = screen.getByRole("region", { name: "删除这 2 份词表？" });
    expect(within(confirmation).getByText("W2、W1")).toBeTruthy();
    const cancel = within(confirmation).getByRole("button", { name: "取消" });
    expect(document.activeElement).toBe(cancel);
    fireEvent.keyDown(cancel, { key: "Escape" });
    expect(document.activeElement).toBe(remove);
    expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(2);
    expect(stored(DECK_STORAGE_KEY).sourceDeck).toHaveLength(3);
    fireEvent.click(remove);
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }));
    expect(stored(DECK_STORAGE_KEY).sourceDeck.map(({ term }) => term)).toEqual(["NASA"]);
    expect(stored(DECK_STORAGE_KEY).removedCardIds).toEqual([]);
    expect(stored(MASTERY_STORAGE_KEY).mastery).toEqual({ [nasaId]: progress });
    expect(currentWordButton().textContent).toBe("NASA");

    fireEvent.click(screen.getByRole("button", { name: "撤销删除" }));
    expect(stored(DECK_STORAGE_KEY).waves.map(({ id, status }) => ({ id, status })))
      .toEqual(waves.map(({ id, status }) => ({ id, status })));
    expect(stored(DECK_STORAGE_KEY).removedCardIds).toEqual([alphaId]);
    expect(stored(MASTERY_STORAGE_KEY).mastery).toEqual(mastery);
  });
  test("deleting a cold deck requires confirmation, preserves the current card, and cleans up only its records", () => {
    const sourceDeck = [alpha, { ...beta, waveId: "wave-b" }];
    const [alphaId, betaId] = createCardIds(sourceDeck);
    const progress = { streak: 1, mistakes: 0, fuzzy: 0, lastSeen: 100 };
    saveAssets(sourceDeck, [alphaId], [
      { id: "wave-legacy", name: "旧词表", status: "cold" },
      { id: "wave-b", name: "当前词表", status: "active", createdAt: 2 },
    ]);
    localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify({ version: 1, mastery: { [alphaId]: progress, [betaId]: progress } }));
    render(<App />);
    press("q", "KeyQ");
    const revealedCard = currentWordButton();
    openDeck();
    const remove = screen.getByRole("button", { name: "删除词表 旧词表" });
    fireEvent.click(remove);
    const confirmation = screen.getByRole("region", { name: "删除「旧词表」？" });
    fireEvent.click(within(confirmation).getByRole("button", { name: "取消" }));
    expect(screen.queryByRole("button", { name: "确认删除" })).toBeNull();
    expect(document.activeElement).toBe(remove);
    fireEvent.click(remove);
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }));

    const stored = () => JSON.parse(localStorage.getItem(DECK_STORAGE_KEY));
    const mastery = () => JSON.parse(localStorage.getItem(MASTERY_STORAGE_KEY)).mastery;
    expect(stored().sourceDeck.map(({ term }) => term)).toEqual(["Beta"]);
    expect(stored().removedCardIds).toEqual([]);
    expect(mastery()).toEqual({ [betaId]: progress });
    expect(currentWordButton()).toBe(revealedCard);
    expect(screen.getByRole("button", { name: /下一个/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "撤销删除" }));
    expect(stored().sourceDeck).toHaveLength(2);
    expect(stored().removedCardIds).toEqual([alphaId]);
    expect(mastery()).toEqual({ [alphaId]: progress, [betaId]: progress });
  });
  test("after deleting the last deck, Undo stays available on the import page after the toast expires", () => {
    vi.useFakeTimers();
    try {
      saveAssets();
      render(<App />);
      openDeck();
      fireEvent.click(screen.getByRole("button", { name: "删除词表 W1" }));
      fireEvent.click(screen.getByRole("button", { name: "确认删除" }));

      expect(screen.getByRole("heading", { name: "导入你的词表" })).toBeTruthy();
      expect(JSON.parse(localStorage.getItem(DECK_STORAGE_KEY)).sourceDeck).toEqual([]);
      act(() => vi.advanceTimersByTime(5000));
      const toolbar = screen.getByRole("navigation", { name: "顶部工具栏" });
      fireEvent.click(within(toolbar).getByRole("button", { name: "撤销删除" }));
      expect(currentWordButton().textContent).toBe("alpha");
    } finally {
      vi.useRealTimers();
    }
  });
  test("saved mastery orders weak words first and graduated words can be found back with Undo", () => {
    saveAssets([alpha, beta]);
    const [alphaId, betaId] = createCardIds([alpha, beta]);
    window.localStorage.setItem(
      MASTERY_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        mastery: {
          [alphaId]: { streak: 3, mistakes: 0, fuzzy: 0, lastSeen: 1000 },
          [betaId]: { streak: 0, mistakes: 1, fuzzy: 0, lastSeen: 2000 },
        },
      }),
    );
    render(<App />);
    expect(currentWordButton().textContent).toBe("beta");
    openDeck();
    fireEvent.click(screen.getByRole("button", { name: "重新背这些词" }));
    expect(document.querySelector(".undo-toast")).toBeTruthy();
    fireEvent.click(document.querySelector(".undo-toast button"));
    expect(currentWordButton().textContent).toBe("beta");
    const stored = JSON.parse(window.localStorage.getItem(MASTERY_STORAGE_KEY));
    expect(stored.mastery[alphaId].streak).toBe(3);
  });
  test("live MCQ accepts keyboard choices, shows results, and resumes the same study scene", () => {
    saveAssets([alpha, beta]);
    render(<App />);
    const before = currentWordButton().textContent;
    openPractice("看释义选词");
    expect(
      screen.getByRole("heading", { name: "选最贴切的词" }),
    ).toBeTruthy();
    press("1", "Digit1");
    expect(screen.getByRole("status").textContent).toMatch(/答对了|正确答案/);
    press("n", "KeyN");
    press("1", "Digit1");
    press("n", "KeyN");
    expect(
      screen.getByRole("heading", { name: /答对 \d \/ 2/ }),
    ).toBeTruthy();
    expect(screen.getByRole("status").textContent).toMatch(/共 2 题/);
    fireEvent.click(screen.getByRole("button", { name: "返回学习" }));
    expect(currentWordButton().textContent).toBe(before);
  });
  test.each(["correct", "incorrect", "unknown"])(
    "MCQ %s feedback shows the target meaning without unrelated counterpart material",
    (selection) => {
      saveAssets([alpha, beta]);
      render(<App />);
      openPractice("看释义选词");
      if (document.querySelector(".question-prompt").textContent !== alpha.meaning) {
        fireEvent.click(screen.getByRole("button", { name: /^Beta/ }));
        press("n", "KeyN");
      }
      expect(document.querySelector(".question-prompt").textContent).toBe(alpha.meaning);
      if (selection === "correct") {
        fireEvent.click(screen.getByRole("button", { name: /^Alpha/ }));
      } else if (selection === "incorrect") {
        fireEvent.click(screen.getByRole("button", { name: /^Beta/ }));
      } else {
        fireEvent.click(screen.getByRole("button", { name: /不知道/ }));
      }
      const feedback = screen.getByRole("status").textContent;
      expect(feedback).toContain(alpha.meaningZh);
      expect(feedback).toContain(alpha.meaning);
      expect(feedback).not.toContain(alpha.relatedWord);
      expect(feedback).not.toContain("omega");
    },
  );
  test("the default mode skips spelling when every word is known", () => {
    saveAssets();
    render(<App />);
    press("q", "KeyQ");
    press("q", "KeyQ");
    expect(
      screen.getByRole("heading", { name: "这轮背完了" }),
    ).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "输入英文拼写" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /再背一轮/ }));
    expect(screen.getByRole("button", { name: "alpha" })).toBeTruthy();
  });
  test.each([
    ["q", "KeyQ"],
    ["e", "KeyE"],
  ])(
    "%s reveals definitions and examples with optional insights and no memory picture",
    (key, code) => {
      saveAssets([
        {
          ...alpha,
          microScene: "已有的记忆短句。",
          memorySketch: {
            left: { icon: "notes", label: "纸条" },
            right: { icon: "plan", label: "计划" },
            link: "排好",
          },
        },
      ]);
      render(<App />);
      const choices = screen.getByLabelText("认词选择");
      expect(within(choices).getAllByRole("button")).toHaveLength(2);
      press("w", "KeyW");
      expect(screen.queryByTestId("study-answer")).toBeNull();
      press(key, code);
      const meaning = document.querySelector(".meaning-block");
      expect([...meaning.children].map((line) => line.textContent)).toEqual([
        alpha.meaningZh,
        alpha.meaning,
      ]);
      expect(screen.queryByText(alpha.wordOrigin)).toBeNull();
      expect(screen.queryByText(alpha.relatedWord)).toBeNull();
      expect(screen.queryByRole("img")).toBeNull();
      expect(screen.queryByText("已有的记忆短句。")).toBeNull();
      expect(screen.getByLabelText("例句")).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: "词源与易混词" }),
      );
      expect(screen.getByText(alpha.wordOrigin)).toBeTruthy();
      expect(screen.getByText(alpha.relatedWord)).toBeTruthy();
    },
  );
  test("learning can return to preparation and resume the same revealed card", () => {
    saveAssets();
    render(<App />);
    press("e", "KeyE");
    openImport();
    expect(screen.getByRole("heading", { name: "添加新词表" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /返回学习/ }));
    expect(screen.getByText(alpha.meaning)).toBeTruthy();
  });

  test("an unknown word returns twice before spelling while the original failure remains", () => {
    saveAssets();
    render(<App />);
    enableSpelling();
    press("e", "KeyE");
    press("q", "KeyQ");
    expect(document.querySelector(".study-view .eyebrow")).toBeNull();
    expect(
      screen.getByRole("progressbar", { name: "再练一遍进度 1 / 2" }),
    ).toBeTruthy();
    expect(screen.queryByText("这轮没记住，再顺带练一遍。")).toBeNull();
    press("q", "KeyQ");
    press("q", "KeyQ");
    expect(
      screen.getByRole("progressbar", { name: "再练一遍进度 2 / 2" }),
    ).toBeTruthy();
    press("q", "KeyQ");
    press("q", "KeyQ");
    expect(screen.getByRole("textbox", { name: "输入英文拼写" })).toBeTruthy();
  });
  test("fresh visits lead with the two-step AI guide and default to paste", () => {
    render(<App />);
    const steps = screen.getByRole("list", { name: "导入步骤" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(3);
    expect(within(steps).getByText("导入")).toBeTruthy();
    expect(within(steps).getByText("核对")).toBeTruthy();
    expect(within(steps).getByText("开始")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "导入你的词表" })).toBeTruthy();

    const guide = document.querySelector(".conversion-guide");
    const sourceTabs = screen.getByRole("group", { name: "导入方式" });
    expect(guide.compareDocumentPosition(sourceTabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(guide.open).toBe(true);
    expect(guide.querySelector("summary").textContent).toBe("用 AI 整理词表");
    const privacy = screen.getByRole("button", { name: "数据说明" });
    expect(
      document.getElementById(privacy.getAttribute("aria-describedby")).textContent,
    ).toContain("仅保存在本机");
    fireEvent.click(privacy);
    expect(privacy.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("tooltip").textContent).toContain("仅保存在本机");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(privacy.getAttribute("aria-expanded")).toBe("false");
    const sources = within(sourceTabs).getAllByRole("button");
    expect(sources.map((button) => button.textContent)).toEqual(["粘贴", "文件"]);
    expect(sources[0].getAttribute("aria-pressed")).toBe("true");
    expect(sources[1].getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("textbox", { name: "词表内容" }).placeholder).toBe("在此粘贴 AI 回复");
    expect(
      screen.getByRole("button", { name: /试用 24 个示例词/ }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "设置" })).toBeNull();

    const picker = vi.spyOn(document.querySelector("input[type=file]"), "click");
    fireEvent.click(sources[1]);
    expect(picker).toHaveBeenCalledTimes(1);
    expect(sources[1].getAttribute("aria-pressed")).toBe("true");
  });

  test("adding a list shows the AI conversion handoff and accepts the returned JSON", async () => {
    saveAssets();
    render(<App />);
    openImport();
    expect(screen.getByRole("heading", { name: "添加新词表" })).toBeTruthy();
    const guide = document.querySelector(".conversion-guide");
    expect(guide.querySelector("summary").textContent).toBe("用 AI 整理词表");
    expect(guide.open).toBe(true);
    expect(screen.getByRole("button", { name: "复制提示词" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "DeepSeek" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "ChatGPT" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "复制提示词" }));
    expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(
      expect.stringContaining("词表文件或文字"),
    );
    expect(await screen.findByText(/已复制，和生词表一起发给/)).toBeTruthy();

    fireEvent.change(screen.getByRole("textbox", { name: "词表内容" }), {
      target: {
        value: JSON.stringify([
          { term: "unequivocally", meaningZh: "明确地" },
          { term: "highbrow", meaningZh: "高雅的" },
        ]),
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "识别词表" }));
    expect(screen.getByRole("heading", { name: "核对词表" })).toBeTruthy();
    expect(screen.getByText(/2 个有中文释义/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "开始背这 2 个词" }));
    expect(currentWordButton()).not.toBeNull();
  });

  test("a fenced AI reply imports like a bare JSON array", () => {
    render(<App />);
    importViaPaste(
      "```json\n" + JSON.stringify([
        { term: "lucid", meaningZh: "清醒的" },
        { term: "sturdy", meaningZh: "结实的" },
      ]) + "\n```",
    );
    expect(currentWordButton()).not.toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("JSON definitions are shown as the English meaning, not as an example", () => {
    render(<App />);
    importViaPaste(
      JSON.stringify([
        {
          term: "sacrilegious",
          pos: "adj.",
          meaningZh: "亵渎神圣的",
          meaning: "treating a holy thing or place without respect",
        },
        {
          term: "restrain",
          pos: "v.",
          meaningZh: "制止；抑制",
          meaning: "to stop somebody from doing something, especially by using",
        },
      ]),
    );
    const term = currentWordButton().textContent.trim().toLocaleLowerCase();
    press("e", "KeyE");
    const expected =
      term === "sacrilegious"
        ? "treating a holy thing or place without respect"
        : "to stop somebody from doing something, especially by using";
    expect(document.querySelector(".meaning-en").textContent).toBe(expected);
    expect(screen.queryByText("未提供释义")).toBeNull();
    expect(screen.queryByLabelText("例句")).toBeNull();
  });

  test("a saved deck with a lone definition example is repaired on load", () => {
    saveAssets([
      {
        term: "Alpha",
        meaningZh: "第一项",
        examples: [
          {
            sentence: "treating a holy thing or place without respect",
            focus: "",
          },
        ],
      },
    ]);
    render(<App />);
    press("e", "KeyE");
    expect(document.querySelector(".meaning-en").textContent).toBe(
      "treating a holy thing or place without respect",
    );
    expect(screen.queryByText("未提供释义")).toBeNull();
    expect(screen.queryByLabelText("例句")).toBeNull();
  });

  test("one copy-and-paste AI reply fills every practice requirement before import", () => {
    render(<App />);
    previewImport(
      JSON.stringify([
        { term: "abandon", meaningZh: "放弃" },
        { term: "quit", meaningZh: "停止" },
      ]),
    );
    expect(screen.getByText("2 个词缺少部分资料（可跳过）")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "用 AI 补全" }));
    expect(
      screen.getByRole("heading", { name: "用 AI 补全" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByText("查看补全提示词"));
    const prompt = screen.getByRole("textbox", { name: "补全提示词" }).value;
    for (const marker of [
      "abandon",
      "quit",
      "中文释义",
      "词源",
      "对应词",
      "sentence",
      "focus",
      "情景",
      "辨析",
    ]) {
      expect(prompt).toContain(marker);
    }
    expect(prompt).toContain("JSON");
    fireEvent.click(screen.getByRole("button", { name: "复制提示词" }));
    expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(
      expect.stringContaining("辨析"),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "AI 回复" }), {
      target: {
        value: JSON.stringify([
          {
            term: "abandon",
            pos: "v.",
            meaningZh: "放弃；抛弃",
            meaning: "to leave somebody or something",
            wordOrigin: "来自古法语 abandonner，原意「交给别人支配」。",
            relatedWord: "quit — quit 是主动停止，abandon 更强调彻底丢下。",
            examples: [
              {
                sentence: "They abandon the plan at noon.",
                focus: "abandon the plan",
              },
              {
                sentence: "We abandon old habits slowly.",
                focus: "abandon old habits",
              },
            ],
            miniScenario: "The team stops a project because the money is gone.",
            contrastScenarios: [
              {
                scenario: "The team stops a project because the money is gone.",
                answer: "abandon",
                explanation: "",
              },
              {
                scenario: "She stops playing tennis because her knee hurts.",
                answer: "quit",
                explanation: "主动停止。",
              },
            ],
          },
          {
            term: "quit",
            pos: "v.",
            meaningZh: "停止；放弃",
            meaning: "to stop doing something",
            wordOrigin: "来自古法语 quiter，原意「解除义务、放走」。",
            relatedWord: "abandon — abandon 是彻底丢下，quit 是主动停止。",
            examples: [
              {
                sentence: "They quit the team after the argument.",
                focus: "quit the team",
              },
              { sentence: "We quit sugar for a month.", focus: "quit sugar" },
            ],
            miniScenario: "A worker leaves a job by choice.",
            contrastScenarios: [
              {
                scenario: "A worker leaves a job by choice.",
                answer: "quit",
                explanation: "",
              },
              {
                scenario: "A company drops an old product for good.",
                answer: "abandon",
                explanation: "彻底丢下。",
              },
            ],
          },
        ]),
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "应用补全" }));
    expect(
      screen.getByText(/已补全 2 个词，小练习已可用/),
    ).toBeTruthy();
    expect(screen.queryByText(/还没补全资料/)).toBeNull();
    expect(
      screen.queryByRole("heading", { name: "用 AI 补全" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /开始背这 2 个词/ }));
    expect(currentWordButton()).toBeTruthy();
    for (const [label, heading] of [
      ["看释义选词", "选最贴切的词"],
      ["看情景选词", "根据情景选词"],
      ["填搭配", "选出正确搭配"],
      ["辨析易混词", "选更合适的词"],
    ]) {
      openPractice(label);
      expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
      expect(screen.getByRole("group", { name: "选择答案" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "返回学习" }));
    }
  });

  test("a partial AI reply keeps the fill panel open for the remaining words", () => {
    render(<App />);
    previewImport(
      JSON.stringify([
        { term: "abandon", meaningZh: "放弃" },
        { term: "quit", meaningZh: "停止" },
      ]),
    );
    fireEvent.click(screen.getByRole("button", { name: "用 AI 补全" }));
    fireEvent.change(screen.getByRole("textbox", { name: "AI 回复" }), {
      target: {
        value: JSON.stringify([
          {
            term: "abandon",
            pos: "v.",
            meaningZh: "放弃",
            meaning: "to leave",
            wordOrigin: "",
            relatedWord: "quit — 主动停止",
            examples: [
              { sentence: "They abandon the plan.", focus: "abandon the plan" },
            ],
          },
        ]),
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "应用补全" }));
    expect(screen.getByText(/还差 2 个/)).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "用 AI 补全" }),
    ).toBeTruthy();
  });

  test("saved decks start a fresh recognition round with layered reading content", () => {
    saveAssets();
    render(<App />);

    expect(screen.getByRole("button", { name: "alpha" })).toBeTruthy();
    expect(screen.queryByText(alpha.meaning)).toBeNull();
    press("e", "KeyE");
    expect(screen.getByRole("button", { name: "al·pha" })).toBeTruthy();
    expect(screen.getByText(alpha.meaning)).toBeTruthy();
    expect(screen.getByText(alpha.meaningZh)).toBeTruthy();
    expect(
      within(screen.getByLabelText("例句")).getAllByRole("listitem"),
    ).toHaveLength(2);
    expect(screen.queryByText("Alpha is here.")).toBeNull();
    expect(screen.queryByText(alpha.relatedWord)).toBeNull();
    expect(screen.queryByText(alpha.wordOrigin)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "词源与易混词" }));
    expect(screen.getByText(alpha.wordOrigin)).toBeTruthy();
  });

  test("Strict Mode cleanup does not cancel the browser-global speech engine", () => {
    saveAssets();
    const { unmount } = render(<App />);
    window.speechSynthesis.cancel.mockClear();

    unmount();

    expect(window.speechSynthesis.cancel).not.toHaveBeenCalled();
  });

  test("automatic study entry speaks synchronously in the initiating event before rendering the next scene", () => {
    saveAssets();
    render(<App />);
    enableAutomaticPronunciation();
    press("q", "KeyQ");
    press("q", "KeyQ");
    let summaryWasVisibleAtSpeech = false;
    const speakMock = window.speechSynthesis.speak;
    speakMock.mockClear();
    speakMock.mockImplementation(() => {
      summaryWasVisibleAtSpeech = Boolean(
        screen.queryByRole("heading", { name: "这轮背完了" }),
      );
    });
    press("Enter", "Enter");
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(summaryWasVisibleAtSpeech).toBe(true);
    expect(currentWordButton()).toBeTruthy();
    speakMock.mockImplementation(() => {});
  });

  test("Q then N runs recognition to spelling, and a first spelling error must be corrected", () => {
    saveAssets();
    render(<App />);
    enableAutomaticPronunciation();
    const input = startSingleCardSpelling();
    expect(screen.queryByText("Alpha")).toBeNull();

    fireEvent.change(input, { target: { value: "Alfa" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    expect(input.value).toBe("");
    expect(window.speechSynthesis.speak.mock.calls.at(-1)[0].text).toBe(
      "Alpha",
    );
    expect(screen.getByText(/正确答案/)).toBeTruthy();
    expect(screen.getByText("Alpha", { selector: "strong" })).toBeTruthy();

    fireEvent.change(input, { target: { value: "Alpha" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    expect(screen.getByText(/已拼对/)).toBeTruthy();
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    expect(
      screen.getByRole("heading", { name: "这轮背完了" }),
    ).toBeTruthy();
    expect(screen.getByText("写对 0 · 拼错 1")).toBeTruthy();
    press("Enter", "Enter");
    expect(screen.getByRole("progressbar", { name: /认词进度/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "alpha" })).toBeTruthy();
  });

  test("empty Enter records an unknown spelling and reveals the same correction prompt", () => {
    saveAssets();
    render(<App />);
    enableAutomaticPronunciation();
    const input = startSingleCardSpelling();
    expect(input.value).toBe("");
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    expect(input.value).toBe("");
    expect(screen.getByText(/正确答案/)).toBeTruthy();
    expect(screen.getByText("Alpha", { selector: "strong" })).toBeTruthy();
    expect(window.speechSynthesis.speak.mock.calls.at(-1)[0].text).toBe(
      "Alpha",
    );

    fireEvent.change(input, { target: { value: "Alpha" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    expect(screen.getByText(/已拼对/)).toBeTruthy();
  });

  test("spelling reads English letter keys through IME events and rejects composed text", () => {
    saveAssets();
    render(<App />);
    const input = startSingleCardSpelling();
    fireEvent.change(input, { target: { value: "Alfa" } });
    input.setSelectionRange(2, 3);

    fireEvent.keyDown(input, { key: "Process", code: "KeyP", keyCode: 229 });
    expect(input.value).toBe("Alpa");
    expect(input.selectionStart).toBe(3);
    fireEvent.compositionStart(input);
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(3);
    fireEvent.input(input, {
      target: { value: "Alpna" },
      inputType: "insertCompositionText",
      isComposing: true,
    });
    fireEvent.compositionEnd(input, { data: "你" });
    fireEvent.input(input, { target: { value: "Alp你a" } });
    expect(input.value).toBe("Alpa");
    input.setSelectionRange(3, 3);

    fireEvent.keyDown(input, { key: "Process", code: "KeyH", keyCode: 229 });
    expect(input.value).toBe("Alpha");
    fireEvent.keyDown(input, { key: "Process", code: "Enter", keyCode: 229 });
    expect(screen.getByText(/拼对了/)).toBeTruthy();
  });

  test("spelling uses a native input and pause preserves the single queue", () => {
    saveAssets();
    render(<App />);
    let input = startSingleCardSpelling();
    fireEvent.change(input, { target: { value: "Al" } });
    fireEvent.keyDown(input, { key: "Escape", code: "Escape" });

    expect(
      screen.getByRole("heading", { name: "拼写已暂停" }),
    ).toBeTruthy();
    press("Enter", "Enter");
    input = screen.getByRole("textbox", { name: "输入英文拼写" });
    expect(input.value).toBe("");

    fireEvent.keyDown(input, { key: "Escape", code: "Escape" });
    press(" ", "Space");
    expect(screen.getByRole("progressbar", { name: /认词进度/ })).toBeTruthy();
  });

  test("invalid input stays in the import preview with a clear error; a valid wave can be undone", async () => {
    saveAssets();
    render(<App />);
    openImport();
    fireEvent.click(screen.getByRole("button", { name: "粘贴" }));
    const paste = screen.getByRole("textbox", { name: "词表内容" });

    fireEvent.change(paste, { target: { value: "not a deck" } });
    fireEvent.click(screen.getByRole("button", { name: "识别词表" }));
    expect(screen.getByRole("alert").textContent).toContain("格式未识别");
    expect(screen.getByRole("alert").textContent).not.toContain("JSON");
    expect(document.querySelector(".import-view")).toBeTruthy();

    fireEvent.change(paste, {
      target: { value: JSON.stringify([{ ...beta, extraField: "preserved" }]) },
    });
    fireEvent.click(screen.getByRole("button", { name: "识别词表" }));
    fireEvent.click(screen.getByRole("button", { name: /开始背这/ }));
    expect(screen.getByRole("button", { name: "beta" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "撤销新增" })[0]);
    expect(screen.getByRole("button", { name: "alpha" })).toBeTruthy();

    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem(DECK_STORAGE_KEY));
      expect(stored.sourceDeck[0].term).toBe("Alpha");
      expect(stored.sourceDeck).toHaveLength(1);
      expect(stored.waves).toHaveLength(1);
    });
  });

  test("removing the final word shows a recoverable empty state and manual find-back", () => {
    saveAssets();
    render(<App />);
    press("Delete", "Delete");
    expect(
      screen.getByRole("heading", { name: "所有词都已移出" }),
    ).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^撤销/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "撤销移出" }));
    expect(screen.getByRole("button", { name: "alpha" })).toBeTruthy();

    press("Delete", "Delete");
    fireEvent.click(screen.getByRole("button", { name: "管理词表" }));
    fireEvent.click(screen.getByRole("button", { name: "找回" }));
    fireEvent.click(screen.getByRole("button", { name: "关闭面板" }));
    expect(screen.getByRole("button", { name: "alpha" })).toBeTruthy();
  });

  test("a reload keeps deck assets and removals but resets the learning session", () => {
    const ids = createCardIds([alpha, beta]);
    saveAssets([alpha, beta], [ids[1]]);
    const first = render(<App />);
    enableSpelling();
    press("q", "KeyQ");
    press("q", "KeyQ");
    expect(screen.getByRole("textbox", { name: "输入英文拼写" })).toBeTruthy();
    first.unmount();

    render(<App />);
    expect(screen.getByRole("progressbar", { name: /认词进度/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "alpha" })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "输入英文拼写" })).toBeNull();
    openDeck();
    expect(screen.getByText("Beta")).toBeTruthy();
  });

  test("reset keeps the deck and removed words, then Undo restores the learning scene", () => {
    const ids = createCardIds([alpha, beta]);
    saveAssets([alpha, beta], [ids[1]]);
    render(<App />);
    startSingleCardSpelling();

    openDeck();
    fireEvent.click(screen.getByText("重置与示例"));
    fireEvent.click(screen.getByRole("button", { name: "重置进度" }));
    fireEvent.click(screen.getByRole("button", { name: "确认重置" }));
    closePanel();
    expect(screen.getByRole("button", { name: "alpha" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "撤销重置" })[0]);
    expect(screen.getByRole("textbox", { name: "输入英文拼写" })).toBeTruthy();
    openDeck();
    expect(screen.getByText("Beta")).toBeTruthy();
  });

  test("plain and Shift clicks copy the right content without revealing", async () => {
    saveAssets();
    render(<App />);
    const word = screen.getByRole("button", { name: "alpha" });
    fireEvent.click(word);
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith("Alpha"),
    );
    expect(document.activeElement).not.toBe(word);
    expect(screen.queryByText(alpha.meaning)).toBeNull();

    fireEvent.click(word, { shiftKey: true });
    await waitFor(() => {
      const copied = navigator.clipboard.writeText.mock.calls.at(-1)[0];
      expect(copied).toContain("当前单词：Alpha");
      expect(copied.length).toBeGreaterThan(200);
    });
    expect(screen.queryByText(alpha.meaning)).toBeNull();
  });

  test("clipboard failure exposes the full text for manual copying", async () => {
    navigator.clipboard.writeText.mockRejectedValueOnce(new Error("denied"));
    saveAssets();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "alpha" }), {
      shiftKey: true,
    });
    expect(await screen.findByRole("textbox", { name: "" })).toBeTruthy();
    expect(screen.getByText("手动复制")).toBeTruthy();
    expect(document.querySelector(".manual-copy textarea").value).toContain(
      "当前单词：Alpha",
    );
  });

  test("recognition headings preserve fully uppercase source terms", () => {
    saveAssets([nasa]);
    render(<App />);

    expect(screen.getByRole("button", { name: "NASA" })).toBeTruthy();
    press("q", "KeyQ");
    expect(screen.getByRole("button", { name: "N·A·S·A" })).toBeTruthy();
  });

  test.each([
    ["known", "q", "KeyQ"],
    ["unknown", "e", "KeyE"],
  ])(
    "a %s recognition choice replays the current word, then advancing speaks the next",
    (_, key, code) => {
      vi.spyOn(Math, "random").mockReturnValue(0.999999);
      saveAssets([alpha, beta]);
      render(<App />);
      enableAutomaticPronunciation();
      const firstTerm = window.speechSynthesis.speak.mock.calls.at(-1)[0].text;
      let speech = window.speechSynthesis.speak.mock.calls.map(
        ([utterance]) => utterance.text,
      );
      expect(speech).toEqual([firstTerm]);
      press(key, code);
      expect(screen.getByTestId("study-answer")).toBeTruthy();
      if (key === "e") {
        expect(screen.queryByRole("button", { name: /记错了/ })).toBeNull();
      } else {
        expect(
          screen.getByRole("button", { name: /记错了/ }),
        ).toBeTruthy();
      }
      speech = window.speechSynthesis.speak.mock.calls.map(
        ([utterance]) => utterance.text,
      );
      expect(speech).toEqual([firstTerm, firstTerm]);
      press("q", "KeyQ");
      speech = window.speechSynthesis.speak.mock.calls.map(
        ([utterance]) => utterance.text,
      );
      expect(speech).toHaveLength(3);
      expect(speech[2]).not.toBe(firstTerm);
      vi.restoreAllMocks();
    },
  );

  test("the answer page keeps the whole card on Q and E", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999999);
    saveAssets([alpha, beta]);
    render(<App />);
    press("q", "KeyQ");
    const advanceKeys = [
      ...document.querySelectorAll(".study-actions button kbd"),
    ].map((element) => element.textContent);
    expect(advanceKeys).toEqual(["Q", "E"]);
    press("n", "KeyN");
    press("m", "KeyM");
    expect(screen.getByTestId("study-answer")).toBeTruthy();
    press("q", "KeyQ");
    expect(screen.queryByTestId("study-answer")).toBeNull();
    vi.restoreAllMocks();
  });

  test("E on an answer reached by choosing unknown advances as a single unknown judgment", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999999);
    saveAssets();
    render(<App />);
    enableAutomaticPronunciation();
    press("e", "KeyE");
    expect(screen.getByRole("button", { name: "下一个 E" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "下一个 Q" })).toBeNull();
    press("e", "KeyE");
    expect(
      screen.getByRole("progressbar", { name: "再练一遍进度 1 / 2" }),
    ).toBeTruthy();
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(3);
    vi.restoreAllMocks();
  });

  test("E on a revealed recognized word corrects the result and advances immediately", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999999);
    saveAssets([alpha, beta]);
    render(<App />);
    enableAutomaticPronunciation();
    const firstTerm = window.speechSynthesis.speak.mock.calls.at(-1)[0].text;
    press("q", "KeyQ");
    expect(screen.getByRole("button", { name: /记错了/ })).toBeTruthy();
    press("e", "KeyE");
    const nextTerm = window.speechSynthesis.speak.mock.calls.at(-1)[0].text;
    expect(nextTerm).not.toBe(firstTerm);
    const speech = window.speechSynthesis.speak.mock.calls.map(
      ([utterance]) => utterance.text,
    );
    expect(speech).toEqual([firstTerm, firstTerm, nextTerm]);
    vi.restoreAllMocks();
  });

  test("automatic pronunciation defaults off, can be enabled, and manual replay remains", () => {
    saveAssets();
    render(<App />);
    expect(window.speechSynthesis.speak).not.toHaveBeenCalled();
    openSettings();
    const toggle = screen.getByRole("switch", { name: /自动朗读/ });
    expect(toggle.checked).toBe(false);
    fireEvent.click(toggle);
    closePanel();
    window.speechSynthesis.speak.mockClear();
    press("q", "KeyQ");
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);
    openSettings();
    fireEvent.click(screen.getByRole("switch", { name: /自动朗读/ }));
    closePanel();
    window.speechSynthesis.speak.mockClear();
    window.speechSynthesis.cancel.mockClear();
    fireEvent.click(
      screen.getByRole("button", { name: "播放 Alpha 美式发音" }),
    );
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);
    expect(window.speechSynthesis.cancel).not.toHaveBeenCalled();

    window.speechSynthesis.speaking = true;
    fireEvent.click(
      screen.getByRole("button", { name: "播放 Alpha 美式发音" }),
    );
    expect(window.speechSynthesis.cancel).toHaveBeenCalled();
  });

  test("pronunciation shows missing-voice and playback errors, then clears on successful completion", () => {
    saveAssets();
    const getVoices = window.speechSynthesis.getVoices;
    getVoices.mockReturnValue([]);
    render(<App />);
    const replay = screen.getByRole("button", { name: /播放 Alpha/ });
    fireEvent.click(replay);
    const missingVoice = screen.getByText(/未找到英语语音/);
    expect(missingVoice.className).toBe("pronunciation-notice");
    expect(window.speechSynthesis.speak).not.toHaveBeenCalled();
    getVoices.mockReturnValue([{ lang: "en-GB", name: "British English" }]);
    fireEvent.click(replay);
    let utterance = window.speechSynthesis.speak.mock.calls.at(-1)[0];
    expect(utterance.lang).toBe("en-GB");
    act(() => utterance.onerror({ error: "audio-busy" }));
    expect(screen.getByText(/播放失败/).className).toBe(
      "pronunciation-notice",
    );
    fireEvent.click(replay);
    utterance = window.speechSynthesis.speak.mock.calls.at(-1)[0];
    act(() => utterance.onstart());
    expect(replay.classList.contains("is-speaking")).toBe(true);
    expect(screen.getByText("正在播放美式发音")).toBeTruthy();
    expect(screen.queryByText("正在播放。")).toBeNull();
    act(() => utterance.onend());
    expect(replay.classList.contains("is-speaking")).toBe(false);
    expect(screen.queryByText("正在播放美式发音")).toBeNull();
    getVoices.mockReturnValue([{ lang: "en-US", name: "Test US Voice" }]);
  });

  test("playback without a start event clears the speaker indicator and explains the failure", () => {
    vi.useFakeTimers();
    saveAssets();
    render(<App />);
    const replay = screen.getByRole("button", { name: /播放 Alpha/ });
    expect(replay.classList.contains("is-speaking")).toBe(false);
    fireEvent.click(replay);
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);
    expect(replay.classList.contains("is-speaking")).toBe(true);
    act(() => vi.advanceTimersByTime(4000));
    expect(replay.classList.contains("is-speaking")).toBe(false);
    expect(screen.getByText(/播放失败/)).toBeTruthy();
    vi.useRealTimers();
  });

  test("appearance follows live system changes and persists manual choices", () => {
    let onSystemThemeChange;
    const systemAppearance = {
      matches: true,
      media: "(prefers-color-scheme: dark)",
      addEventListener: vi.fn((_, listener) => {
        onSystemThemeChange = listener;
      }),
      removeEventListener: vi.fn(),
    };
    window.matchMedia.mockReturnValue(systemAppearance);
    saveAssets();
    const first = render(<App />);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.themePreference).toBe("system");

    systemAppearance.matches = false;
    act(() => onSystemThemeChange());
    expect(document.documentElement.dataset.theme).toBe("light");

    openSettings();
    expect(screen.getByRole("radio", { name: "跟随系统" }).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "浅色" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    first.unmount();

    render(<App />);
    expect(document.documentElement.dataset.theme).toBe("light");
    openSettings();
    expect(screen.getByRole("radio", { name: "浅色" }).checked).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "深色" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  test("pointer-clicked controls release focus so the next learning key keeps working", () => {
    vi.useFakeTimers();
    saveAssets();
    render(<App />);

    enableSpelling();
    const speaker = screen.getByRole("button", {
      name: "播放 Alpha 美式发音",
    });
    speaker.focus();
    fireEvent.click(speaker, { detail: 1 });
    act(() => vi.runOnlyPendingTimers());
    expect(document.activeElement).not.toBe(speaker);

    press("q", "KeyQ");
    expect(screen.getByText(alpha.meaning)).toBeTruthy();
    const insightButton = screen.getByRole("button", {
      name: "词源与易混词",
    });
    insightButton.focus();
    fireEvent.click(insightButton, { detail: 1 });
    act(() => vi.runOnlyPendingTimers());
    expect(document.activeElement).not.toBe(insightButton);

    press("q", "KeyQ");
    expect(screen.getByRole("textbox", { name: "输入英文拼写" })).toBeTruthy();
  });

  test("quiet peripheral state follows inactivity and learning keys, then returns on pointer or Tab", () => {
    vi.useFakeTimers();
    saveAssets();
    const { container } = render(<App />);
    const shell = container.querySelector(".app-shell");
    act(() => vi.advanceTimersByTime(2500));
    expect(shell.classList.contains("is-quiet")).toBe(true);
    fireEvent.pointerMove(window);
    expect(shell.classList.contains("is-quiet")).toBe(false);
    press("q", "KeyQ");
    expect(shell.classList.contains("is-quiet")).toBe(true);
    press("Tab", "Tab");
    expect(shell.classList.contains("is-quiet")).toBe(false);
    vi.useRealTimers();
  });

  test("header tools open immediately after inactivity without waiting for pointer movement", () => {
    vi.useFakeTimers();
    saveAssets();
    render(<App />);
    act(() => vi.advanceTimersByTime(2500));
    fireEvent.click(screen.getByRole("button", { name: "词表", exact: true }));
    expect(screen.getByRole("dialog", { name: "词表" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "关闭面板" }));
    act(() => vi.advanceTimersByTime(2500));
    fireEvent.click(screen.getByRole("button", { name: "设置" }));
    expect(screen.getByRole("dialog", { name: "设置" })).toBeTruthy();
    vi.useRealTimers();
  });

  test("Undo has one entry, handing keyboard focus from the five-second toast to the header", () => {
    vi.useFakeTimers();
    saveAssets([alpha, beta]);
    render(<App />);
    press("Delete", "Delete");
    expect(document.querySelector(".undo-toast")).toBeTruthy();
    expect(document.querySelector(".undo-button")).toBeNull();
    expect(screen.getAllByRole("button", { name: /^撤销/ })).toHaveLength(1);
    press("q", "KeyQ");
    expect(document.querySelector(".undo-toast")).toBeTruthy();
    document.querySelector(".undo-toast button").focus();
    act(() => vi.advanceTimersByTime(4999));
    expect(document.querySelector(".undo-button")).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(document.querySelector(".undo-toast")).toBeNull();
    expect(screen.getByRole("button", { name: "撤销移出" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^撤销/ })).toHaveLength(1);
    expect(document.activeElement).toBe(document.querySelector(".undo-button"));
  });

  test("Enter plus modified and repeated Q shortcuts do not change recognition state", () => {
    saveAssets();
    render(<App />);
    fireEvent.keyDown(document, { key: "Enter", code: "Enter" });
    fireEvent.keyDown(document, { key: "q", code: "KeyQ", metaKey: true });
    fireEvent.keyDown(document, { key: "q", code: "KeyQ", repeat: true });
    expect(screen.queryByText(alpha.meaning)).toBeNull();
  });

  test("word table, settings, and help open as three distinct focused panels", () => {
    saveAssets();
    render(<App />);

    openDeck();
    expect(screen.getByRole("button", { name: /添加新词表/ })).toBeTruthy();
    expect(screen.getByText("全部词表")).toBeTruthy();
    closePanel();

    openSettings();
    expect(screen.getByRole("heading", { name: "背词方式" })).toBeTruthy();
    expect(screen.queryByText("全部词表")).toBeNull();
    closePanel();

    fireEvent.click(screen.getByRole("button", { name: "操作速查" }));
    expect(screen.getByRole("dialog", { name: "操作速查" })).toBeTruthy();
    expect(screen.getByText("快捷键")).toBeTruthy();
    expect(screen.getByText("Q / E 沿用本次判断到下一词 · 原选认识时 E 改判")).toBeTruthy();
    closePanel();
    openSettings();
    fireEvent.click(screen.getByText("进阶"));
    fireEvent.click(screen.getByRole("switch", { name: /认识直接下一词/ }));
    closePanel();
    fireEvent.click(screen.getByRole("button", { name: "操作速查" }));
    expect(screen.getByText(/按 Q 直接下一词/)).toBeTruthy();
  });

  test("the panel contains Tab focus instead of sending it behind the overlay", () => {
    saveAssets();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "操作速查" }));
    const dialog = screen.getByRole("dialog", { name: "操作速查" });
    const buttons = screen
      .getAllByRole("button")
      .filter((button) => dialog.contains(button));
    buttons[0].focus();
    fireEvent.keyDown(buttons[0], { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(buttons.at(-1));
    fireEvent.keyDown(buttons.at(-1), { key: "Tab" });
    expect(document.activeElement).toBe(buttons[0]);
  });

  test.each([
    ["词表", "词表"],
    ["设置", "设置"],
    ["操作速查", "操作速查"],
  ])(
    "%s panel trigger releases focus after Esc so Q keeps learning",
    async (triggerName, dialogName) => {
      saveAssets();
      const { unmount } = render(<App />);
      const trigger = screen.getByRole("button", { name: triggerName });
      trigger.focus();
      fireEvent.click(trigger);
      expect(screen.getByRole("dialog", { name: dialogName })).toBeTruthy();
      press("Escape", "Escape");
      await waitFor(() => expect(document.activeElement).not.toBe(trigger));
      press("q", "KeyQ");
      expect(screen.getByText(alpha.meaning)).toBeTruthy();
      unmount();
    },
  );
});

describe("local learning log", () => {
  const openLog = () => {
    openDeck();
    fireEvent.click(screen.getByText("备份与导出"));
    return screen.getByRole("region", { name: "学习日志" });
  };
  test("exports both copy types, an override and distinct repeats from the UI", async () => {
    saveAssets();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<App />);
    fireEvent.click(currentWordButton());
    press("q", "KeyQ");
    navigator.clipboard.writeText.mockRejectedValueOnce(new Error("denied"));
    fireEvent.click(currentWordButton(), { shiftKey: true });
    press("e", "KeyE");
    press("e", "KeyE");
    press("e", "KeyE");
    press("q", "KeyQ");
    press("q", "KeyQ");
    const log = openLog();
    await within(log).findByText("已记录 1 次学习 · 3 次认词");
    fireEvent.click(within(log).getByRole("button", { name: "导出学习日志 JSON" }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(JSON.parse(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(URL.createObjectURL.mock.calls[0][0]);
    });
    expect(data.exposures.map(e => e.final)).toEqual([false, false, true]);
    expect(data.exposures[0]).toMatchObject({ initial: true, changed: true, scored: true });
    expect(data.events.filter(e => e.type.startsWith("copy")).map(e => [e.phase, e.result])).toEqual([
      ["before", "success"], ["answer", "manual"],
    ]);
    expect(JSON.stringify(data)).not.toContain("当前单词：");
  });

  test("pause and confirmed clear are independent of learning progress and the record preference", async () => {
    saveAssets();
    render(<App />);
    const initial = openLog();
    await within(initial).findByText("暂无学习记录");
    expect(within(initial).getByRole("button", { name: "导出学习日志 JSON" }).disabled).toBe(true);
    closePanel();
    press("e", "KeyE");
    press("q", "KeyQ");
    const log = openLog();
    await within(log).findByText("已记录 1 次学习 · 2 次认词");
    fireEvent.click(within(log).getByRole("switch", { name: "自动记录" }));
    closePanel();
    press("q", "KeyQ");
    press("q", "KeyQ");
    const snapshot = localStorage.getItem(MASTERY_STORAGE_KEY);
    const panel = openLog();
    fireEvent.click(within(panel).getByText("清空学习日志"));
    fireEvent.click(within(panel).getByText("取消"));
    expect(within(panel).getByText("已记录 1 次学习 · 2 次认词")).toBeTruthy();
    fireEvent.click(within(panel).getByText("清空学习日志"));
    fireEvent.click(within(panel).getByText("确认清空"));
    await within(panel).findByText("暂无学习记录");
    expect(localStorage.getItem(MASTERY_STORAGE_KEY)).toBe(snapshot);
    expect(within(panel).getByRole("switch", { name: "自动记录" }).checked).toBe(false);
  });
});
