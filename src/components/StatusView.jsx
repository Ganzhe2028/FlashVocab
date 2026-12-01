export function MasteredView({ onRestore, onQuiz }) {
  return (
    <section className="status-view" aria-labelledby="mastered-title">
      <h1 id="mastered-title">全部掌握了</h1>
      <div className="status-actions">
        <button type="button" className="primary-action" onClick={onRestore}>重新背这些词</button>
        <button type="button" className="secondary-action" onClick={onQuiz}>看释义选词</button>
      </div>
    </section>
  );
}

export function SummaryView({ summary, onContinue, onPrepare, onQuiz }) {
  const masteryNote = summary.mastery?.weak
    ? `还有 ${summary.mastery.weak} 个词不熟。`
    : summary.mastery?.unseen
      ? `还有 ${summary.mastery.unseen} 个词没练。`
      : "都在逐步掌握中。";
  return (
    <section className="status-view" aria-labelledby="summary-title">
      <h1 id="summary-title">这轮背完了</h1>
      <dl className="shortcut-list">
        <div><dt>认词</dt><dd>认识 {summary.study.correct} · 不认识 {summary.study.unknown}</dd></div>
        {summary.spell.total ? <div><dt>拼写</dt><dd>写对 {summary.spell.correct} · 拼错 {summary.spell.unknown}</dd></div> : null}
      </dl>
      {summary.mastery ? (
        <div className="mastery-overview">
          <p>{masteryNote}</p>
          <details>
            <summary>查看明细</summary>
            <p>不熟 {summary.mastery.weak} · 未练 {summary.mastery.unseen} · 渐熟 {summary.mastery.steady} · 已掌握 {summary.mastery.graduated}</p>
          </details>
        </div>
      ) : null}
      <div className="status-actions summary-actions" role="group" aria-label="结算操作">
        <button className="primary-action" type="button" onClick={onContinue}><span>再背一轮</span><kbd>Enter</kbd></button>
        <button className="secondary-action" type="button" onClick={onPrepare}>切换词表</button>
      </div>
      <section className="summary-practice" aria-labelledby="summary-practice-title">
        <h2 id="summary-practice-title">小练习</h2>
        <div className="summary-practice-grid">
          {[["mcq", "看释义选词"], ["scenario", "看情景选词"], ["bank", "填搭配"], ["contrast", "辨析易混词"]].map(([kind, label]) => (
            <button key={kind} className="secondary-action summary-practice-button" type="button" onClick={() => onQuiz(kind)}>{label}</button>
          ))}
        </div>
      </section>
    </section>
  );
}

export function PauseView({ onResume, onStudy }) {
  return (
    <section className="status-view" aria-labelledby="pause-title">
      <h1 id="pause-title">拼写已暂停</h1>
      <div className="status-actions">
        <button className="primary-action" type="button" onClick={onResume}>
          <span>继续拼写</span><kbd>Enter</kbd>
        </button>
        <button className="secondary-action" type="button" onClick={onStudy}>
          <span>回认词</span><kbd>Space</kbd>
        </button>
      </div>
    </section>
  );
}

export function EmptyView({ onManage, onSample }) {
  return (
    <section className="status-view" aria-labelledby="empty-title">
      <h1 id="empty-title">所有词都已移出</h1>
      <div className="status-actions">
        <button type="button" className="secondary-action" onClick={onManage}>管理词表</button>
        <button type="button" className="tertiary-action" onClick={onSample}>试用示例词表</button>
      </div>
    </section>
  );
}
