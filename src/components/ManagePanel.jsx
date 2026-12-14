import LearningLogControls from "./LearningLogControls.jsx";
import { shortcutFromKey, shortcutLabel } from "../shortcuts.js";
import { useEffect, useRef, useState } from "react";
import InfoTip from "./InfoTip.jsx";

const FOCUSABLE_SELECTOR = [
  "button:not([disabled])",
  "a[href]",
  "input:not([disabled])",
  "textarea:not([disabled])",
  "select:not([disabled])",
  "summary",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

const PANEL_TITLES = {
  deck: "词表",
  settings: "设置",
  help: "操作速查",
};

const SPELLING_OPTIONS = [
  ["off", "只认词"],
  ["mistakes", "认词+拼错词"],
  ["all", "认词+拼全部"],
];

const WAVE_SORT_KEY = "flashvocab-deck-sort-v1";
const WAVE_SORT_OPTIONS = [
  ["newest", "最新导入"],
  ["oldest", "最早导入"],
  ["name", "名称（A–Z、1–9）"],
];
const waveNameCollator = new Intl.Collator("zh-Hans", { numeric: true, sensitivity: "base" });

const readWaveSort = () => {
  try {
    const saved = localStorage.getItem(WAVE_SORT_KEY);
    if (WAVE_SORT_OPTIONS.some(([value]) => value === saved)) return saved;
  } catch { /* Use the default when storage is unavailable. */ }
  return "newest";
};

const sortWaves = (waves, sort) => [...waves].sort((first, second) => {
  if (sort === "name") return waveNameCollator.compare(first.name, second.name);
  if (first.createdAt === null) return second.createdAt === null ? 0 : 1;
  if (second.createdAt === null) return -1;
  return sort === "oldest" ? first.createdAt - second.createdAt : second.createdAt - first.createdAt;
});

export default function ManagePanel({
  open,
  panelRef,
  section,
  sourceDeck,
  removedEntries,
  graduatedCount,
  onRestoreGraduated,
  waves,
  onWaveAction,
  onRenameWave,
  aiControls,
  autoPronounceEnabled,
  spellingMode,
  quickKnownEnabled,
  shortcuts,
  onSetShortcuts,
  themePreference,
  pronunciationSupported,
  message,
  initialConfirmAction,
  onClose,
  onAddDeck,
  onQuiz,
  logControls,
  onExportJson,
  onExportWaveJson,
  onExportMarkdown,
  onSetAutoPronounce,
  onSetSpellingMode,
  onSetQuickKnown,
  onSetThemePreference,
  onRestoreRemoved,
  onReset,
  onSample,
  onConfirmConsumed,
}) {
  const [editingShortcut, setEditingShortcut] = useState(null);
  const [shortcutMessage, setShortcutMessage] = useState("");
  const [confirmAction, setConfirmAction] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [waveSort, setWaveSort] = useState(readWaveSort);
  const [deletingId, setDeletingId] = useState(null);
  const [selectingWaves, setSelectingWaves] = useState(false);
  const [selectedWaveIds, setSelectedWaveIds] = useState(new Set());
  const [confirmingBatchDelete, setConfirmingBatchDelete] = useState(false);
  const deleteTriggerRef = useRef(null);

  useEffect(() => {
    if (!open || section !== "deck") {
      setDeletingId(null);
      setSelectingWaves(false);
      setSelectedWaveIds(new Set());
      setConfirmingBatchDelete(false);
    }
  }, [open, section]);

  useEffect(() => {
    if (open && initialConfirmAction) setConfirmAction(initialConfirmAction);
  }, [initialConfirmAction, open]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return undefined;

    const containFocus = (event) => {
      if (event.key !== "Tab") return;
      const focusable = [...panel.querySelectorAll(FOCUSABLE_SELECTOR)];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    panel.addEventListener("keydown", containFocus);
    return () => panel.removeEventListener("keydown", containFocus);
  }, [open, panelRef, section]);

  if (!open) return null;

  const captureShortcut = (event, action) => {
    if (editingShortcut !== action || event.key === "Tab") return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") { setEditingShortcut(null); setShortcutMessage("已取消修改。"); return; }
    const key = shortcutFromKey(event.key);
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !key) {
      setShortcutMessage("请按单个字符、空格或方向键（左键除外）；按 Esc 取消。"); return;
    }
    if (key === shortcuts[action === "known" ? "unknown" : "known"]) {
      setShortcutMessage("这个按键已被使用，请选择其他按键。"); return;
    }
    onSetShortcuts({ ...shortcuts, [action]: key });
    setEditingShortcut(null);
    setShortcutMessage(`已设置为 ${shortcutLabel(key)}。`);
  };

  const confirm = () => {
    if (confirmAction === "reset") onReset();
    if (confirmAction === "sample") onSample();
    setConfirmAction(null);
    onConfirmConsumed();
  };

  const sortedWaves = sortWaves(waves, waveSort);
  const selectedWaves = sortedWaves.filter(({ id }) => selectedWaveIds.has(id));
  const toggleWaveSelection = (id, checked) => {
    setSelectedWaveIds((previous) => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };
  const toggleSelectionMode = () => {
    setSelectingWaves(!selectingWaves);
    setSelectedWaveIds(new Set());
    setConfirmingBatchDelete(false);
    setDeletingId(null);
    setRenamingId(null);
  };

  const activeWaves = waves.filter((wave) => wave.status === "active");
  const totalActive = activeWaves.reduce((total, wave) => total + wave.count, 0);
  const changeWaveSort = (event) => {
    const sort = event.target.value;
    setWaveSort(sort);
    try {
      localStorage.setItem(WAVE_SORT_KEY, sort);
    } catch { /* Keep the selection for this session. */ }
  };

  const cancelDelete = () => {
    deleteTriggerRef.current?.focus();
    setDeletingId(null);
    setConfirmingBatchDelete(false);
  };
  const cancelDeleteOnEscape = (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    cancelDelete();
  };

  return (
    <div className="panel-layer" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <aside ref={panelRef} className="manage-panel" role="dialog" aria-modal="true" aria-labelledby="manage-title">
        <header className="panel-header">
          <div className="panel-heading-row">
            <h2 id="manage-title">{PANEL_TITLES[section]}</h2>
            <button type="button" className="icon-button close-button" onClick={onClose} aria-label="关闭面板">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
          </div>
        </header>

        {confirmAction ? (
          <section className="confirm-box" aria-labelledby="confirm-title">
            <h3 id="confirm-title">{confirmAction === "reset" ? "重置学习进度？" : "替换为示例词表？"}</h3>
            <p>
              {confirmAction === "reset"
                ? "词表和已移出词保留，学习进度和练习设置将重置；外观不变。学习日志独立保留 90 天。"
                : "当前词表将替换为 24 个示例词，可撤销。学习日志独立保留 90 天。"}
            </p>
            <div className="inline-actions">
              <button type="button" className="danger-action" onClick={confirm}>确认{confirmAction === "reset" ? "重置" : "替换"}</button>
              <button type="button" className="tertiary-action" onClick={() => { setConfirmAction(null); onConfirmConsumed(); }}>取消</button>
            </div>
          </section>
        ) : null}

        {section === "deck" ? (
          <div className="panel-content">
            <section className="panel-section panel-section-first" aria-labelledby="current-deck-title">
              <h3 id="current-deck-title">当前在背</h3>
              <p className="deck-summary">
                {activeWaves.length
                  ? <><strong>{activeWaves.map((wave) => wave.name).join("、")}</strong><span>{totalActive} 词</span></>
                  : <strong>暂无在背词表</strong>}
              </p>
              <button type="button" className="primary-action add-deck-action" onClick={onAddDeck}>
                <span>＋</span> 添加新词表
              </button>
              {message ? <p className="panel-message" role="status">{message}</p> : null}
            </section>

            {waves.length ? (
              <section className="panel-section" aria-labelledby="waves-title">
                <div className="wave-list-heading">
                  <h3 id="waves-title">全部词表</h3>
                  <div className="wave-list-controls">
                    <select className="wave-sort" aria-label="词表排序" value={waveSort} onChange={changeWaveSort}>
                      {WAVE_SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <button type="button" className="text-button" onClick={toggleSelectionMode}>
                      {selectingWaves ? "退出多选" : "多选"}
                    </button>
                  </div>
                </div>
                <ul className="wave-list">
                  {sortedWaves.map((wave, index) => selectingWaves ? (
                    <li key={wave.id} className="wave-choice">
                      <label>
                        <input
                          type="checkbox"
                          checked={selectedWaveIds.has(wave.id)}
                          disabled={confirmingBatchDelete}
                          aria-labelledby={`wave-name-${index}`}
                          aria-describedby={`wave-count-${index}`}
                          onChange={(event) => toggleWaveSelection(wave.id, event.target.checked)}
                        />
                        <strong id={`wave-name-${index}`}>{wave.name}</strong>
                        <span id={`wave-count-${index}`}>{wave.count} 词{wave.status === "active" ? " · 在背" : ""}</span>
                      </label>
                    </li>
                  ) : (
                    <li key={wave.id} className={wave.status === "active" ? "is-active" : ""}>
                      <div className="wave-title-row">
                        {renamingId === wave.id ? (
                          <form
                            className="wave-rename-form"
                            onSubmit={(event) => {
                              event.preventDefault();
                              onRenameWave(wave.id, renameValue);
                              setRenamingId(null);
                            }}
                          >
                            <input
                              autoFocus
                              value={renameValue}
                              aria-label={`改名 ${wave.name}`}
                              onChange={(event) => setRenameValue(event.target.value)}
                              onKeyDown={(event) => { if (event.key === "Escape") setRenamingId(null); }}
                            />
                            <button type="submit" className="text-button">保存</button>
                            <button type="button" className="text-button" onClick={() => setRenamingId(null)}>取消</button>
                          </form>
                        ) : (
                          <>
                            <div className="wave-name-row">
                              <strong>{wave.name}</strong>
                              <button
                                type="button"
                                className="text-button wave-rename-button"
                                onClick={() => { setRenamingId(wave.id); setRenameValue(wave.name); }}
                              >
                                改名
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                      <span>{wave.count} 词</span>
                      <div className="inline-actions">
                        {wave.status === "cold"
                          ? <button type="button" className="text-button" onClick={() => onWaveAction({ type: "SELECT_WAVE", waveId: wave.id })}>背这组</button>
                          : <button type="button" className="text-button" onClick={() => onWaveAction({ type: "COLD_WAVE", waveId: wave.id })}>收起</button>}
                        <button
                          type="button"
                          className="text-button"
                          aria-label={`导出 ${wave.name} JSON`}
                          onClick={() => onExportWaveJson(wave)}
                        >
                          导出 JSON
                        </button>
                        <button
                          type="button"
                          className="text-button wave-delete-button"
                          aria-label={`删除词表 ${wave.name}`}
                          aria-expanded={deletingId === wave.id}
                          onClick={(event) => {
                            event.stopPropagation();
                            if (deletingId === wave.id) cancelDelete();
                            else {
                              deleteTriggerRef.current = event.currentTarget;
                              setDeletingId(wave.id);
                            }
                          }}
                        >
                          删除
                        </button>
                      </div>
                      {deletingId === wave.id ? (
                        <section className="confirm-box wave-delete-confirm" aria-labelledby="wave-delete-title" onKeyDown={cancelDeleteOnEscape}>
                          <h3 id="wave-delete-title">删除「{wave.name}」？</h3>
                          <p>这张词表的单词和学习进度会一并删除，可撤销。学习日志独立保留 90 天。</p>
                          <div className="inline-actions">
                            <button type="button" className="tertiary-action" autoFocus onClick={(event) => { event.stopPropagation(); cancelDelete(); }}>取消</button>
                            <button type="button" className="danger-action" onClick={() => onWaveAction({ type: "DELETE_WAVE", waveId: wave.id })}>确认删除</button>
                          </div>
                        </section>
                      ) : null}
                    </li>
                  ))}
                </ul>
                {selectingWaves ? (
                  <>
                    <p className="wave-selection-count" role="status">已选 {selectedWaves.length} 份词表</p>
                    <div className="inline-actions">
                      <button
                        type="button"
                        className="secondary-action"
                        disabled={!selectedWaves.length || confirmingBatchDelete}
                        onClick={() => onWaveAction({ type: "REVIEW_WAVES", waveIds: selectedWaves.map(({ id }) => id) })}
                      >
                        复习所选
                      </button>
                      <button
                        type="button"
                        className="danger-action"
                        disabled={!selectedWaves.length}
                        aria-expanded={confirmingBatchDelete}
                        onClick={(event) => {
                          if (confirmingBatchDelete) cancelDelete();
                          else {
                            deleteTriggerRef.current = event.currentTarget;
                            setConfirmingBatchDelete(true);
                          }
                        }}
                      >
                        删除所选
                      </button>
                    </div>
                    {confirmingBatchDelete ? (
                      <section className="confirm-box wave-delete-confirm" aria-labelledby="wave-batch-delete-title" onKeyDown={cancelDeleteOnEscape}>
                        <h3 id="wave-batch-delete-title">删除这 {selectedWaves.length} 份词表？</h3>
                        <p>{selectedWaves.map(({ name }) => name).join("、")}</p>
                        <p>这些词表的单词和学习进度会一并删除，可撤销。学习日志独立保留 90 天。</p>
                        <div className="inline-actions">
                          <button type="button" className="tertiary-action" autoFocus onClick={cancelDelete}>取消</button>
                          <button
                            type="button"
                            className="danger-action"
                            disabled={!selectedWaves.length}
                            onClick={() => onWaveAction({ type: "DELETE_WAVES", waveIds: selectedWaves.map(({ id }) => id) })}
                          >
                            确认删除
                          </button>
                        </div>
                      </section>
                    ) : null}
                  </>
                ) : (
                  <button type="button" className="secondary-action" disabled={waves.length < 2} onClick={() => onWaveAction({ type: "REVIVE_ALL_WAVES" })}>全部复习</button>
                )}
              </section>
            ) : null}

            <details className="panel-details">
              <summary>小练习</summary>
              <div className="panel-practice-grid">
                {[["mcq", "看释义选词"], ["scenario", "看情景选词"], ["bank", "填搭配"], ["contrast", "辨析易混词"]].map(([kind, label]) => (
                  <button key={kind} type="button" className="secondary-action" onClick={() => onQuiz(kind)}>{label}</button>
                ))}
              </div>
            </details>

            <details className="panel-details">
              <summary>备份与导出</summary>
              <p>词表共 {sourceDeck.length} 词（{removedEntries.length} 词已移出，导出时不含）</p>
              <div className="button-grid">
                <button type="button" className="tertiary-action" onClick={onExportJson} disabled={!sourceDeck.length}>导出全部 JSON（备份）</button>
                <button type="button" className="tertiary-action" onClick={onExportMarkdown} disabled={!sourceDeck.length}>导出 Markdown（阅读）</button>
              </div>
              <LearningLogControls controls={logControls} />
            </details>

            <details className="panel-details">
              <summary>DeepSeek 自动补全（进阶）</summary>
              <p>Key 仅暂存当前页面，刷新即清空。</p>
              {aiControls}
            </details>

            {removedEntries.length ? (
              <details className="panel-details">
                <summary>已移出 · {removedEntries.length}</summary>
                <ul className="removed-list">
                  {removedEntries.map(({ cardId, term }) => (
                    <li key={cardId}><span>{term}</span><button type="button" className="text-button" onClick={() => onRestoreRemoved(cardId)}>找回</button></li>
                  ))}
                </ul>
              </details>
            ) : null}

            {graduatedCount ? (
              <section className="panel-section" aria-labelledby="graduated-title">
                <h3 id="graduated-title">已掌握 · {graduatedCount}</h3>
                <button type="button" className="secondary-action" onClick={onRestoreGraduated}>重新背这些词</button>
              </section>
            ) : null}

            <details className="panel-details danger-zone">
              <summary>重置与示例</summary>
              <button type="button" className="tertiary-action" onClick={() => setConfirmAction("reset")} disabled={!sourceDeck.length}>重置进度</button>
              <button type="button" className="tertiary-action" onClick={() => setConfirmAction("sample")}>试用 24 个示例词</button>
            </details>
          </div>
        ) : null}

        {section === "settings" ? (
          <div className="panel-content">
            <section className="panel-section panel-section-first" aria-labelledby="practice-settings-title">
              <h3 id="practice-settings-title">背词方式</h3>
              <fieldset className="setting-choice-list">
                <legend className="sr-only">背词方式</legend>
                {SPELLING_OPTIONS.map(([value, title]) => (
                  <label key={value} className={`setting-choice${spellingMode === value ? " is-selected" : ""}`}>
                    <input
                      type="radio"
                      name="spelling-mode"
                      checked={spellingMode === value}
                      onChange={() => onSetSpellingMode(value)}
                    />
                    <span className="setting-choice-mark" aria-hidden="true" />
                    <span>
                      <strong>{title}</strong>
                    </span>
                  </label>
                ))}
              </fieldset>
            </section>

            <section className="panel-section" aria-labelledby="key-settings-title">
              <h3 id="key-settings-title">认词快捷键</h3>
              <p className="setting-note">点击按键后，按下新按键；按 Esc 取消。</p>
              <div className="shortcut-settings">
                {[["known", "认识"], ["unknown", "不认识"]].map(([action, label]) => (
                  <div className="shortcut-setting" key={action}>
                    <span>{label}</span>
                    <button type="button" className="shortcut-key" aria-label={`设置${label}快捷键`} aria-pressed={editingShortcut === action}
                      onClick={(event) => { event.currentTarget.focus(); setEditingShortcut(action); setShortcutMessage("请按下新按键。"); }}
                      onKeyDown={(event) => captureShortcut(event, action)}
                      onBlur={() => {
                        if (editingShortcut !== action) return;
                        setEditingShortcut(null);
                        setShortcutMessage("");
                      }}>
                      {editingShortcut === action ? "按下新按键…" : shortcutLabel(shortcuts[action])}
                    </button>
                  </div>
                ))}
              </div>
              <p className="shortcut-message" role="status">{shortcutMessage}</p>
              <button type="button" className="text-button" onClick={() => { onSetShortcuts(null); setEditingShortcut(null); setShortcutMessage("已恢复默认快捷键。"); }}>恢复默认</button>
            </section>

            <section className="panel-section" aria-labelledby="voice-settings-title">
              <h3 id="voice-settings-title">发音</h3>
              <label className="switch-row">
                <span>
                  <strong>自动朗读</strong>
                  {pronunciationSupported ? null : <small>当前浏览器不支持朗读。</small>}
                </span>
                <input
                  className="switch-input"
                  type="checkbox"
                  role="switch"
                  checked={autoPronounceEnabled}
                  disabled={!pronunciationSupported}
                  onChange={(event) => onSetAutoPronounce(event.target.checked)}
                />
              </label>
            </section>

            <section className="panel-section" aria-labelledby="theme-settings-title">
              <h3 id="theme-settings-title">外观</h3>
              <div className="theme-options" role="group" aria-label="外观">
                {[
                  ["system", "跟随系统"],
                  ["light", "浅色"],
                  ["dark", "深色"],
                ].map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="theme-preference"
                      value={value}
                      checked={themePreference === value}
                      onChange={(event) => onSetThemePreference(event.target.value)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </section>

            <details className="panel-details advanced-settings">
              <summary>进阶</summary>
              <div className="switch-row quick-known-setting">
                <span className="switch-copy">
                  <label htmlFor="quick-known-toggle"><strong>认识直接下一词</strong></label>
                  <InfoTip label="认识直接下一词说明">选认识或按 {shortcutLabel(shortcuts.known)} 后直接下一词，不展开答案。</InfoTip>
                </span>
                <input
                  id="quick-known-toggle"
                  className="switch-input"
                  type="checkbox"
                  role="switch"
                  checked={quickKnownEnabled}
                  onChange={(event) => onSetQuickKnown(event.target.checked)}
                />
              </div>
            </details>
          </div>
        ) : null}

        {section === "help" ? (
          <div className="panel-content">
            <section className="panel-section panel-section-first" aria-labelledby="help-import-title">
              <h3 id="help-import-title">导入</h3>
              <p>导入支持 `.json` 文件或粘贴 AI 回复。Word、Excel、PDF 等词表可在「用 AI 整理词表」中复制提示词，发给 AI 整理后粘贴回来。</p>
              <p>如果格式未识别，页面会标出问题位置，点「复制给 AI 重改」即可让 AI 修正。</p>
            </section>

            <section className="panel-section" aria-labelledby="shortcuts-title">
              <h3 id="shortcuts-title">快捷键</h3>
              <dl className="shortcut-list">
                <div><dt>认词</dt><dd>{shortcutLabel(shortcuts.known)} 认识 · {shortcutLabel(shortcuts.unknown)} 不认识 · ← 回看 · Delete / Backspace 移出</dd></div>
                <div><dt>答案页</dt><dd>{quickKnownEnabled ? `已开启「认识直接下一词」，按 ${shortcutLabel(shortcuts.known)} 直接下一词；不认识答案页按 ${shortcutLabel(shortcuts.unknown)} 继续` : `${shortcutLabel(shortcuts.known)} / ${shortcutLabel(shortcuts.unknown)} 沿用本次判断到下一词 · 原选认识时 ${shortcutLabel(shortcuts.unknown)} 改判`}</dd></div>
                <div><dt>拼写</dt><dd>Enter 提交（空输入看答案）· Esc 暂停</dd></div>
                <div><dt>释义 / 情景</dt><dd>1–4 选词 · 5 不知道 · N 下一题</dd></div>
                <div><dt>其他小练习</dt><dd>1–9 选择 · N 下一题</dd></div>
              </dl>
            </section>

            <section className="panel-section" aria-labelledby="help-ai-title">
              <h3 id="help-ai-title">AI 补全</h3>
              <p>核对页若缺资料，点「用 AI 补全」复制提示词给任意 AI，可一次补全释义、例句、词源与易混词，补完就能做小练习。回复整段粘贴回来即可，有格式问题会标出位置。</p>
            </section>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
