/**
 * Chess Review Lab - IndexedDB Report Storage + Tiny localStorage Settings
 * Keeps full 67-move reports out of localStorage so the 5 MB browser limit is never hit.
 * Namespace prefix: crl_v1_
 */
(function (root) {
  "use strict";

  const DB_NAME = "chess_review_lab_db";
  const DB_VERSION = 1;
  const STORE_NAME = "reports";
  const KEY_PREFIX = "crl_v1_";
  const SETTINGS_KEY = "crl_v1_settings";
  const TG_PENDING_KEY = "tg_pending_review_pgn";

  const memoryCache = new Map();
  let dbPromise = null;
  let idbAvailable = null;

  function makeReportKey(hash, mode) {
    return `${KEY_PREFIX}${hash}_${mode}`;
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    if (typeof indexedDB === "undefined") {
      idbAvailable = false;
      dbPromise = Promise.resolve(null);
      return dbPromise;
    }
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (ev) => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "key" });
          }
        };
        req.onsuccess = (ev) => {
          idbAvailable = true;
          resolve(ev.target.result);
        };
        req.onerror = () => {
          idbAvailable = false;
          resolve(null);
        };
        req.onblocked = () => {
          idbAvailable = false;
          resolve(null);
        };
      } catch (_) {
        idbAvailable = false;
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function getReport(key) {
    if (memoryCache.has(key)) return memoryCache.get(key);
    const db = await openDb();
    if (!db) return null;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => {
          const row = req.result;
          if (row && row.report) {
            memoryCache.set(key, row.report);
            resolve(row.report);
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function saveReport(key, report) {
    memoryCache.set(key, report);
    const db = await openDb();
    if (!db) return { stored: false, backend: "memory" };
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put({
          key,
          savedAt: Date.now(),
          report
        });
        tx.oncomplete = () => resolve({ stored: true, backend: "indexeddb" });
        tx.onerror = () => resolve({ stored: false, backend: "memory" });
      } catch (_) {
        resolve({ stored: false, backend: "memory" });
      }
    });
  }

  async function hasReport(key) {
    if (memoryCache.has(key)) return true;
    const db = await openDb();
    if (!db) return false;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getKey(key);
        req.onsuccess = () => resolve(req.result !== undefined && req.result !== null);
        req.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function listSavedModesForHash(hash) {
    const out = {};
    for (const mode of ["fast", "balanced", "deep"]) {
      out[mode] = await hasReport(makeReportKey(hash, mode));
    }
    return out;
  }

  async function clearAllReports() {
    memoryCache.clear();
    let clearedIdb = false;
    const db = await openDb();
    if (db) {
      clearedIdb = await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).clear();
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (_) {
          resolve(false);
        }
      });
    }
    try {
      if (root.localStorage) {
        const toRemove = [];
        for (let i = 0; i < root.localStorage.length; i++) {
          const k = root.localStorage.key(i);
          if (k && k.startsWith(KEY_PREFIX) && k !== SETTINGS_KEY) {
            toRemove.push(k);
          }
        }
        toRemove.forEach((k) => root.localStorage.removeItem(k));
      }
    } catch (_) {}
    return { clearedIdb };
  }

  function getSettings() {
    const defaults = { evalBarOn: true, showArrows: true, defaultMode: "balanced" };
    try {
      if (!root.localStorage) return defaults;
      const raw = root.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return { ...defaults, ...(parsed || {}) };
    } catch (_) {
      return defaults;
    }
  }

  function saveSettings(partial) {
    const next = { ...getSettings(), ...(partial || {}) };
    try {
      if (root.localStorage) {
        root.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      }
    } catch (_) {}
    return next;
  }

  function consumePendingTrainAndGrowPgn() {
    try {
      if (!root.localStorage) return "";
      const pgn = root.localStorage.getItem(TG_PENDING_KEY) || "";
      if (pgn) root.localStorage.removeItem(TG_PENDING_KEY);
      return pgn.trim();
    } catch (_) {
      return "";
    }
  }

  function isIndexedDbReady() {
    return idbAvailable === true;
  }

  const CRLStorage = {
    DB_NAME,
    STORE_NAME,
    KEY_PREFIX,
    SETTINGS_KEY,
    TG_PENDING_KEY,
    makeReportKey,
    openDb,
    getReport,
    saveReport,
    hasReport,
    listSavedModesForHash,
    clearAllReports,
    getSettings,
    saveSettings,
    consumePendingTrainAndGrowPgn,
    isIndexedDbReady
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CRLStorage };
  } else {
    root.CRLStorage = CRLStorage;
  }
})(typeof window !== "undefined" ? window : globalThis);
