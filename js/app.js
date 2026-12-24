/**
 * Chess Review Lab - Application Controller
 * Supports standalone mode (default) and drop-in Train and Grow embedded mode (?mode=tg or ?from=...).
 */
(function () {
  "use strict";

  const SAMPLE_PGNS = {
    1: `[Site "Chess.com"]
[White "Anderrrrrrrrr2027"]
[Black "absrafod"]
[Result "0-1"]
[WhiteElo "457"]
[BlackElo "500"]
[TimeControl "600+5"]
1. e4 e5 2. Nf3 Nc6 3. Nc3 Bc5 4. d3 Nf6 5. d4 exd4 6. Nb5 Nxe4 7. Bg5 f6 8. Bf4
Nd6 9. Qe2+ Ne7 10. c4 a6 11. Nbxd4 Bb4+ 12. Nd2 b5 13. Qh5+ Nf7 14. Qf3 O-O 15.
Qxa8 c6 16. Qa7 d5 17. Bc7 Bc5 18. Qb8 Qd7 19. Bd3 Bxd4 20. O-O Bxb2 21. Rab1
Bb7 22. Qxb7 Be5 23. cxd5 Bxc7 24. dxc6 Qxd3 25. Rb3 Qxd2 26. Qxc7 Ng6 27. Qd7
Qxa2 28. c7 Qc2 29. Rd3 Nfe5 30. Qd5+ Rf7 31. Qd8+ Rf8 32. Qxf8+ Kxf8 33. Rd8+
Ke7 34. c8=Q Qxc8 35. Rxc8 a5 36. f4 Nd7 37. f5 Ngf8 38. Re1+ Kf7 39. Re6 a4 40.
Ra6 g6 41. fxg6+ hxg6 42. Rb8 Nxb8 43. h4 Nxa6 44. Kf1 a3 45. Ke1 a2 46. Kd2
a1=Q 47. Kc2 b4 48. Kb3 Qg1 49. h5 gxh5 50. g3 Nc7 51. g4 hxg4 52. Kxb4 g3 53.
Kc4 Nce6 54. Kd5 Qh2 55. Kd6 g2+ 56. Kc6 g1=R 57. Kd5 Re1 58. Kc6 Ng5 59. Kd5
Ng6 60. Kd4 Qd2+ 61. Kc5 Re3 62. Kc4 Qc3+ 63. Kd5 Qd3+ 64. Kc6 Re4 65. Kc5 Rc4+
66. Kb5 Qb3+ 67. Ka5 Ra4# 0-1`,
    2: `[Event "Live Chess"]
[Site "Chess.com"]
[White "Nelson"]
[Black "absforhadboss"]
[Result "0-1"]

1. e4 e5 2. Qh5 Nf6 3. Qf5 Nc6 4. Bb5 d5 5. Bxc6+ bxc6 6. Qxe5+ Be7 7. Qg5 h6 8. Qg3 O-O 9. h3 dxe4 10. Nc3 Bf5 11. Nge2 Bd6 12. Qh4 Re8 13. g4 Bg6 14. g5 hxg5 15. Qxg5 Re5 16. Qg2 Nh5 17. Rg1 Qh4 18. Ng3 Nf4 19. Qh1 Nxh3 20. Rf1 Nxf2 21. Rxf2 Re7 22. Qh2 Qxg3 0-1`,
    3: `[Event "Paris Opera House"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
    4: `[Event "Berlin Draw Test"]
[Site "Club Match"]
[White "Carlsen"]
[Black "Nakamura"]
[Result "1/2-1/2"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Nxe4 5. d4 Nd6 6. dxe5 Nxb5 7. a4 Nbd4 8. Nxd4 Nxd4 9. Qxd4 d5 10. exd6 Qxd6 11. Qe4+ Qe6 12. Qd4 Qd6 13. Qe4+ Qe6 14. Qd4 1/2-1/2`
  };

  window.CRL_CONFIG = window.CRL_CONFIG || { mode: "auto" };

  function detectEmbeddedMode() {
    if (window.CRL_CONFIG.mode === "tg") return true;
    if (window.CRL_CONFIG.mode === "standalone") return false;
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get("mode") === "tg" || qs.has("from")) return true;
      if (window.localStorage && window.localStorage.getItem("tg_app_present") === "1") return true;
    } catch (_) {}
    return false;
  }

  const isEmbedded = detectEmbeddedMode();
  const savedSettings = window.CRLStorage.getSettings();

  const state = {
    currentView: "SPLASH",
    openingsMap: null,
    openingsPromise: null,
    parsedGame: null,
    activeReport: null,
    isAnalyzing: false,
    runId: 0,
    ui: {
      currentPly: 0,
      flipped: false,
      evalBarOn: savedSettings.evalBarOn !== false,
      showArrows: savedSettings.showArrows !== false,
      hasVisitedBoard: false
    }
  };

  function $(id) {
    return document.getElementById(id);
  }

  function showToast(msg) {
    const t = $("crl-toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.add("hidden"), 2000);
  }

  function handleHomeAction() {
    if (isEmbedded) {
      window.location.href = "index.html?from=review";
      return;
    }
    showView("HOME");
  }

  function showView(name) {
    if (state.currentView === "LOADING" && name !== "LOADING" && name !== "SUMMARY" && state.isAnalyzing) {
      cancelActiveAnalysis(false);
    }
    state.currentView = name;
    const map = {
      SPLASH: "view-splash",
      HOME: "view-home",
      PREVIEW: "view-preview",
      LOADING: "view-loading",
      SUMMARY: "view-summary",
      BOARD: "view-board"
    };
    Object.keys(map).forEach((k) => {
      const el = $(map[k]);
      if (el) el.classList.toggle("hidden", k !== name);
    });
    window.scrollTo(0, 0);
  }

  async function ensureOpeningsLoaded() {
    if (state.openingsMap) return state.openingsMap;
    if (!state.openingsPromise) {
      state.openingsPromise = fetch("data/openings-epd.json")
        .then((r) => {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then((json) => {
          state.openingsMap = json;
          return json;
        })
        .catch(() => {
          state.openingsMap = {};
          return {};
        });
    }
    return state.openingsPromise;
  }

  function setEngineBadge(status, labelText, errMsg) {
    const dot = $("engine-status-dot");
    const lbl = $("engine-status-label");
    const errPanel = $("engine-error-panel");
    const errReason = $("engine-error-reason");
    const splashStatus = $("splash-status-text");
    if (!dot || !lbl) return;

    if (status === "ready") {
      dot.className = "status-dot ready";
      lbl.textContent = "SF 19 Ready";
      lbl.title = labelText || "Stockfish 19.0.1 Lite WASM";
      if (errPanel) errPanel.classList.add("hidden");
      if (splashStatus) splashStatus.textContent = "Stockfish 19 Lite ready";
    } else if (status === "error") {
      dot.className = "status-dot error";
      lbl.textContent = "Engine error";
      if (errPanel) errPanel.classList.remove("hidden");
      if (errReason && errMsg) errReason.textContent = errMsg;
      if (splashStatus) splashStatus.textContent = "Engine load issue - check Home screen.";
    } else {
      dot.className = "status-dot pulse";
      lbl.textContent = "Loading...";
      if (splashStatus) splashStatus.textContent = labelText || "Loading Stockfish 19 Lite...";
    }
  }

  async function bootEngine() {
    try {
      const info = await window.CRLEngine.init((st, msg) => setEngineBadge(st, msg));
      setEngineBadge("ready", info.name);
      return true;
    } catch (err) {
      setEngineBadge("error", "Error", err && err.message ? err.message : String(err));
      return false;
    }
  }

  function playSound(kind) {
    if (!window.ChessSounds || !window.ChessSounds.isEnabled()) return;
    if (kind === "end") window.ChessSounds.play("gameOver");
    else window.ChessSounds.play(kind);
  }

  function syncSettingsUI() {
    const evalTxt = state.ui.evalBarOn ? "ON" : "OFF";
    const arrTxt = state.ui.showArrows ? "ON" : "OFF";
    const soundOn = window.ChessSounds ? window.ChessSounds.isEnabled() : true;
    const soundTxt = soundOn ? "ON" : "OFF";

    $("btn-toggle-evalbar").textContent = "Eval: " + evalTxt;
    $("btn-modal-eval").textContent = evalTxt;
    $("btn-modal-arrows").textContent = arrTxt;
    $("btn-modal-sound").textContent = soundTxt;
    $("label-mute-btn").textContent = soundOn ? "Sound" : "Muted";
  }

  function updatePreviewBoardAndBars() {
    const game = state.parsedGame;
    if (!game) return;
    const flipped = state.ui.flipped;
    $("btn-view-white").classList.toggle("active", !flipped);
    $("btn-view-black").classList.toggle("active", flipped);

    const topIsBlack = !flipped;
    $("preview-top-pawn").innerHTML = topIsBlack ? window.PIECE_SVGS.bP : window.PIECE_SVGS.wP;
    $("preview-top-name").textContent = topIsBlack ? game.blackName : game.whiteName;
    $("preview-top-sub").textContent = topIsBlack ? "Black Pieces" : "White Pieces";

    $("preview-bottom-pawn").innerHTML = topIsBlack ? window.PIECE_SVGS.wP : window.PIECE_SVGS.bP;
    $("preview-bottom-name").textContent = topIsBlack ? game.whiteName : game.blackName;
    $("preview-bottom-sub").textContent = topIsBlack ? "White Pieces" : "Black Pieces";

    window.CRLBoard.renderBoardPosition("preview-board-grid", game.startFen, flipped, {
      pieceSvgs: window.PIECE_SVGS
    });
  }

  async function refreshPreviewCacheBadges(hash) {
    const modes = await window.CRLStorage.listSavedModesForHash(hash);
    const savedNames = [];
    for (const m of ["fast", "balanced", "deep"]) {
      const tag = $(`${m}-saved-tag`);
      if (tag) tag.classList.toggle("hidden", !modes[m]);
      if (modes[m]) savedNames.push(m.charAt(0).toUpperCase() + m.slice(1));
    }
    const hint = $("preview-cache-hint");
    if (savedNames.length) {
      hint.textContent = `Saved on device (${savedNames.join(", ")}) - opens instantly!`;
      hint.classList.remove("hidden");
    } else {
      hint.classList.add("hidden");
    }
  }

  function submitPgn(autoStartMode) {
    const raw = $("pgn-input").value;
    const errBox = $("pgn-error-box");
    const parsed = window.CRLPgn.parsePgnRobust(raw, window.Chess);
    if (parsed.error) {
      errBox.textContent = parsed.error;
      errBox.classList.remove("hidden");
      return;
    }

    errBox.classList.add("hidden");
    state.parsedGame = parsed;
    state.ui.flipped = false;

    const fullMoves = Math.ceil(parsed.moves.length / 2);
    $("preview-moves-badge").textContent = `${fullMoves} moves (${parsed.moves.length} plies)`;
    $("preview-result-badge").textContent = parsed.resultToken;

    const est = (secPerPly, minS, maxS) => Math.max(minS, Math.min(maxS, Math.round(parsed.moves.length * secPerPly)));
    $("fast-time-est").textContent = `D12 ~${est(0.25, 3, 45)}s`;
    $("balanced-time-est").textContent = `D14 ~${est(0.45, 5, 75)}s`;
    $("deep-time-est").textContent = `D16 ~${est(1.05, 10, 160)}s`;

    updatePreviewBoardAndBars();
    refreshPreviewCacheBadges(parsed.hash);
    showView("PREVIEW");

    if (autoStartMode) {
      startGameAnalysis(autoStartMode);
    }
  }

  async function startGameAnalysis(mode) {
    const game = state.parsedGame;
    if (!game) return;
    if (state.isAnalyzing) return;

    const cacheKey = window.CRLStorage.makeReportKey(game.hash, mode);
    const cached = await window.CRLStorage.getReport(cacheKey);
    if (cached) {
      state.activeReport = cached;
      state.ui.hasVisitedBoard = false;
      state.ui.currentPly = 0;
      populateSummary(cached, "Loaded from device cache (IndexedDB)");
      showView("SUMMARY");
      return;
    }

    const ok = await bootEngine();
    if (!ok) {
      showView("HOME");
      return;
    }
    const openingsMap = await ensureOpeningsLoaded();

    const myRunId = ++state.runId;
    state.isAnalyzing = true;
    const preset = window.CRLAnalyzer.PRESETS[mode] || window.CRLAnalyzer.PRESETS.balanced;

    $("loading-title").textContent = `Stockfish D${preset.depth} Review`;
    $("loading-mode-pill").textContent = preset.label;
    $("loading-top-name").textContent = state.ui.flipped ? game.whiteName : game.blackName;
    $("loading-bottom-name").textContent = state.ui.flipped ? game.blackName : game.whiteName;
    $("loading-percent-text").textContent = "0%";
    $("loading-bar-fill").style.width = "0%";
    $("loading-eval-live").textContent = "0.00";
    $("loading-move-san").textContent = "Starting position";
    $("loading-step-label").textContent = `Analyzing with Stockfish 19 Lite (Depth ${preset.depth})...`;

    window.CRLBoard.renderBoardPosition("loading-board-grid", game.startFen, state.ui.flipped, {
      pieceSvgs: window.PIECE_SVGS
    });
    showView("LOADING");

    try {
      const result = await window.CRLAnalyzer.analyzeGame({
        parsedGame: game,
        mode,
        openingsMap,
        engine: window.CRLEngine,
        classifier: window.CRLClassifier,
        ChessCtor: window.Chess,
        ratingModule: window.CRLRating,
        isCancelled: () => myRunId !== state.runId,
        onProgress: (prog) => {
          if (myRunId !== state.runId) return;
          $("loading-percent-text").textContent = prog.percent + "%";
          $("loading-bar-fill").style.width = prog.percent + "%";
          $("loading-eval-live").textContent = prog.scoreDisplay;
          $("loading-move-san").textContent = prog.moveNumber > 0
            ? `${prog.moveNumber}${prog.color === "b" ? "..." : "."} ${prog.moveSan}`
            : "Starting position";
          $("loading-step-label").textContent = `Position ${prog.index + 1} / ${prog.total} (D${prog.depthReached || preset.depth})`;
          window.CRLBoard.renderBoardPosition("loading-board-grid", prog.fen, state.ui.flipped, {
            pieceSvgs: window.PIECE_SVGS
          });
        }
      });

      if (myRunId !== state.runId || result.cancelled) return;

      const saveRes = await window.CRLStorage.saveReport(cacheKey, result.report);
      state.activeReport = result.report;
      state.ui.hasVisitedBoard = false;
      state.ui.currentPly = 0;

      const storageText = saveRes.backend === "indexeddb"
        ? `Saved on device in IndexedDB (${preset.label} D${preset.depth} - ${result.report.engineName})`
        : `Session memory only (${preset.label} D${preset.depth})`;
      populateSummary(result.report, storageText);
      showView("SUMMARY");
    } catch (err) {
      if (myRunId !== state.runId) return;
      showToast("Analysis stopped: " + (err && err.message ? err.message : "engine error"));
      showView("PREVIEW");
    } finally {
      if (myRunId === state.runId) {
        state.isAnalyzing = false;
      }
    }
  }

  function cancelActiveAnalysis(goPreview = true) {
    state.runId++;
    state.isAnalyzing = false;
    window.CRLEngine.cancelAndReset();
    if (goPreview && state.parsedGame) {
      showView("PREVIEW");
    }
  }

  function populateSummary(report, storageNotice) {
    const game = state.parsedGame;
    $("summary-coach-avatar").innerHTML = window.CRLAssets.COACH_AVATAR_SVG;
    $("summary-white-pawn-svg").innerHTML = window.PIECE_SVGS.wP;
    $("summary-black-pawn-svg").innerHTML = window.PIECE_SVGS.bP;
    $("summary-white-name").textContent = report.whiteName;
    $("summary-black-name").textContent = report.blackName;
    $("summary-opening-label").textContent = `${report.opening.eco}: ${report.opening.name}`;

    const totalBlunders = report.white.counts.Blunder + report.black.counts.Blunder;
    const totalBrilliants = report.white.counts.Brilliant + report.black.counts.Brilliant;
    let line = "Let's look through the key moments that shaped this game.";
    if (totalBrilliants > 0) {
      line = `Great attacking game! ${totalBrilliants} Brilliant ${totalBrilliants === 1 ? "sacrifice was" : "sacrifices were"} played.`;
    } else if (game.endReason === "checkmate") {
      line = `${game.winner === "w" ? report.whiteName : report.blackName} won by checkmate! Let's review the turning points.`;
    } else if (game.winner === null && (game.endReason === "draw" || game.endReason === "stalemate")) {
      line = "A hard-fought draw! Check where either side could have pushed ahead.";
    } else if (totalBlunders === 0) {
      line = "Clean play with zero blunders! Review the sharper moments below.";
    }
    $("summary-coach-text").textContent = line;

    $("winner-crown-white").innerHTML = game.winner === "w" ? window.CRLAssets.WINNER_CROWN_SVG : "";
    $("winner-crown-black").innerHTML = game.winner === "b" ? window.CRLAssets.WINNER_CROWN_SVG : "";
    const boxW = $("summary-white-avatar-box");
    const boxB = $("summary-black-avatar-box");
    boxW.className = "avatar-box" + (game.winner === "w" ? " winner" : (game.winner === null && game.endReason !== "ongoing" ? " draw" : ""));
    boxB.className = "avatar-box" + (game.winner === "b" ? " winner" : (game.winner === null && game.endReason !== "ongoing" ? " draw" : ""));

    $("summary-white-acc").textContent = report.white.insufficientMoves ? "100.0*" : report.white.accuracy.toFixed(1);
    $("summary-black-acc").textContent = report.black.insufficientMoves ? "100.0*" : report.black.accuracy.toFixed(1);

    const rowsEl = $("summary-quality-rows");
    rowsEl.innerHTML = window.QUALITY_ORDER.map((key) => {
      const meta = window.QUALITY_META[key];
      const wCnt = report.white.counts[key] || 0;
      const bCnt = report.black.counts[key] || 0;
      return `<div class="summary-grid-4">` +
        `<span class="q-label">${meta.label}</span>` +
        `<span class="q-count tabular-nums" style="color:${meta.color}">${wCnt}</span>` +
        `<div class="q-badge-cell" style="background-color:${meta.color}">${meta.svg}</div>` +
        `<span class="q-count tabular-nums" style="color:${meta.color}">${bCnt}</span>` +
        `</div>`;
    }).join("");

    $("summary-white-rating").textContent = report.white.ratingDisplay;
    $("summary-black-rating").textContent = report.black.ratingDisplay;
    $("summary-white-rating-note").textContent = report.white.ratingNote || "";
    $("summary-black-rating-note").textContent = report.black.ratingNote || "";

    const fmtPhase = (v) => (v === null || v === undefined) ? "-" : v.toFixed(1) + "%";
    $("phase-white-opening").textContent = fmtPhase(report.white.phases.Opening);
    $("phase-black-opening").textContent = fmtPhase(report.black.phases.Opening);
    $("phase-white-middle").textContent = fmtPhase(report.white.phases.Middlegame);
    $("phase-black-middle").textContent = fmtPhase(report.black.phases.Middlegame);
    $("phase-white-end").textContent = fmtPhase(report.white.phases.Endgame);
    $("phase-black-end").textContent = fmtPhase(report.black.phases.Endgame);

    $("summary-storage-badge").textContent = storageNotice || "";
    $("btn-start-review").textContent = state.ui.hasVisitedBoard ? "Continue Review" : "Start Review";

    window.CRLBoard.renderEvaluationGraph("eval-graph-svg", report, window.QUALITY_META);
  }

  function buildMoveStrip() {
    const strip = $("move-strip-scroll");
    const report = state.activeReport;
    if (!strip || !report) return;
    let html = "";
    for (const p of report.plies) {
      const meta = window.QUALITY_META[p.classification];
      const prefix = (p.color === "w" || p.ply === 1)
        ? `<span class="strip-num">${p.moveNumber}${p.color === "b" ? "..." : "."}</span>`
        : "";
      const showDot = ["Brilliant", "Great", "Book", "Inaccuracy", "Mistake", "Miss", "Blunder"].includes(p.classification);
      const dot = showDot
        ? `<span class="strip-dot" style="background-color:${meta.color}">${meta.svg}</span>`
        : "";
      html += `<div class="strip-item">${prefix}<button type="button" id="strip-ply-${p.ply}" data-ply="${p.ply}" class="strip-chip">${dot}<span>${p.san}</span></button></div>`;
    }
    strip.innerHTML = html;
    strip.querySelectorAll("[data-ply]").forEach((btn) => {
      btn.addEventListener("click", () => jumpToPly(parseInt(btn.getAttribute("data-ply"), 10)));
    });
  }

  function renderCurrentReviewPly(animateMove) {
    const game = state.parsedGame;
    const report = state.activeReport;
    if (!game || !report) return;

    const ply = state.ui.currentPly;
    const flipped = state.ui.flipped;
    const fen = ply === 0 ? game.startFen : report.plies[ply - 1].fenAfter;
    const topIsBlack = !flipped;
    const cap = window.CRLBoard.getCapturedAndMaterial(fen);

    const fillBar = (prefix, isBlack) => {
      $(`${prefix}-player-pawn`).innerHTML = isBlack ? window.PIECE_SVGS.bP : window.PIECE_SVGS.wP;
      $(`${prefix}-player-name`).textContent = isBlack ? report.blackName : report.whiteName;
      const caps = isBlack ? cap.capturedByBlack : cap.capturedByWhite;
      const adv = isBlack ? cap.blackAdvantage : cap.whiteAdvantage;
      $(`${prefix}-player-captured`).innerHTML = caps.map((pk) => `<span class="cap-piece">${window.PIECE_SVGS[pk]}</span>`).join("");
      $(`${prefix}-player-mat-diff`).textContent = adv > 0 ? `+${adv}` : "";
    };
    fillBar("top", topIsBlack);
    fillBar("bottom", !topIsBlack);

    const strip = $("move-strip-scroll");
    strip.querySelectorAll(".strip-chip").forEach((el) => {
      const pNum = parseInt(el.getAttribute("data-ply"), 10);
      const isAct = pNum === ply;
      el.classList.toggle("active", isAct);
      if (isAct && el.scrollIntoView) {
        el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });

    const qIcon = $("coach-quality-icon");
    const headline = $("coach-move-headline");
    const comment = $("coach-comment-body");
    const pill = $("coach-score-pill");

    if (ply === 0) {
      qIcon.style.backgroundColor = "#81b64c";
      qIcon.innerHTML = window.QUALITY_META.Best.svg;
      headline.textContent = `${report.opening.eco}: ${report.opening.name}`;
      comment.textContent = "Starting position. Tap Forward or Next to step through the game.";
      pill.textContent = "0.00";
      pill.className = "score-pill tabular-nums";

      window.CRLBoard.updateEvalBar($("eval-bar-outer"), $("eval-bar-white-fill"), report.whiteWinPercents[0] ?? 50, flipped, state.ui.evalBarOn);
      window.CRLBoard.renderBoardPosition("review-board-grid", fen, flipped, { pieceSvgs: window.PIECE_SVGS });
      window.CRLBoard.renderTacticalArrows("review-arrows-svg", [], flipped, state.ui.showArrows);
      return;
    }

    const d = report.plies[ply - 1];
    const meta = window.QUALITY_META[d.classification];
    qIcon.style.backgroundColor = meta.color;
    qIcon.innerHTML = meta.svg;
    headline.textContent = `${d.san} is ${meta.label.toLowerCase()}`;
    comment.textContent = d.coachComment;
    pill.textContent = d.scoreDisplay;
    pill.className = "score-pill tabular-nums" + (d.whiteAhead ? "" : " score-pill-dark");

    window.CRLBoard.updateEvalBar($("eval-bar-outer"), $("eval-bar-white-fill"), d.winWhite, flipped, state.ui.evalBarOn);

    let endBadges = null;
    if (ply === report.plies.length && game.endReason !== "ongoing") {
      const bMap = window.CRLBoard.fenToBoardMap(fen);
      const wK = window.CRLBoard.findKingSquare(bMap, "w");
      const bK = window.CRLBoard.findKingSquare(bMap, "b");
      endBadges = {};
      const winBadge = { bg: "#f7c631", title: "Winner", svg: `<svg viewBox="0 0 20 20" class="badge-icon" style="fill:#1f1e1b"><path d="M2 15L4 5L8 9L10 3L12 9L16 5L18 15H2Z"/></svg>` };
      const mateBadge = { bg: "#fa412d", title: "Checkmate", svg: `<span class="badge-glyph">#</span>` };
      const flagBadge = { bg: "#fa412d", title: game.endReason === "timeout" ? "Lost on Time" : "Resigned", svg: `<svg viewBox="0 0 20 20" class="badge-icon"><path d="M3 3a1 1 0 011-1h10a1 1 0 01.8 1.6L12.25 7l2.55 3.4A1 1 0 0114 12H5v5a1 1 0 11-2 0V3z"/></svg>` };
      const drawBadge = { bg: "#fa6533", title: "Draw", svg: `<span class="badge-glyph" style="font-size:0.65rem;">1/2</span>` };
      if (game.winner === "w") {
        if (wK) endBadges[wK] = winBadge;
        if (bK) endBadges[bK] = game.endReason === "checkmate" ? mateBadge : flagBadge;
      } else if (game.winner === "b") {
        if (bK) endBadges[bK] = winBadge;
        if (wK) endBadges[wK] = game.endReason === "checkmate" ? mateBadge : flagBadge;
      } else {
        if (wK) endBadges[wK] = drawBadge;
        if (bK) endBadges[bK] = drawBadge;
      }
    }

    window.CRLBoard.renderBoardPosition("review-board-grid", fen, flipped, {
      pieceSvgs: window.PIECE_SVGS,
      fromSq: d.from,
      toSq: d.to,
      tintRgba: meta.tint,
      badgeSpec: { sq: d.to, color: meta.color, svg: meta.svg },
      endBadges,
      animSpec: animateMove ? { from: d.from, to: d.to } : null
    });
    window.CRLBoard.renderTacticalArrows("review-arrows-svg", d.arrows, flipped, state.ui.showArrows);

    if (animateMove) playSound(d.soundKind);
  }

  function openBoardReview() {
    if (!state.activeReport || !state.parsedGame) return;
    state.ui.hasVisitedBoard = true;
    $("btn-start-review").textContent = "Continue Review";
    $("board-coach-avatar").innerHTML = window.CRLAssets.COACH_AVATAR_SVG;
    buildMoveStrip();
    showView("BOARD");
    renderCurrentReviewPly(false);
  }

  function stepMove(delta) {
    if (!state.activeReport) return;
    const maxPly = state.activeReport.plies.length;
    const next = Math.max(0, Math.min(maxPly, state.ui.currentPly + delta));
    if (next === state.ui.currentPly) return;
    state.ui.currentPly = next;
    renderCurrentReviewPly(delta === 1);
  }

  function jumpToPly(ply) {
    if (!state.activeReport) return;
    state.ui.currentPly = Math.max(0, Math.min(state.activeReport.plies.length, ply));
    renderCurrentReviewPly(true);
  }

  function jumpToNextKeyMove() {
    if (!state.activeReport) return;
    const plies = state.activeReport.plies;
    for (let i = state.ui.currentPly; i < plies.length; i++) {
      if (["Brilliant", "Great", "Inaccuracy", "Mistake", "Miss", "Blunder"].includes(plies[i].classification)) {
        state.ui.currentPly = plies[i].ply;
        renderCurrentReviewPly(true);
        return;
      }
    }
    state.ui.currentPly = plies.length;
    renderCurrentReviewPly(true);
  }

  function copyJsonReport() {
    if (!state.activeReport) return;
    const text = JSON.stringify(state.activeReport, null, 2);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast("JSON report copied!"))
        .catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast("JSON report copied!");
    } catch (_) {
      showToast("Could not copy automatically.");
    }
  }

  function openSettings(open) {
    const dlg = $("settings-modal");
    if (!dlg) return;
    if (open) {
      syncSettingsUI();
      if (typeof dlg.showModal === "function" && !dlg.open) dlg.showModal();
      else dlg.setAttribute("open", "");
    } else {
      if (typeof dlg.close === "function" && dlg.open) dlg.close();
      else dlg.removeAttribute("open");
    }
  }

  function wireEvents() {
    $("btn-skip-splash").addEventListener("click", () => showView("HOME"));
    $("btn-retry-engine").addEventListener("click", () => bootEngine());
    $("btn-clear-pgn").addEventListener("click", () => {
      $("pgn-input").value = "";
      $("pgn-error-box").classList.add("hidden");
    });
    $("btn-submit-pgn").addEventListener("click", () => submitPgn());

    [1, 2, 3, 4].forEach((n) => {
      $("btn-sample-" + n).addEventListener("click", () => {
        $("pgn-input").value = SAMPLE_PGNS[n];
        $("pgn-error-box").classList.add("hidden");
        showToast("Sample game loaded");
      });
    });

    $("btn-preview-back").addEventListener("click", () => showView("HOME"));
    $("btn-preview-home").addEventListener("click", handleHomeAction);
    $("btn-view-white").addEventListener("click", () => { state.ui.flipped = false; updatePreviewBoardAndBars(); });
    $("btn-view-black").addEventListener("click", () => { state.ui.flipped = true; updatePreviewBoardAndBars(); });

    $("btn-mode-fast").addEventListener("click", () => startGameAnalysis("fast"));
    $("btn-mode-balanced").addEventListener("click", () => startGameAnalysis("balanced"));
    $("btn-mode-deep").addEventListener("click", () => startGameAnalysis("deep"));

    $("btn-cancel-analysis").addEventListener("click", () => cancelActiveAnalysis(true));

    $("btn-summary-back").addEventListener("click", () => showView("HOME"));
    $("btn-summary-home").addEventListener("click", handleHomeAction);
    $("btn-summary-settings").addEventListener("click", () => openSettings(true));
    $("btn-copy-json").addEventListener("click", copyJsonReport);
    $("btn-start-review").addEventListener("click", openBoardReview);
    $("eval-graph-container").addEventListener("click", (ev) => {
      if (!state.activeReport || !state.parsedGame) return;
      const rect = ev.currentTarget.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      state.ui.currentPly = Math.round(ratio * state.parsedGame.moves.length);
      openBoardReview();
    });

    $("btn-board-home").addEventListener("click", handleHomeAction);
    $("btn-top-report").addEventListener("click", () => showView("SUMMARY"));
    $("btn-bottom-report").addEventListener("click", () => showView("SUMMARY"));
    $("btn-board-settings").addEventListener("click", () => openSettings(true));
    $("btn-bottom-flip").addEventListener("click", () => { state.ui.flipped = !state.ui.flipped; renderCurrentReviewPly(false); });
    $("btn-bottom-retry").addEventListener("click", () => { state.ui.currentPly = 0; playSound("move"); renderCurrentReviewPly(false); });
    $("btn-bottom-prev").addEventListener("click", () => stepMove(-1));
    $("btn-bottom-next").addEventListener("click", () => stepMove(1));
    $("btn-strip-prev").addEventListener("click", () => stepMove(-1));
    $("btn-strip-next").addEventListener("click", () => stepMove(1));
    $("btn-key-next").addEventListener("click", jumpToNextKeyMove);

    const toggleEval = () => {
      state.ui.evalBarOn = !state.ui.evalBarOn;
      window.CRLStorage.saveSettings({ evalBarOn: state.ui.evalBarOn });
      syncSettingsUI();
      if (state.currentView === "BOARD") renderCurrentReviewPly(false);
    };
    const toggleArrows = () => {
      state.ui.showArrows = !state.ui.showArrows;
      window.CRLStorage.saveSettings({ showArrows: state.ui.showArrows });
      syncSettingsUI();
      if (state.currentView === "BOARD") renderCurrentReviewPly(false);
    };
    const toggleMute = () => {
      if (window.ChessSounds) window.ChessSounds.toggle();
      syncSettingsUI();
    };

    $("btn-toggle-evalbar").addEventListener("click", toggleEval);
    $("btn-modal-eval").addEventListener("click", toggleEval);
    $("btn-modal-arrows").addEventListener("click", toggleArrows);
    $("btn-modal-sound").addEventListener("click", toggleMute);
    $("btn-bottom-mute").addEventListener("click", toggleMute);

    $("btn-close-settings").addEventListener("click", () => openSettings(false));
    $("btn-done-settings").addEventListener("click", () => openSettings(false));
    $("btn-settings-go-home").addEventListener("click", () => { openSettings(false); handleHomeAction(); });
    $("settings-modal").addEventListener("click", (ev) => {
      if (ev.target === $("settings-modal")) openSettings(false);
    });

    $("btn-clear-cache").addEventListener("click", async () => {
      await window.CRLStorage.clearAllReports();
      if (state.parsedGame) refreshPreviewCacheBadges(state.parsedGame.hash);
      showToast("Saved reports cleared");
    });

    window.addEventListener("keydown", (e) => {
      if (state.currentView !== "BOARD") return;
      if (e.key === "ArrowLeft") { e.preventDefault(); stepMove(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); stepMove(1); }
      else if (e.key === "Home") { e.preventDefault(); state.ui.currentPly = 0; renderCurrentReviewPly(false); }
      else if (e.key === "f" || e.key === "F") { e.preventDefault(); state.ui.flipped = !state.ui.flipped; renderCurrentReviewPly(false); }
      else if (e.key === "m" || e.key === "M") { e.preventDefault(); toggleMute(); }
    });
  }

  function startup() {
    if (isEmbedded) {
      $("link-home-back-tg").classList.remove("hidden");
    }
    syncSettingsUI();
    wireEvents();
    ensureOpeningsLoaded();

    const pending = window.CRLStorage.consumePendingTrainAndGrowPgn();
    const qs = new URLSearchParams(window.location.search);
    const autoload = qs.get("autoload") === "1";

    if (pending) {
      $("pgn-input").value = pending;
      bootEngine();
      submitPgn(autoload ? "balanced" : null);
      return;
    }

    $("pgn-input").value = SAMPLE_PGNS[1];
    bootEngine();
    setTimeout(() => { $("splash-progress-bar").style.width = "62%"; }, 260);
    setTimeout(() => { $("splash-progress-bar").style.width = "100%"; }, 1100);
    setTimeout(() => {
      if (state.currentView === "SPLASH") showView("HOME");
    }, 1600);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startup);
  } else {
    startup();
  }
})();
