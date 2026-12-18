const compositionInput = (event) =>
  event.isComposing || /composition/i.test(event.inputType ?? "");

export default function SpellView({
  item,
  value,
  result,
  inputRef,
  onChange,
  onSubmit,
  onAdvance,
  onPause,
}) {
  const finished = result === "correct" || result === "corrected";
  const syllables = item?.syllables?.replace(/-/g, "·") || item?.term;
  const hasError = result === "wrong" || result === "retrying";
  const canSubmit = finished || Boolean(value.trim()) || result === null;
  const submitLabel = result === null && !value.trim()
    ? "看答案"
    : result === "wrong"
      ? "再提交"
      : "提交";

  const handleKeyDown = (event) => {
    const key = event.key;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (key === "Escape" || event.code === "Escape") {
      event.preventDefault();
      onPause();
      return;
    }
    if (key === "Enter" || event.code === "Enter" || event.code === "NumpadEnter") {
      event.preventDefault();
      if (event.repeat) return;
      if (finished) onAdvance();
      else onSubmit();
      return;
    }
    if (finished || !(event.nativeEvent.isComposing || key === "Process" || event.keyCode === 229)) return;

    event.preventDefault();
    const letterKey = /^Key([A-Z])$/.exec(event.code);
    if (!letterKey) return;
    const input = event.currentTarget;
    const letter = event.shiftKey !== event.getModifierState("CapsLock")
      ? letterKey[1]
      : letterKey[1].toLowerCase();
    input.setRangeText(letter, input.selectionStart, input.selectionEnd, "end");
    onChange(input.value);
  };

  const cancelComposition = (event) => {
    const input = event.currentTarget;
    event.preventDefault();
    // Dropping focus also cancels marked text in browsers that ignore preventDefault.
    if (input !== document.activeElement) return;
    const { selectionStart, selectionEnd } = input;
    input.blur();
    input.focus({ preventScroll: true });
    input.setSelectionRange(selectionStart, selectionEnd);
  };

  const handleChange = (event) => {
    const next = event.target.value.replace(/\p{Zs}/gu, " ");
    if (!compositionInput(event.nativeEvent) && /^[\x20-\x7e\p{Script=Latin}\p{Mark}‘’–—]*$/u.test(next)) {
      onChange(next);
    }
  };

  return (
    <section className="spell-view" aria-labelledby="spell-heading">
      <h1 id="spell-heading" className="spell-heading">
        {item?.meaningZh || "缺中文释义"}
      </h1>
      <p className="meaning-en spell-en">{item?.meaning || "缺英文释义"}</p>
      {item?.pos ? <p className="word-meta">{item.pos}</p> : null}

      <label className={`spell-field${hasError ? " has-error" : ""}${finished ? " is-correct" : ""}`}>
        <span className="sr-only">输入英文拼写</span>
        <input
          ref={inputRef}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onCompositionStart={cancelComposition}
          inputMode="email"
          lang="en"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck="false"
          readOnly={finished}
          aria-describedby="spell-feedback"
          autoFocus
        />
      </label>

      <div id="spell-feedback" className="spell-feedback" aria-live="polite">
        {result === "wrong" ? (
          <p className="feedback-error">正确答案：<strong>{item?.term}</strong>，再拼一次。</p>
        ) : null}
        {result === "retrying" ? (
          <p className="feedback-error">再拼一次。</p>
        ) : null}
        {result === "correct" ? (
          <p className="feedback-success">拼对了：<strong>{syllables}</strong></p>
        ) : null}
        {result === "corrected" ? (
          <p className="feedback-success">已拼对：<strong>{syllables}</strong></p>
        ) : null}
      </div>

      <div className="spell-actions">
        <button
          type="button"
          className="primary-action"
          onClick={finished ? onAdvance : onSubmit}
          disabled={!canSubmit}
        >
          <span>{finished ? "下一题" : submitLabel}</span><kbd>Enter</kbd>
        </button>
        <button type="button" className="tertiary-action" onClick={onPause}>
          暂停 <kbd>Esc</kbd>
        </button>
      </div>
    </section>
  );
}
