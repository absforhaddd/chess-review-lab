/**
 * Chess Review Lab - Single-Pass Deterministic Game Analyzer
 * Presets: Fast (D12 / MultiPV 2), Balanced (D14 / MultiPV 2 - Default), Deep (D16 / MultiPV 3).
 * Uses Screen Wake Lock (safe try/catch) and smart conditional MultiPV shortcuts.
 */
(function (root) {
  "use strict";

  const PRESETS = {
    fast:     { id: "fast",     label: "Fast",     depth: 12, multipv: 2, safetyMs: 12000, secPerPly: 0.25 },
    balanced: { id: "balanced", label: "Balanced", depth: 14, multipv: 2, safetyMs: 14000, secPerPly: 0.45 },
    deep:     { id: "deep",     label: "Deep",     depth: 16, multipv: 3, safetyMs: 18000, secPerPly: 1.05 }
  };

  let wakeLock = null;
  let activeWakeLockNeeded = false;

  async function requestWakeLock() {
    activeWakeLockNeeded = true;
    try {
      if (typeof navigator !== "undefined" && navigator.wakeLock && typeof navigator.wakeLock.request === "function") {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", () => { wakeLock = null; });
      }
    } catch (_) {
      wakeLock = null;
    }
  }

  async function releaseWakeLock() {
    activeWakeLockNeeded = false;
    try {
      if (wakeLock) {
        await wakeLock.release();
      }
    } catch (_) {}
    wakeLock = null;
  }

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && activeWakeLockNeeded && !wakeLock) {
        requestWakeLock();
      }
    });
  }

  function findLastBookCandidateIndex(parsedGame, openingsMap) {
    if (!parsedGame.isStandardStart || !openingsMap) return -1;
    let last = -1;
    for (let i = 0; i < parsedGame.moves.length; i++) {
      const mv = parsedGame.moves[i];
      if (mv.moveNumber > 12) break;
      if (openingsMap[mv.epdAfter]) {
        last = i;
      } else {
        break;
      }
    }
    return last;
  }

  async function analyzeGame(opts) {
    const {
      parsedGame,
      mode = "balanced",
      openingsMap,
      engine,
      classifier,
      ChessCtor,
      ratingModule,
      isCancelled,
      onProgress
    } = opts;

    const preset = PRESETS[mode] || PRESETS.balanced;
    const moves = parsedGame.moves;
    const totalPositions = moves.length + 1;
    const lastBookIdx = findLastBookCandidateIndex(parsedGame, openingsMap);
    const posEvals = new Array(totalPositions);

    await requestWakeLock();
    try {
      if (engine.newGame) await engine.newGame();

      for (let k = 0; k < totalPositions; k++) {
        if (isCancelled && isCancelled()) {
          return { cancelled: true };
        }

        const fen = k === 0 ? parsedGame.startFen : moves[k - 1].fenAfter;
        const prevMove = k > 0 ? moves[k - 1] : null;
        const nextMove = k < moves.length ? moves[k] : null;

        // 1. Instant terminal position handling (0 engine work)
        if (prevMove && prevMove.isCheckmateAfter) {
          posEvals[k] = {
            isMateOnBoard: true,
            winnerColor: prevMove.color,
            isDrawOnBoard: false,
            pvs: [],
            depthReached: 0
          };
        } else if (prevMove && (prevMove.isStalemateAfter || prevMove.isDrawAfter)) {
          posEvals[k] = {
            isMateOnBoard: false,
            winnerColor: null,
            isDrawOnBoard: true,
            pvs: [],
            depthReached: 0
          };
        } else {
          // 2. Smart conditional depth / MultiPV selection
          let depth = preset.depth;
          let multipv = preset.multipv;
          let safetyMs = preset.safetyMs;

          const isBookPos = k <= lastBookIdx;
          const isTransitionBookPos = k === lastBookIdx;
          const isForcedSingle = Boolean(nextMove && nextMove.legalCountBefore === 1 && k > lastBookIdx);
          const prevEv = k > 0 ? posEvals[k - 1] : null;
          const prevPv1 = prevEv && prevEv.pvs && prevEv.pvs[0];
          const isDecidedPos = Boolean(
            k > lastBookIdx &&
            prevPv1 &&
            (prevPv1.mateWhite !== null || Math.abs(prevPv1.cpWhite ?? 0) >= 900)
          );

          if (isBookPos) {
            depth = 10;
            // Keep MultiPV >= 2 on transition ply so first out-of-book move can detect Great/Brilliant
            multipv = isTransitionBookPos ? Math.max(2, preset.multipv) : 2;
            safetyMs = 6000;
          } else if (isForcedSingle) {
            depth = 10;
            multipv = 1;
            safetyMs = 6000;
          } else if (isDecidedPos) {
            depth = Math.min(preset.depth, 12);
            multipv = 1;
            safetyMs = 8000;
          }

          const res = await engine.evaluatePosition(fen, { depth, multipv, safetyMs });
          if (res.aborted || (isCancelled && isCancelled())) {
            return { cancelled: true };
          }
          posEvals[k] = {
            isMateOnBoard: false,
            winnerColor: null,
            isDrawOnBoard: false,
            pvs: res.pvs || [],
            depthReached: res.depthReached || 0,
            partial: Boolean(res.partial)
          };
        }

        if (onProgress) {
          onProgress({
            index: k,
            total: totalPositions,
            percent: Math.round(((k + 1) / totalPositions) * 100),
            fen,
            moveSan: prevMove ? prevMove.san : "Starting position",
            moveNumber: prevMove ? prevMove.moveNumber : 0,
            color: prevMove ? prevMove.color : "w",
            scoreDisplay: classifier.formatEvalDisplay(posEvals[k]),
            depthReached: posEvals[k].depthReached || 0
          });
        }
      }

      const report = classifier.evaluateGameReport({
        parsedGame,
        posEvals,
        openingsMap,
        mode: preset.id,
        engineName: engine.getVersionName ? engine.getVersionName() : "Stockfish 19.0.1 Lite WASM",
        maxMpvUsed: preset.multipv,
        ChessCtor,
        ratingModule
      });

      return { cancelled: false, report, posEvals };
    } finally {
      await releaseWakeLock();
    }
  }

  const CRLAnalyzer = {
    PRESETS,
    findLastBookCandidateIndex,
    analyzeGame
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CRLAnalyzer };
  } else {
    root.CRLAnalyzer = CRLAnalyzer;
  }
})(typeof window !== "undefined" ? window : globalThis);
