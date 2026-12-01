export default function AIPreparationControls({ settings, onChange, busy, progress, onCancel, idPrefix, onPrepareExisting, hasWords }) {
  return (
    <section className="ai-preparation" aria-label="DeepSeek 自动补全设置">
      <label className="field-label" htmlFor={`${idPrefix}-key`}>DeepSeek API key</label>
      <input className="wave-name" id={`${idPrefix}-key`} type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} value={settings.apiKey} disabled={busy} onChange={(event) => onChange({ ...settings, apiKey: event.target.value })} />
      <label className="field-label" htmlFor={`${idPrefix}-model`}>模型 ID</label>
      <input className="wave-name" id={`${idPrefix}-model`} value={settings.model} disabled={busy} onChange={(event) => onChange({ ...settings, model: event.target.value })} />
      <a className="text-button" href="https://api-docs.deepseek.com/" target="_blank" rel="noreferrer">DeepSeek 接口文档</a>
      {onPrepareExisting ? <button type="button" className="secondary-action" disabled={busy || !hasWords} onClick={onPrepareExisting}>开始补全</button> : null}
      {busy ? <div role="status"><p>正在补全 {progress.current} / {progress.total}</p><button type="button" className="text-button" onClick={onCancel}>取消</button></div> : null}
    </section>
  );
}
