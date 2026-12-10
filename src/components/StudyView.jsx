import { shortcutLabel } from "../shortcuts.js";
import { getHighlightedSentence } from "./highlightSentence.js";
import { selectExamples } from "../learningAlgorithm.js";

const Meaning = ({ item }) => (
  <div className="meaning-block">
    <p className="meaning-zh">{item?.meaningZh || "缺中文释义"}</p>
    <p className="meaning-en">{item?.meaning || "缺英文释义"}</p>
  </div>
);

const formatStudyHeading = (word) => {
  if (!word || word === word.toLocaleUpperCase()) return word;
  return word.replace(/^([A-Z])/, (initial) => initial.toLocaleLowerCase());
};

export default function StudyView({
  item,
  revealed,
  insightsExpanded,
  pronunciationSupported,
  pronunciationSpeaking,
  pronunciationMessage,
  copyFeedback,
  showIntro,
  isPractice,
  onCopy,
  onPronounce,
  onToggleInsights,
}) {
  const examples = selectExamples(item?.examples);
  const hasInsights = Boolean(item?.wordOrigin || item?.relatedWord);

  return (
    <section className="study-view" aria-labelledby="study-term">
      <div className="word-heading-row">
        <h1 id="study-term" className="word-heading">
          <button
            type="button"
            className="word-copy"
            onClick={onCopy}
            aria-describedby="copy-tip"
          >
            {formatStudyHeading(revealed ? (item?.syllables?.replace(/-/g, "·") || item?.term) : item?.term)}
          </button>
        </h1>
        <button
          type="button"
          className={`icon-button speak-button${pronunciationSpeaking ? " is-speaking" : ""}`}
          onClick={onPronounce}
          disabled={!pronunciationSupported}
          aria-label={item?.term ? `播放 ${item.term} 美式发音` : "播放当前单词美式发音"}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 5 6 9H3v6h3l5 4V5Z" />
            <path className="speak-wave speak-wave-1" d="M15 8a6 6 0 0 1 0 8" />
            <path className="speak-wave speak-wave-2" d="M18 5a10 10 0 0 1 0 14" />
          </svg>
        </button>
        <span className="sr-only" aria-live="polite">
          {pronunciationSpeaking ? "正在播放美式发音" : ""}
        </span>
      </div>
      <div id="copy-tip" className="copy-tip" role="tooltip">
        单击复制单词 · Shift＋单击复制深度讲解提示词
      </div>
      {item?.pos || item?.respell ? <p className="word-meta">
        {item?.pos}
        {item?.respell ? <span>{item.respell}</span> : null}
      </p> : null}
      {pronunciationMessage ? <p className="pronunciation-notice" role="status">{pronunciationMessage}</p> : null}
      {copyFeedback ? <p className="copy-feedback" role="status">{copyFeedback}</p> : null}

      {revealed ? (
        <div className="answer" data-testid="study-answer">
          <Meaning item={item} />
          {examples.length ? (
            <ul className="examples" aria-label="例句">
              {examples.map((example, index) => {
                const parts = getHighlightedSentence(
                  example?.sentence,
                  example?.focus,
                  item?.term,
                );
                return (
                  <li key={`${example?.sentence}-${index}`}>
                    {example?.usage ? <span className="usage-tag">{example.usage}</span> : null}
                    {parts ? (
                      <span>{parts.before}<strong>{parts.highlight}</strong>{parts.after}</span>
                    ) : (
                      <span>{example?.sentence}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}

          {hasInsights ? (
            <div className="insights">
              <button
                type="button"
                className="text-button"
                aria-expanded={insightsExpanded}
                onClick={onToggleInsights}
              >
                {insightsExpanded ? "收起" : "词源与易混词"}
              </button>
              {insightsExpanded ? (
                <div className="insight-content">
                  {item.wordOrigin ? <p><strong>词源</strong>{item.wordOrigin}</p> : null}
                  {item.relatedWord ? <p><strong>易混词</strong>{item.relatedWord}</p> : null}
                </div>
              ) : null}
            </div>
          ) : null}

        </div>
      ) : !isPractice && showIntro ? (
        <p className="study-guide">先想意思，再选认识或不认识。</p>
      ) : null}
    </section>
  );
}

export function StudyActions({ shortcuts, revealed, studyResult, onChoose, onAdvance }) {
  const advanceShortcut = studyResult === false ? shortcuts.unknown : shortcuts.known;
  return revealed ? (
    <div className="study-actions" aria-label="答案页操作">
      <button type="button" className="primary-action" onClick={() => onAdvance()}>
        <span>下一个</span><kbd>{shortcutLabel(advanceShortcut)}</kbd>
      </button>
      {studyResult === true ? (
        <button type="button" className="secondary-action coral" onClick={() => onAdvance(false)}>
          <span>记错了</span><kbd>{shortcutLabel(shortcuts.unknown)}</kbd>
        </button>
      ) : null}
    </div>
  ) : (
    <div className="study-actions" aria-label="认词选择">
      <button type="button" className="choice-action" onClick={() => onChoose(true)}>
        <span>认识</span><kbd>{shortcutLabel(shortcuts.known)}</kbd>
      </button>
      <button type="button" className="choice-action" onClick={() => onChoose(false)}>
        <span>不认识</span><kbd>{shortcutLabel(shortcuts.unknown)}</kbd>
      </button>
    </div>
  );
}
