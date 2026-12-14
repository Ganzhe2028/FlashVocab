import { useEffect, useState } from "react";
import { createLearningLog } from "../learningLog.js";
import { buildLogExport, logFilename } from "../learningLogExport.js";
import { createLogStorage, DAY, LOG_PREF } from "../storage/learningLogStorage.js";

function readEnabled() {
  try { return localStorage.getItem(LOG_PREF) !== "off"; } catch { return true; }
}

export function useLearningLog(stateRef, panelOpen, noDecks, download) {
  const [enabled, setEnabled] = useState(readEnabled);
  const [degraded, setDegraded] = useState(false);
  const [message, setMessage] = useState("");
  const [stats, setStats] = useState(null);
  const [store] = useState(() => createLogStorage(() => setDegraded(true)));
  const [log] = useState(() => createLearningLog({ write: store.write, enabled }));

  useEffect(() => {
    log.mount(stateRef.current);
    store.recover();
    store.prune();
    const daily = setInterval(() => store.prune(), DAY);
    const idle = setInterval(() => log.expire(), 60000);
    const leave = () => {
      log.end("pagehide");
      store.flushOnExit();
    };
    const enter = event => {
      if (event.persisted) store.recover();
      log.mount(stateRef.current);
    };
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", enter);
    return () => {
      clearInterval(daily);
      clearInterval(idle);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", enter);
    };
  }, [log, stateRef, store]);

  useEffect(() => {
    const sync = () => {
      const reason = panelOpen ? "panel" : document.hidden ? "hidden" : !document.hasFocus() ? "blur" : null;
      log.suspend(Boolean(reason), reason);
      if (!reason) log.mount(stateRef.current);
    };
    sync();
    window.addEventListener("focus", sync);
    window.addEventListener("blur", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [log, stateRef, panelOpen]);

  useEffect(() => {
    if (!panelOpen) setMessage("");
    if (!panelOpen && !noDecks) return undefined;
    let active = true;
    store.stats().then(value => { if (active) setStats(value); }).catch(() => {
      if (active) setMessage("暂时无法读取日志。");
    });
    return () => { active = false; };
  }, [panelOpen, noDecks, store]);

  function toggle(value) {
    log.setEnabled(value, stateRef.current);
    setEnabled(value);
    setMessage("");
    try { localStorage.setItem(LOG_PREF, value ? "on" : "off"); }
    catch { setMessage("记录开关仅在当前页面生效。"); }
  }

  async function clear() {
    log.clear(stateRef.current);
    await store.clear();
    setStats(await store.stats());
    setMessage("已清空学习日志。");
  }

  async function exportLog(range) {
    const now = Date.now();
    const data = await store.query(range, now);
    if (!data.sessions.length) {
      setMessage("这个范围内暂无学习记录。");
      return;
    }
    download(JSON.stringify(buildLogExport(data, range, now)), "application/json", logFilename(now));
    setMessage("");
  }

  return { log, stats, enabled, toggle, exportLog, clear, degraded, message };
}
