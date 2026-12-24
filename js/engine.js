/**
 * Chess Review Lab - Local-Only Stockfish 19.0.1 Lite WASM Worker Client
 * Zero external CDNs. 1 persistent worker, Threads=1, Hash=16MB (8MB if deviceMemory<=2).
 * Filters UCI lowerbound/upperbound lines, reads turn color from FEN, uses tab-suspend-aware watchdog.
 */
(function (root) {
  "use strict";

  const ENGINE_SCRIPT = "engine/stockfish-19-lite-single.js";
  const DEFAULT_NAME = "Stockfish 19.0.1 Lite WASM";

  let worker = null;
  let ready = false;
  let initPromise = null;
  let versionName = DEFAULT_NAME;
  let supportedOptions = new Set();
  let currentMultiPv = 1;
  let listeners = new Set();
  let activeTimer = null;
  let activeResolve = null;

  function detectHashMb() {
    try {
      const mem = typeof navigator !== "undefined" ? navigator.deviceMemory : undefined;
      if (Number.isFinite(mem) && mem <= 2) return 8;
    } catch (_) {}
    return 16;
  }

  function clearWatchdog() {
    if (activeTimer) {
      clearInterval(activeTimer);
      activeTimer = null;
    }
  }

  function emitLine(line) {
    for (const fn of Array.from(listeners)) {
      try { fn(line); } catch (_) {}
    }
  }

  function send(cmd) {
    if (worker) {
      worker.postMessage(cmd);
    }
  }

  function waitFor(prefix, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      let done = false;
      const t = setTimeout(() => {
        if (done) return;
        done = true;
        listeners.delete(onLine);
        reject(new Error("Engine timeout waiting for " + prefix));
      }, timeoutMs);
      const onLine = (line) => {
        if (line.startsWith(prefix)) {
          if (done) return;
          done = true;
          clearTimeout(t);
          listeners.delete(onLine);
          resolve(line);
        }
      };
      listeners.add(onLine);
    });
  }

  function terminate() {
    clearWatchdog();
    if (activeResolve) {
      const r = activeResolve;
      activeResolve = null;
      r({ aborted: true, pvs: [], depthReached: 0, partial: true });
    }
    if (worker) {
      try { worker.terminate(); } catch (_) {}
      worker = null;
    }
    ready = false;
    initPromise = null;
    listeners.clear();
  }

  async function init(onStatus) {
    if (ready && worker) return { name: versionName, hashMb: detectHashMb() };
    if (initPromise) return initPromise;

    initPromise = (async () => {
      if (typeof Worker === "undefined") {
        throw new Error("This browser does not support Web Workers required for Stockfish.");
      }
      if (onStatus) onStatus("loading", "Loading local Stockfish 19 Lite...");
      supportedOptions = new Set();
      versionName = DEFAULT_NAME;
      currentMultiPv = 1;

      const w = new Worker(ENGINE_SCRIPT);
      worker = w;

      w.onmessage = (e) => {
        const line = typeof e.data === "string" ? e.data.trim() : "";
        if (!line) return;
        if (line.startsWith("id name ")) {
          versionName = line.slice(8).trim() || DEFAULT_NAME;
        } else if (line.startsWith("option name ")) {
          const m = line.match(/^option name (.+?) type /);
          if (m) supportedOptions.add(m[1].trim().toLowerCase());
        }
        emitLine(line);
      };

      await new Promise((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          terminate();
          reject(new Error("Stockfish 19 Lite startup timed out."));
        }, 15000);
        w.onerror = (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          terminate();
          reject(new Error("Failed to load local engine: " + (err && err.message ? err.message : "worker error")));
        };
        waitFor("uciok", 14000).then(() => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve();
        }).catch((e) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          terminate();
          reject(e);
        });
        send("uci");
      });

      const hashMb = detectHashMb();
      if (supportedOptions.has("threads")) send("setoption name Threads value 1");
      if (supportedOptions.has("hash")) send(`setoption name Hash value ${hashMb}`);
      if (supportedOptions.has("multipv")) send("setoption name MultiPV value 1");
      send("isready");
      await waitFor("readyok", 10000);

      ready = true;
      if (onStatus) onStatus("ready", versionName);
      return { name: versionName, hashMb };
    })();

    try {
      return await initPromise;
    } catch (err) {
      initPromise = null;
      throw err;
    }
  }

  async function newGame() {
    if (!ready || !worker) await init();
    send("ucinewgame");
    send("isready");
    await waitFor("readyok", 10000);
  }

  function parseInfoLine(line, turnColor) {
    if (!line.startsWith("info ")) return null;
    if (!line.includes(" score ") || !line.includes(" pv ")) return null;
    // Ignore temporary bound estimates
    if (line.includes(" lowerbound") || line.includes(" upperbound")) return null;

    const toks = line.split(/\s+/);
    let depth = 0;
    let multipv = 1;
    let cpWhite = null;
    let mateWhite = null;
    let nodes = 0;
    let pv = [];
    const sign = turnColor === "b" ? -1 : 1;

    for (let i = 1; i < toks.length; i++) {
      const t = toks[i];
      if (t === "depth") depth = parseInt(toks[++i], 10) || 0;
      else if (t === "multipv") multipv = parseInt(toks[++i], 10) || 1;
      else if (t === "nodes") nodes = parseInt(toks[++i], 10) || 0;
      else if (t === "score") {
        const type = toks[++i];
        const val = parseInt(toks[++i], 10) || 0;
        if (type === "cp") {
          cpWhite = val * sign;
          mateWhite = null;
        } else if (type === "mate") {
          mateWhite = val * sign;
          cpWhite = null;
        }
      } else if (t === "pv") {
        pv = toks.slice(i + 1);
        break;
      }
    }
    if (!pv.length) return null;
    return {
      multipv,
      depth,
      nodes,
      cpWhite,
      mateWhite,
      firstMoveUci: pv[0],
      pv
    };
  }

  async function runSingleSearch(fen, depth, multipv, safetyMs) {
    if (!ready || !worker) await init();
    const targetMpv = Math.max(1, multipv || 1);
    if (supportedOptions.has("multipv") && currentMultiPv !== targetMpv) {
      send(`setoption name MultiPV value ${targetMpv}`);
      currentMultiPv = targetMpv;
      send("isready");
      await waitFor("readyok", 8000);
    }

    const turnColor = (String(fen).split(" ")[1] === "b") ? "b" : "w";
    const byMpv = new Map();
    let maxDepth = 0;
    let maxNodes = 0;

    return await new Promise((resolve) => {
      let finished = false;
      let stopSent = false;
      const tickMs = 500;
      let activeElapsedMs = 0;
      let lastTickAt = Date.now();

      const cleanup = () => {
        clearWatchdog();
        listeners.delete(onLine);
        if (activeResolve === finish) activeResolve = null;
      };

      const finish = (override) => {
        if (finished) return;
        finished = true;
        cleanup();
        if (override) {
          resolve(override);
          return;
        }
        const pvs = Array.from(byMpv.values()).sort((a, b) => a.multipv - b.multipv);
        resolve({
          aborted: false,
          pvs,
          depthReached: pvs[0] ? pvs[0].depth : maxDepth,
          nodes: maxNodes,
          partial: pvs.length === 0
        });
      };

      const onLine = (line) => {
        if (line.startsWith("bestmove")) {
          finish();
          return;
        }
        const info = parseInfoLine(line, turnColor);
        if (info) {
          if (info.depth > maxDepth) maxDepth = info.depth;
          if (info.nodes > maxNodes) maxNodes = info.nodes;
          const prev = byMpv.get(info.multipv);
          if (!prev || info.depth >= prev.depth) {
            byMpv.set(info.multipv, info);
          }
        }
      };

      activeResolve = finish;
      listeners.add(onLine);

      // Background tab-suspend-aware heartbeat watchdog
      activeTimer = setInterval(() => {
        const now = Date.now();
        const delta = now - lastTickAt;
        lastTickAt = now;
        const hidden = (typeof document !== "undefined" && document.hidden);
        // Pause timer if phone locked / tab suspended (delta > 3 * tickMs)
        if (!hidden && delta <= tickMs * 3) {
          activeElapsedMs += delta;
        }
        if (activeElapsedMs >= safetyMs && !stopSent) {
          stopSent = true;
          send("stop");
          // Secondary fallback if worker fails to emit bestmove after stop
          setTimeout(() => finish(), 1500);
        }
      }, tickMs);

      send(`position fen ${fen}`);
      send(`go depth ${depth}`);
    });
  }

  async function evaluatePosition(fen, opts) {
    const depth = (opts && opts.depth) || 14;
    const multipv = (opts && opts.multipv) || 2;
    const safetyMs = (opts && opts.safetyMs) || 14000;

    let res = await runSingleSearch(fen, depth, multipv, safetyMs);
    if (res.aborted) return res;

    // Never silently record fake 0.00 on an empty timeout: retry once at Depth 8 MultiPV 1
    if (!res.pvs.length) {
      res = await runSingleSearch(fen, 8, 1, 5000);
      if (res.aborted) return res;
      res.partial = true;
    }
    return res;
  }

  async function cancelAndReset() {
    terminate();
    try {
      await init();
    } catch (_) {}
  }

  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", () => {
      terminate();
    });
  }

  const CRLEngine = {
    ENGINE_SCRIPT,
    init,
    newGame,
    evaluatePosition,
    cancelAndReset,
    terminate,
    getVersionName: () => versionName,
    isReady: () => ready,
    getHashMb: detectHashMb
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CRLEngine };
  } else {
    root.CRLEngine = CRLEngine;
  }
})(typeof window !== "undefined" ? window : globalThis);
