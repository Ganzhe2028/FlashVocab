export const DAY = 86400000;
export const LOG_PREF = "flashvocab-log-enabled-v1";
const EXIT_KEY = "flashvocab-log-exit-v1";
const names = ["sessions", "exposures", "events"];
const keys = { sessions: "sessionId", exposures: "exposureId", events: "eventId" };

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("flashvocab-learning-log", 1);
    request.onupgradeneeded = () => {
      for (const name of names) {
        const store = request.result.createObjectStore(name, { keyPath: keys[name] });
        store.createIndex("at", "at");
        if (name !== "sessions") store.createIndex("sessionId", "sessionId");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Log storage blocked"));
  });
}

function transaction(db, mode, run) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(names, mode);
    tx.onabort = () => reject(tx.error);
    const result = run(name => tx.objectStore(name));
    tx.oncomplete = () => resolve(result?.());
  });
}

export function createLogStorage(onFallback = () => {}) {
  let connection, opening, failed = false, pending = Promise.resolve();
  const memory = Object.fromEntries(names.map(name => [name, new Map()]));
  const database = () => opening ??= openDatabase().then(db => {
    connection = db;
    db.onversionchange = () => db.close();
    return db;
  }).catch(() => { fallback(); return null; });
  function fallback() {
    if (!failed) onFallback();
    failed = true;
  }

  // Queue writes, reads and destructive operations in the order the user requested them.
  function schedule(task) {
    const result = pending.then(async () => task(await database()));
    pending = result.catch(fallback);
    return result;
  }

  const unsaved = new Set();
  function put(store, batch) {
    for (const [name, rows] of Object.entries(batch)) {
      for (const record of rows) store(name).put(record);
    }
  }

  function write(batch) {
    unsaved.add(batch);
    return schedule(async db => {
      if (db && !failed) {
        try {
          await transaction(db, "readwrite", store => put(store, batch));
          return;
        } catch { fallback(); }
      }
      for (const [name, rows] of Object.entries(batch)) {
        for (const record of rows) memory[name].set(record[keys[name]], record);
      }
    }).finally(() => unsaved.delete(batch));
  }

  // A page can be discarded before the promise queue gets another turn.
  // Re-submit only outstanding upserts, with their original primary keys.
  function flushOnExit() {
    if (!unsaved.size || failed) return;
    // Navigation can abort even an explicitly committed transaction. Keep a
    // one-shot, tab-local retry for reload, never a copy of the full history.
    try { sessionStorage.setItem(EXIT_KEY, JSON.stringify([...unsaved])); } catch { /* best effort */ }
    if (!connection) return;
    try {
      const tx = connection.transaction(names, "readwrite");
      for (const batch of unsaved) put(name => tx.objectStore(name), batch);
      tx.commit?.();
    } catch { fallback(); }
  }

  function recover() {
    try {
      const raw = sessionStorage.getItem(EXIT_KEY);
      if (!raw) return;
      sessionStorage.removeItem(EXIT_KEY);
      for (const batch of JSON.parse(raw)) write(batch);
    } catch { /* Storage disabled or unavailable. */ }
  }

  function prune(now = Date.now()) {
    const cutoff = now - DAY * 90;
    return schedule(async db => {
      for (const collection of Object.values(memory)) {
        for (const [key, value] of collection) if (value.at < cutoff) collection.delete(key);
      }
      if (db) await transaction(db, "readwrite", store => {
        for (const name of names) {
          const request = store(name).index("at").openKeyCursor(IDBKeyRange.upperBound(cutoff, true));
          request.onsuccess = () => {
            const cursor = request.result;
            if (cursor) {
              store(name).delete(cursor.primaryKey);
              cursor.continue();
            }
          };
        }
      });
    });
  }

  async function read(db, name, cutoff, sessionId) {
    let rows = [];
    if (db) {
      try {
        rows = await transaction(db, "readonly", store => {
          const request = sessionId ? store(name).index("sessionId").getAll(sessionId)
            : store(name).index("at").getAll(IDBKeyRange.lowerBound(cutoff));
          return () => request.result;
        });
      } catch { fallback(); }
    }
    if (memory[name].size) {
      const combined = new Map(rows.map(row => [row[keys[name]], row]));
      for (const [key, row] of memory[name]) if (!sessionId || row.sessionId === sessionId) combined.set(key, row);
      rows = [...combined.values()];
    }
    return rows.filter(row => row.at >= cutoff);
  }

  function stats(now = Date.now()) {
    const cutoff = now - DAY * 90;
    return schedule(async db => {
      const sessions = await read(db, "sessions", cutoff);
      const exposures = db && !failed ? await transaction(db, "readonly", store => {
        const request = store("exposures").index("at").count(IDBKeyRange.lowerBound(cutoff));
        return () => request.result;
      }) : (await read(db, "exposures", cutoff)).length;
      return { sessions: sessions.filter(s => s.activityAt != null).length, exposures, hasData: !!sessions.length };
    });
  }

  function query(range, now = Date.now()) {
    const cutoff = now - DAY * (range === "week" ? 7 : 90);
    prune(now);
    return schedule(async db => {
      let sessions = await read(db, "sessions", cutoff);
      let sessionId;
      if (range === "latest") {
        const latest = sessions.filter(s => s.activityAt != null).sort((a, b) => b.activityAt - a.activityAt)[0];
        if (!latest) return { sessions: [], exposures: [], events: [], failed };
        sessions = [latest];
        sessionId = latest.sessionId;
      }
      const exposures = await read(db, "exposures", cutoff, sessionId);
      const events = await read(db, "events", cutoff, sessionId);
      return { sessions, exposures, events, failed };
    });
  }

  function clear() {
    try { sessionStorage.removeItem(EXIT_KEY); } catch { /* May be disabled. */ }
    unsaved.clear();
    return schedule(async db => {
      if (db) await transaction(db, "readwrite", store => {
        for (const name of names) store(name).clear();
      });
      for (const collection of Object.values(memory)) collection.clear();
    });
  }

  return { write, prune, stats, query, clear, flushOnExit, recover };
}
