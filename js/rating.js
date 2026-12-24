/**
 * Chess Review Lab - Elo-Anchored Game Rating Estimator
 * Mode A (PGN has Elo): Kaufman expected Rapid accuracy + outcome adjustment (+/-150) + short-game stabilization.
 * Mode B (No Elo in PGN): Accuracy power curve fallback toward 1200.
 * Range: 100 to 3500 (Mode A) or 100 to 3200 (Mode B), rounded to nearest 50.
 */
(function (root) {
  "use strict";

  function round50(val, maxVal) {
    return Math.max(100, Math.min(maxVal, Math.round(val / 50) * 50));
  }

  function estimateGameRating(opts) {
    const accuracy = opts && opts.accuracy;
    const counts = (opts && opts.counts) || {};
    const totalMoves = (opts && opts.totalMoves) || 0;
    const playerElo = opts && opts.playerElo;
    const color = (opts && opts.color) === "b" ? "b" : "w";
    const result = (opts && opts.result) || "draw";

    if (!totalMoves || totalMoves < 6 || accuracy === null || accuracy === undefined || !Number.isFinite(accuracy)) {
      return {
        value: null,
        display: "N/A",
        mode: "insufficient",
        note: "Not enough moves"
      };
    }

    const bookCount = counts.Book || 0;
    const nonBook = totalMoves - bookCount;
    if (nonBook <= 0) {
      const val = Number.isFinite(playerElo) && playerElo > 0 ? round50(playerElo, 3500) : 1200;
      return {
        value: val,
        display: String(val),
        mode: "book_only",
        note: "Book moves only"
      };
    }

    const sampleFactor = Math.max(0.35, Math.min(1.0, nonBook / 18.0));

    if (Number.isFinite(playerElo) && playerElo > 0) {
      const colorAdj = color === "w" ? 0.56 : -0.56;
      const expectedAcc = Math.max(62, Math.min(96, 64.0 + playerElo / 100.0 + colorAdj));
      const outcomeAdj = result === "win" ? 150 : (result === "loss" ? -150 : 0);
      const raw = playerElo + 20.0 * (accuracy - expectedAcc) + outcomeAdj;
      const val = round50(playerElo + sampleFactor * (raw - playerElo), 3500);
      return {
        value: val,
        display: String(val),
        mode: "anchored",
        note: "Elo-anchored"
      };
    }

    const pure = 100 + 2700 * Math.pow(Math.max(0, accuracy - 35) / 65, 1.85);
    const outcomeAdj = result === "win" ? 80 : (result === "loss" ? -80 : 0);
    const val = round50(1200 + sampleFactor * ((pure + outcomeAdj) - 1200), 3200);
    return {
      value: val,
      display: String(val),
      mode: "unrated",
      note: "Estimated (no Elo)"
    };
  }

  const CRLRating = {
    estimateGameRating,
    round50
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CRLRating };
  } else {
    root.CRLRating = CRLRating;
  }
})(typeof window !== "undefined" ? window : globalThis);
