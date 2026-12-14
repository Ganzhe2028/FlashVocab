import { useRef, useState } from "react";
import InfoTip from "./InfoTip.jsx";

export default function LearningLogControls({ controls }) {
  const { stats, enabled, toggle, clear, exportLog, degraded, message } = controls;
  const [range, setRange] = useState("latest");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const trigger = useRef(null);
  const toggleRef = useRef(null);
  const hasData = stats?.hasData;
  const managementOnly = hasData && !stats.sessions;
  const selected = managementOnly && range === "latest" ? "all" : range;
  const cancel = () => {
    setConfirming(false);
    trigger.current?.focus();
  };
  const run = async (clearing) => {
    setError("");
    setBusy(true);
    try {
      if (clearing) {
        await clear();
        setConfirming(false);
        toggleRef.current?.focus();
      } else await exportLog(selected);
    } catch {
      setError(clearing ? "未能清空日志，请重试。" : "导出失败，请重试。");
    } finally { setBusy(false); }
  };
  return (
    <section className="learning-log" aria-labelledby="learning-log-title">
      <div className="log-heading">
        <h3 id="learning-log-title">学习日志</h3>
        <InfoTip label="学习日志说明">记录认词判断、答题用时、重复练习和复制操作等，方便分析学习过程。仅保存在当前浏览器，保留最近 90 天。</InfoTip>
      </div>
      <label className="switch-row">
        自动记录
        <input ref={toggleRef} className="switch-input" type="checkbox" role="switch" checked={enabled}
          onChange={e => toggle(e.target.checked)} />
      </label>
      <p>{!stats ? "正在读取…" : managementOnly ? "仅有词表操作记录" : hasData
        ? `已记录 ${stats.sessions} 次学习 · ${stats.exposures.toLocaleString("zh-CN")} 次认词`
        : "暂无学习记录"}</p>
      {degraded && <p role="status">日志存储不可用，新记录仅在当前页面保留，请在关闭前导出。</p>}
      <label className="log-range">
        导出范围
        <select className="wave-sort" value={selected} disabled={!hasData || busy} onChange={e => setRange(e.target.value)}>
          <option value="latest" disabled={managementOnly}>最近一次学习</option>
          <option value="week">最近 7 天</option>
          <option value="all">全部记录（最近 90 天）</option>
        </select>
      </label>
      <button type="button" className="secondary-action" disabled={!hasData || busy}
        onClick={() => run(false)}>导出学习日志 JSON</button>
      <button type="button" className="text-button coral" ref={trigger} disabled={!hasData || busy}
        aria-expanded={confirming} onClick={() => setConfirming(!confirming)}>清空学习日志</button>
      {confirming && (
        <div className="confirm-box" onKeyDown={e => {
          if (e.key === "Escape") { e.stopPropagation(); cancel(); }
        }}>
          <h3>清空学习日志？</h3>
          <p>所有学习日志将永久删除，词表和学习进度不受影响。</p>
          <div className="inline-actions">
            <button type="button" className="danger-action" disabled={busy} onClick={() => run(true)}>确认清空</button>
            <button type="button" className="tertiary-action" autoFocus disabled={busy} onClick={cancel}>取消</button>
          </div>
        </div>
      )}
      {(error || message) && <p role="status">{error || message}</p>}
    </section>
  );
}
