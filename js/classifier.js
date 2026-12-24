/**
 * Chess Review Lab - Calibrated Classifier, Accuracy, Tactical Checks, Phases, Coach Comments
 * Strictly 10 categories: Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, Blunder
 * (Zero Tricky category).
 */
(function (root) {
  "use strict";

  const QUALITY_ORDER = [
    "Brilliant", "Great", "Best", "Excellent", "Good",
    "Book", "Inaccuracy", "Mistake", "Miss", "Blunder"
  ];

  const QUALITY_COLORS = {
    Brilliant: "#1baca6",
    Great: "#5c8bb0",
    Best: "#81b64c",
    Excellent: "#81b64c",
    Good: "#95b776",
    Book: "#a88865",
    Inaccuracy: "#f7c631",
    Mistake: "#ffa459",
    Miss: "#ff6b5b",
    Blunder: "#fa412d"
  };

  const PIECE_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const FILES = "abcdefgh";
  const START_EPD = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq";

  // -------------------------------------------------------------------------
  // 1. Monotonic Game Phase Divider (MIT scalachess Divider.scala logic)
  // -------------------------------------------------------------------------
  function parseBoardGrid(fen) {
    const rows = String(fen || "").split(" ")[0].split("/");
    const grid = [];
    for (let r = 0; r < 8; r++) {
      const row = [];
      for (const ch of rows[r] || "") {
        if (/\d/.test(ch)) {
          const cnt = parseInt(ch, 10);
          for (let k = 0; k < cnt; k++) row.push(null);
        } else {
          row.push({ color: ch === ch.toUpperCase() ? "w" : "b", type: ch.toLowerCase() });
        }
      }
      grid.push(row);
    }
    return grid;
  }

  function majorsAndMinors(grid) {
    let count = 0;
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = grid[r][f];
        if (p && p.type !== "p" && p.type !== "k") count++;
      }
    }
    return count;
  }

  function backrankSparse(grid) {
    let whiteBack = 0;
    let blackBack = 0;
    for (let f = 0; f < 8; f++) {
      if (grid[7][f] && grid[7][f].color === "w") whiteBack++;
      if (grid[0][f] && grid[0][f].color === "b") blackBack++;
    }
    return whiteBack < 4 || blackBack < 4;
  }

  function mixednessScore(grid) {
    let total = 0;
    for (let r = 0; r < 7; r++) {
      for (let f = 0; f < 7; f++) {
        let w = 0;
        let b = 0;
        for (let dr = 0; dr <= 1; dr++) {
          for (let df = 0; df <= 1; df++) {
            const p = grid[r + dr][f + df];
            if (!p) continue;
            if (p.color === "w") w++;
            else b++;
          }
        }
        const y = 7 - r;
        const score = (w === 1 && b === 0) ? (y <= 4 ? 1 : 2)
          : (w === 0 && b === 1) ? (y >= 3 ? 1 : 2)
          : (w === 1 && b === 1) ? 4
          : (w === 2 && b === 1) || (w === 1 && b === 2) ? 6
          : (w === 2 && b === 2) ? 8
          : (w === 3 && b === 1) || (w === 1 && b === 3) ? 8
          : 0;
        total += score;
      }
    }
    return total;
  }

  function computePhases(moves, startFen) {
    let state = 0; // 0=Opening, 1=Middlegame, 2=Endgame
    const startGrid = parseBoardGrid(startFen);
    const startMm = majorsAndMinors(startGrid);
    if (startMm <= 6) state = 2;
    else if (startMm <= 10 || backrankSparse(startGrid) || mixednessScore(startGrid) > 150) state = 1;

    const names = ["Opening", "Middlegame", "Endgame"];
    return moves.map((mv) => {
      const grid = parseBoardGrid(mv.fenBefore);
      const mm = majorsAndMinors(grid);
      if (state < 1 && (mm <= 10 || backrankSparse(grid) || mixednessScore(grid) > 150)) {
        state = 1;
      }
      if (state < 2 && mm <= 6) {
        state = 2;
      }
      return names[state];
    });
  }

  // -------------------------------------------------------------------------
  // 2. Win Probability & Accuracy Math
  // -------------------------------------------------------------------------
  function epScale(elo) {
    const e = (Number.isFinite(elo) && elo > 0) ? elo : 1200;
    return 0.00368208 * (0.85 + 0.70 / (1 + Math.exp(-0.010 * (e - 1500))));
  }

  function clampCp(cp, bound = 1000) {
    return Math.max(-bound, Math.min(bound, cp));
  }

  function epFromWhite(cpW, mateW, isMateBoard, winnerColor, isDrawBoard, moverColor, k) {
    if (isMateBoard) return winnerColor === moverColor ? 1.0 : 0.0;
    if (isDrawBoard) return 0.5;
    if (mateW !== null && mateW !== undefined) {
      const m = moverColor === "w" ? mateW : -mateW;
      return m > 0 ? 1.0 : 0.0;
    }
    const cp = moverColor === "w" ? (cpW ?? 0) : -(cpW ?? 0);
    return 1 / (1 + Math.exp(-k * clampCp(cp, 1000)));
  }

  // Fixed k = 0.0015 calibrated on 168 real Chess.com games with Stockfish 19 Lite (corentinjc)
  function accWinFromWhite(cpW, mateW, isMateBoard, winnerColor, isDrawBoard, moverColor) {
    let cp;
    if (isMateBoard) cp = winnerColor === moverColor ? 1000 : -1000;
    else if (isDrawBoard) cp = 0;
    else if (mateW !== null && mateW !== undefined) {
      const m = moverColor === "w" ? mateW : -mateW;
      cp = m > 0 ? 1000 : -1000;
    } else {
      cp = moverColor === "w" ? (cpW ?? 0) : -(cpW ?? 0);
    }
    return 100 / (1 + Math.exp(-0.0015 * clampCp(cp, 1000)));
  }

  function evalBarWinWhite(pe) {
    if (!pe) return 50;
    if (pe.isMateOnBoard) return pe.winnerColor === "w" ? 100 : 0;
    if (pe.isDrawOnBoard) return 50;
    const p1 = pe.pvs && pe.pvs[0];
    if (!p1) return 50;
    if (p1.mateWhite !== null && p1.mateWhite !== undefined) return p1.mateWhite > 0 ? 100 : 0;
    const cp = clampCp(p1.cpWhite ?? 0, 1000);
    return 100 / (1 + Math.exp(-0.00368208 * cp));
  }

  function computeAccuracyFromLosses(losses) {
    if (!losses || !losses.length) return null;
    const avg = losses.reduce((s, x) => s + x, 0) / losses.length;
    const acc = Math.max(0, Math.min(100, 100 - 15.2 * Math.pow(avg, 0.84)));
    return +acc.toFixed(1);
  }

  function formatEvalDisplay(pe) {
    if (!pe) return "0.00";
    if (pe.isMateOnBoard) return pe.winnerColor === "w" ? "1-0" : "0-1";
    if (pe.isDrawOnBoard) return "0.00";
    const p1 = pe.pvs && pe.pvs[0];
    if (!p1) return "0.00";
    if (p1.mateWhite !== null && p1.mateWhite !== undefined) {
      return p1.mateWhite > 0 ? `M${Math.abs(p1.mateWhite)}` : `-M${Math.abs(p1.mateWhite)}`;
    }
    const pawns = (p1.cpWhite ?? 0) / 100;
    const sign = pawns > 0.005 ? "+" : "";
    return `${sign}${pawns.toFixed(Math.abs(pawns) >= 10 ? 1 : 2)}`;
  }

  function isWhiteAhead(pe) {
    if (!pe) return true;
    if (pe.isMateOnBoard) return pe.winnerColor === "w";
    if (pe.isDrawOnBoard) return true;
    const p1 = pe.pvs && pe.pvs[0];
    if (!p1) return true;
    if (p1.mateWhite !== null && p1.mateWhite !== undefined) return p1.mateWhite > 0;
    return (p1.cpWhite ?? 0) >= 0;
  }

  // -------------------------------------------------------------------------
  // 3. Clean Tactical / SEE / Danger-Levels / Trapped-Piece Helpers
  //    (Uses real chess.js positions - zero illegal FEN turn-flipping)
  // -------------------------------------------------------------------------
  function getAttackers(board, sq, byColor) {
    const res = [];
    const file = sq.charCodeAt(0) - 97;
    const rank = parseInt(sq[1], 10) - 1;
    // Pawns
    const pRank = byColor === "w" ? rank - 1 : rank + 1;
    if (pRank >= 0 && pRank < 8) {
      for (const df of [-1, 1]) {
        const f = file + df;
        if (f >= 0 && f < 8) {
          const s = FILES[f] + (pRank + 1);
          const p = board.get(s);
          if (p && p.color === byColor && p.type === "p") res.push({ sq: s, type: "p", val: 1 });
        }
      }
    }
    // Knights
    const jumps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [df, dr] of jumps) {
      const f = file + df;
      const r = rank + dr;
      if (f >= 0 && f < 8 && r >= 0 && r < 8) {
        const s = FILES[f] + (r + 1);
        const p = board.get(s);
        if (p && p.color === byColor && p.type === "n") res.push({ sq: s, type: "n", val: 3 });
      }
    }
    // Sliders (bishop/rook/queen)
    const dirs = [
      [-1,-1,"b"],[-1,1,"b"],[1,-1,"b"],[1,1,"b"],
      [-1,0,"r"],[1,0,"r"],[0,-1,"r"],[0,1,"r"]
    ];
    for (const [df, dr, slider] of dirs) {
      let f = file + df;
      let r = rank + dr;
      while (f >= 0 && f < 8 && r >= 0 && r < 8) {
        const s = FILES[f] + (r + 1);
        const p = board.get(s);
        if (p) {
          if (p.color === byColor && (p.type === slider || p.type === "q")) {
            res.push({ sq: s, type: p.type, val: PIECE_VAL[p.type] });
          }
          break;
        }
        f += df;
        r += dr;
      }
    }
    // King
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (!df && !dr) continue;
        const f = file + df;
        const r = rank + dr;
        if (f >= 0 && f < 8 && r >= 0 && r < 8) {
          const s = FILES[f] + (r + 1);
          const p = board.get(s);
          if (p && p.color === byColor && p.type === "k") res.push({ sq: s, type: "k", val: 100 });
        }
      }
    }
    return res.sort((a, b) => a.val - b.val);
  }

  function worstHangingValue(board, color) {
    const opp = color === "w" ? "b" : "w";
    let worst = 0;
    for (let r = 1; r <= 8; r++) {
      for (let fi = 0; fi < 8; fi++) {
        const sq = FILES[fi] + r;
        const p = board.get(sq);
        if (!p || p.color !== color || p.type === "k") continue;
        const att = getAttackers(board, sq, opp);
        if (!att.length) continue;
        const def = getAttackers(board, sq, color);
        const val = PIECE_VAL[p.type];
        if (!def.length) worst = Math.max(worst, val);
        else if (att[0].val < val) worst = Math.max(worst, val - att[0].val);
      }
    }
    return worst;
  }

  function newlyHangsMaterial(mv, ChessCtor) {
    if (!ChessCtor) return false;
    const before = new ChessCtor(mv.fenBefore);
    const after = new ChessCtor(mv.fenAfter);
    const hB = worstHangingValue(before, mv.color);
    const hA = worstHangingValue(after, mv.color);
    const capVal = mv.captured ? (PIECE_VAL[mv.captured] || 1) : 0;
    return (hA - capVal) >= Math.max(1, hB + 1);
  }

  function getUnsafeNonPawnPieces(board, color) {
    const opp = color === "w" ? "b" : "w";
    const list = [];
    for (let r = 1; r <= 8; r++) {
      for (let fi = 0; fi < 8; fi++) {
        const sq = FILES[fi] + r;
        const p = board.get(sq);
        if (!p || p.color !== color || p.type === "k" || p.type === "p") continue;
        const att = getAttackers(board, sq, opp);
        if (!att.length) continue;
        const def = getAttackers(board, sq, color);
        const val = PIECE_VAL[p.type];
        const lowestAtt = att[0].val;
        const isUnsafe = (!def.length) || (lowestAtt < val) || (att.length > def.length && lowestAtt <= val);
        if (isUnsafe) {
          list.push({ sq, type: p.type, val, lowestAtt, lossIfTaken: def.length ? Math.max(0, val - lowestAtt) : val });
        }
      }
    }
    return list;
  }

  function hasImmediateMateThreat(chessObj) {
    const legal = chessObj.moves({ verbose: true });
    for (const m of legal) {
      chessObj.move(m);
      const isMate = Boolean(chessObj.in_checkmate && chessObj.in_checkmate());
      chessObj.undo();
      if (isMate) return true;
    }
    return false;
  }

  function isProtectedByDangerLevels(mv, sacSq, sacVal, ChessCtor) {
    // Check legal captures of the offered piece by the opponent
    const after = new ChessCtor(mv.fenAfter);
    const oppMoves = after.moves({ verbose: true }).filter((m) => m.to === sacSq);
    if (!oppMoves.length) return true; // not actually legally capturable
    for (const reply of oppMoves) {
      after.move(reply);
      // If capturing lets mover deliver mate in 1, that's a legitimate sacrifice deflection (NOT excluded)
      if (hasImmediateMateThreat(after)) {
        after.undo();
        return false;
      }
      // If opponent's capturing piece itself stays hanging for equal or higher value, check if we still win a piece back
      const oppCapVal = PIECE_VAL[reply.piece] || 1;
      const ourReplies = getAttackers(after, sacSq, mv.color);
      const oppDefs = getAttackers(after, sacSq, reply.color);
      if (ourReplies.length && !oppDefs.length && oppCapVal >= sacVal) {
        after.undo();
        continue;
      }
      after.undo();
      return false;
    }
    return true;
  }

  function isBrilliantSacrifice(mv, ChessCtor) {
    if (!ChessCtor) return false;
    if (mv.piece === "p" || mv.piece === "k" || mv.promotion === "q") return false;
    const before = new ChessCtor(mv.fenBefore);
    const after = new ChessCtor(mv.fenAfter);
    if (after.in_checkmate && after.in_checkmate()) return false;

    const unsafeBefore = getUnsafeNonPawnPieces(before, mv.color);
    const unsafeAfter = getUnsafeNonPawnPieces(after, mv.color);
    if (!unsafeAfter.length) return false;

    const capVal = mv.captured ? (PIECE_VAL[mv.captured] || 1) : 0;
    const movedVal = PIECE_VAL[mv.piece] || 1;
    const opp = mv.color === "w" ? "b" : "w";

    // Candidate offered piece: moved piece on mv.to (or newly exposed piece)
    const beforeSqSet = new Set(unsafeBefore.map((x) => x.sq));
    let bestOffer = null;
    for (const item of unsafeAfter) {
      const isMovedPiece = item.sq === mv.to;
      const isNewlyExposed = !beforeSqSet.has(item.sq);
      if (!isMovedPiece && !isNewlyExposed) continue;
      // Net material offered must be at least 2 pawn points (avoid trivial trades/exchanges)
      const netOffered = (isMovedPiece ? movedVal : item.val) - capVal;
      const att = getAttackers(after, item.sq, opp);
      const def = getAttackers(after, item.sq, mv.color);
      const isCapturedByCheaper = def.length > 0 && att.length > 0 && att[0].val < item.val;
      const isOverloaded = def.length > 0 && att.length > def.length && capVal > 0;
      const netLossIfTaken = (def.length === 0)
        ? item.val
        : (isCapturedByCheaper ? Math.max(item.val - att[0].val, item.val - capVal) : (isOverloaded ? item.val - capVal : 0));
      if (netOffered >= 2 && netLossIfTaken >= 2) {
        // Confirm opponent can actually capture it legally and isn't merely saving a worse piece
        const oppCaptures = after.moves({ verbose: true }).filter((m) => m.to === item.sq);
        if (oppCaptures.length > 0 && !isProtectedByDangerLevels(mv, item.sq, item.val, ChessCtor)) {
          // Ensure we didn't just flee from another doomed piece without giving check
          if (unsafeAfter.length >= unsafeBefore.length || mv.inCheckAfter) {
            bestOffer = item;
            break;
          }
        }
      }
    }
    return Boolean(bestOffer);
  }

  // -------------------------------------------------------------------------
  // 4. Coach Explanations & Arrows
  // -------------------------------------------------------------------------
  function buildCoachComment(mv, cls, bestSan, openingInfo) {
    if (cls === "Book") {
      return openingInfo
        ? `A standard opening move in the ${openingInfo.name} (${openingInfo.eco}).`
        : "A well-known opening theory move.";
    }
    if (mv.isCheckmateAfter) {
      return `Checkmate! ${mv.san} finishes the game on the spot.`;
    }
    if (cls === "Brilliant") {
      return `Amazing piece sacrifice! ${mv.san} offers material for a powerful tactical attack.`;
    }
    if (cls === "Great") {
      return `A crucial move! ${mv.san} was the only move that kept control of the game.`;
    }
    if (cls === "Best") {
      return mv.legalCountBefore === 1
        ? `${mv.san} was the only legal move in this position.`
        : `${mv.san} is the top engine choice here.`;
    }
    if (cls === "Excellent") {
      return bestSan && bestSan !== mv.san
        ? `${mv.san} is a strong move. ${bestSan} was only slightly better.`
        : `${mv.san} is an accurate, solid move.`;
    }
    if (cls === "Good") {
      return bestSan && bestSan !== mv.san
        ? `A playable move, though ${bestSan} was a bit stronger.`
        : "A decent, playable move.";
    }
    if (cls === "Inaccuracy") {
      return bestSan
        ? `${mv.san} slips slightly. ${bestSan} would have kept more pressure.`
        : `${mv.san} gives up a small edge.`;
    }
    if (cls === "Mistake") {
      return bestSan
        ? `That move hurts the position. ${bestSan} was a much better try.`
        : `${mv.san} is a significant mistake.`;
    }
    if (cls === "Miss") {
      return bestSan
        ? `A missed chance! After the opponent's error, ${bestSan} won a big advantage.`
        : `A missed opportunity to punish the opponent's previous move.`;
    }
    return bestSan
      ? `Tough blunder that swings the game sharply. ${bestSan} was needed instead.`
      : `A serious blunder that drops major material or allows a winning attack.`;
  }

  function uciToSan(fen, uci, ChessCtor) {
    if (!uci || uci.length < 4 || !ChessCtor) return null;
    try {
      const c = new ChessCtor(fen);
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
      return m ? m.san : null;
    } catch (_) {
      return null;
    }
  }

  function computeSoundKind(mv) {
    if (mv.isCheckmateAfter || mv.isStalemateAfter || mv.isDrawAfter) return "end";
    if (mv.inCheckAfter) return "check";
    if (mv.promotion) return "promote";
    if (mv.flags && (mv.flags.includes("k") || mv.flags.includes("q"))) return "castle";
    if (mv.captured || (mv.flags && (mv.flags.includes("c") || mv.flags.includes("e")))) return "capture";
    return "move";
  }

  // -------------------------------------------------------------------------
  // 5. Main Report Builder (Evaluates all plies using unified locked spec)
  // -------------------------------------------------------------------------
  function evaluateGameReport(opts) {
    const {
      parsedGame,
      posEvals,
      openingsMap,
      mode = "balanced",
      engineName = "Stockfish 19.0.1 Lite WASM",
      maxMpvUsed = 2,
      ChessCtor,
      ratingModule
    } = opts;

    const ChessFn = ChessCtor || root.Chess;
    const ratingApi = ratingModule || root.CRLRating;
    const moves = parsedGame.moves;
    const phases = computePhases(moves, parsedGame.startFen);

    const counts = {
      w: Object.fromEntries(QUALITY_ORDER.map((c) => [c, 0])),
      b: Object.fromEntries(QUALITY_ORDER.map((c) => [c, 0]))
    };
    const accLosses = { w: [], b: [] };
    const phaseLosses = {
      w: { Opening: [], Middlegame: [], Endgame: [] },
      b: { Opening: [], Middlegame: [], Endgame: [] }
    };

    const whiteWinPercents = [evalBarWinWhite(posEvals[0])];
    const pliesReport = [];

    let prevCls = null;
    let prevLoss = 0;
    let prevMove = null;
    let inBook = Boolean(parsedGame.isStandardStart);
    let currentOpening = null;

    for (let i = 0; i < moves.length; i++) {
      const mv = moves[i];
      const playerElo = mv.color === "w" ? parsedGame.whiteElo : parsedGame.blackElo;
      const k = epScale(playerElo);

      const peB = posEvals[i] || { pvs: [] };
      const peA = posEvals[i + 1] || { pvs: [] };
      const pvsB = (peB.pvs || []).slice(0, maxMpvUsed);
      const pvsA = peA.pvs || [];
      const pv1 = pvsB[0] || null;
      const pv2 = pvsB[1] || null;

      const isTop = Boolean(pv1 && pv1.firstMoveUci === mv.uci);
      const matchedPv = pvsB.find((p) => p.firstMoveUci === mv.uci) || null;

      const epB = epFromWhite(
        pv1 ? pv1.cpWhite : 0,
        pv1 ? pv1.mateWhite : null,
        Boolean(peB.isMateOnBoard),
        peB.winnerColor || null,
        Boolean(peB.isDrawOnBoard),
        mv.color,
        k
      );

      // Single consistent post-move source (terminal -> matched pre-move MultiPV -> next ply pv1)
      let epA;
      let mA;
      if (peA.isMateOnBoard) {
        epA = peA.winnerColor === mv.color ? 1.0 : 0.0;
        mA = peA.winnerColor === mv.color ? 0 : -0.1;
      } else if (peA.isDrawOnBoard) {
        epA = 0.5;
        mA = null;
      } else if (matchedPv) {
        epA = epFromWhite(matchedPv.cpWhite, matchedPv.mateWhite, false, null, false, mv.color, k);
        mA = (matchedPv.mateWhite !== null && matchedPv.mateWhite !== undefined)
          ? (mv.color === "w" ? matchedPv.mateWhite : -matchedPv.mateWhite)
          : null;
      } else {
        const a1 = pvsA[0] || null;
        epA = epFromWhite(a1 ? a1.cpWhite : 0, a1 ? a1.mateWhite : null, false, null, false, mv.color, k);
        mA = (a1 && a1.mateWhite !== null && a1.mateWhite !== undefined)
          ? (mv.color === "w" ? a1.mateWhite : -a1.mateWhite)
          : null;
      }

      const ep2 = pv2 ? epFromWhite(pv2.cpWhite, pv2.mateWhite, false, null, false, mv.color, k) : null;
      const mB = (pv1 && pv1.mateWhite !== null && pv1.mateWhite !== undefined)
        ? (mv.color === "w" ? pv1.mateWhite : -pv1.mateWhite)
        : null;

      // Exact winning & losing mate-distance tie rules
      let isMateTie = false;
      if (mB !== null) {
        if (mB > 0) {
          if (peA.isMateOnBoard && peA.winnerColor === mv.color) isMateTie = true;
          else if (mA !== null && mA > 0 && mA <= mB - 1) isMateTie = true;
        } else if (mB < 0) {
          if (!peA.isMateOnBoard && mA !== null && mA < 0 && Math.abs(mA) >= Math.abs(mB)) isMateTie = true;
        }
      }

      // Equal-eval MultiPV tie-breaker (|cp1 - cp2| <= 5)
      const isPvTie = Boolean(
        matchedPv && pv1 &&
        pv1.cpWhite !== null && pv1.cpWhite !== undefined &&
        matchedPv.cpWhite !== null && matchedPv.cpWhite !== undefined &&
        pv1.mateWhite === null && matchedPv.mateWhite === null &&
        Math.abs(pv1.cpWhite - matchedPv.cpWhite) <= 5
      );

      let epLoss = (isTop || isMateTie || isPvTie) ? 0 : Math.max(0, epB - epA);
      // Slower forced mate downgrades to Excellent (not Best)
      if (!isTop && !isMateTie && mB !== null && mB > 0 && mA !== null && mA > 0 && mA > mB - 1) {
        epLoss = Math.max(epLoss, 0.005);
      }

      // Contiguous opening book lookup with epLoss <= 0.08 soundness guard
      const bookEntry = (inBook && mv.moveNumber <= 12 && openingsMap) ? openingsMap[mv.epdAfter] : null;
      if (inBook && bookEntry && epLoss <= 0.08) {
        currentOpening = { eco: bookEntry[0], name: bookEntry[1] };
      } else {
        inBook = false;
      }

      const isTrivialRecap = Boolean(
        prevMove && prevMove.captured && mv.to === prevMove.to &&
        (PIECE_VAL[mv.piece] || 1) <= (PIECE_VAL[prevMove.piece] || 1)
      );

      const brillEps = (Number.isFinite(playerElo) && playerElo > 0 && playerElo < 1000) ? 0.02 : 0.015;
      const isBrilliantCandidate =
        (isTop || isPvTie || epLoss <= brillEps) &&
        !mv.inCheckBefore &&
        mv.promotion !== "q" &&
        epB >= 0.15 &&
        (epB < 0.90 || (mv.inCheckAfter && mB !== null && mB > 0 && mv.piece === "q")) &&
        epA >= 0.45 &&
        (ep2 === null || ep2 < 0.85);

      const isGreat =
        isTop &&
        mv.legalCountBefore >= 2 &&
        !isTrivialRecap &&
        !mv.inCheckBefore &&
        ep2 !== null &&
        ep2 < 0.85 &&
        epB >= 0.15 && epB <= 0.92 &&
        (
          (epB - ep2 >= 0.10 && ((epB >= 0.70 && ep2 < 0.70) || (epB > 0.30 && ep2 <= 0.30))) ||
          (epB - ep2 >= 0.16)
        );

      const missedMate = mB !== null && mB > 0 &&
        !(peA.isMateOnBoard && peA.winnerColor === mv.color) &&
        !(mA !== null && mA > 0);
      const allowsForcedMate = (mB === null || mB >= 0) &&
        (peA.isMateOnBoard || (mA !== null && mA < 0));
      const collapsesPos = epB >= 0.50 && epA < 0.20;
      const concreteBlunder = !inBook && !isTop && !isMateTie && epLoss > 0.20 &&
        (allowsForcedMate || collapsesPos || newlyHangsMaterial(mv, ChessFn));

      const isMiss = !inBook && !isTop && !isMateTie && !concreteBlunder &&
        Boolean(
          prevCls &&
          (prevCls === "Inaccuracy" || prevCls === "Mistake" || prevCls === "Blunder") &&
          epLoss >= 0.05 &&
          ((epB >= 0.70 && epA < 0.70) || missedMate || (prevLoss >= 0.10 && epLoss >= prevLoss * 0.55))
        );

      let cls;
      if (peA.isMateOnBoard && peA.winnerColor === mv.color) {
        cls = "Best";
      } else if (inBook) {
        cls = "Book";
      } else if (isBrilliantCandidate && isBrilliantSacrifice(mv, ChessFn)) {
        cls = "Brilliant";
      } else if (isGreat) {
        cls = "Great";
      } else if (isTop || mv.legalCountBefore === 1 || isMateTie || isPvTie) {
        cls = "Best";
      } else if (concreteBlunder) {
        cls = "Blunder";
      } else if (isMiss) {
        cls = "Miss";
      } else if (epLoss <= 0.02) {
        cls = "Excellent";
      } else if (epLoss <= 0.05) {
        cls = "Good";
      } else if (epLoss <= 0.10) {
        cls = "Inaccuracy";
      } else if (epLoss <= 0.20) {
        cls = "Mistake";
      } else {
        cls = "Blunder";
      }

      counts[mv.color][cls]++;

      const phase = phases[i];
      if (!inBook && mv.legalCountBefore > 1) {
        const a1 = pvsA[0] || null;
        const wbAcc = accWinFromWhite(
          pv1 ? pv1.cpWhite : 0,
          pv1 ? pv1.mateWhite : null,
          Boolean(peB.isMateOnBoard),
          peB.winnerColor || null,
          Boolean(peB.isDrawOnBoard),
          mv.color
        );
        const waAcc = accWinFromWhite(
          a1 ? a1.cpWhite : 0,
          a1 ? a1.mateWhite : null,
          Boolean(peA.isMateOnBoard),
          peA.winnerColor || null,
          Boolean(peA.isDrawOnBoard),
          mv.color
        );
        const loss = Math.min(Math.max(0, wbAcc - waAcc), 15);
        accLosses[mv.color].push(loss);
        phaseLosses[mv.color][phase].push(loss);
      }

      const bestUci = pv1 ? pv1.firstMoveUci : null;
      const bestSan = bestUci ? uciToSan(mv.fenBefore, bestUci, ChessFn) : null;
      const arrows = [];
      if (bestUci && bestUci !== mv.uci && !inBook && ["Good", "Inaccuracy", "Mistake", "Miss", "Blunder"].includes(cls)) {
        arrows.push({
          from: bestUci.slice(0, 2),
          to: bestUci.slice(2, 4),
          color: "#81b64c",
          isKnight: false
        });
      }
      if (["Brilliant", "Great", "Inaccuracy", "Mistake", "Miss", "Blunder"].includes(cls)) {
        arrows.push({
          from: mv.from,
          to: mv.to,
          color: QUALITY_COLORS[cls] || "#81b64c",
          isKnight: mv.piece === "n"
        });
      }

      whiteWinPercents.push(evalBarWinWhite(peA));

      pliesReport.push({
        ply: mv.ply,
        moveNumber: mv.moveNumber,
        color: mv.color,
        san: mv.san,
        uci: mv.uci,
        from: mv.from,
        to: mv.to,
        piece: mv.piece,
        fenAfter: mv.fenAfter,
        classification: cls,
        phase,
        epBefore: +epB.toFixed(4),
        epAfter: +epA.toFixed(4),
        epLoss: +epLoss.toFixed(4),
        bestUci,
        bestSan,
        depthReached: peB.depthReached || 0,
        partialEval: Boolean(peB.partial || peA.partial),
        scoreDisplay: formatEvalDisplay(peA),
        whiteAhead: isWhiteAhead(peA),
        winWhite: +evalBarWinWhite(peA).toFixed(1),
        coachComment: buildCoachComment(mv, cls, bestSan, currentOpening),
        arrows,
        soundKind: computeSoundKind(mv)
      });

      prevCls = cls;
      prevLoss = epLoss;
      prevMove = mv;
    }

    const buildSide = (color) => {
      const totalMoves = moves.filter((m) => m.color === color).length;
      const computedAcc = computeAccuracyFromLosses(accLosses[color]);
      const accuracy = computedAcc !== null ? computedAcc : 100.0;
      const insufficientMoves = computedAcc === null;
      const result = parsedGame.winner === null
        ? "draw"
        : (parsedGame.winner === color ? "win" : "loss");
      const playerElo = color === "w" ? parsedGame.whiteElo : parsedGame.blackElo;
      const ratingObj = ratingApi
        ? ratingApi.estimateGameRating({
            accuracy,
            counts: counts[color],
            totalMoves,
            playerElo,
            color,
            result
          })
        : { value: null, display: "N/A", mode: "none", note: "" };

      const phaseAcc = {
        Opening: computeAccuracyFromLosses(phaseLosses[color].Opening),
        Middlegame: computeAccuracyFromLosses(phaseLosses[color].Middlegame),
        Endgame: computeAccuracyFromLosses(phaseLosses[color].Endgame)
      };

      return {
        accuracy,
        insufficientMoves,
        counts: counts[color],
        phases: phaseAcc,
        rating: ratingObj.value,
        ratingDisplay: ratingObj.display,
        ratingMode: ratingObj.mode,
        ratingNote: ratingObj.note,
        elo: playerElo,
        totalMoves
      };
    };

    const opening = currentOpening || {
      eco: parsedGame.headers.ECO || "-",
      name: parsedGame.isStandardStart ? "Standard Opening" : "Custom Position"
    };

    return {
      schemaVersion: "crl-v1",
      mode,
      engineName,
      createdAt: Date.now(),
      opening,
      whiteName: parsedGame.whiteName,
      blackName: parsedGame.blackName,
      resultToken: parsedGame.resultToken,
      winner: parsedGame.winner,
      endReason: parsedGame.endReason,
      white: buildSide("w"),
      black: buildSide("b"),
      whiteWinPercents,
      plies: pliesReport
    };
  }

  const CRLClassifier = {
    QUALITY_ORDER,
    epScale,
    epFromWhite,
    accWinFromWhite,
    computeAccuracyFromLosses,
    computePhases,
    evaluateGameReport,
    computeSoundKind,
    isBrilliantSacrifice,
    newlyHangsMaterial,
    formatEvalDisplay,
    evalBarWinWhite
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CRLClassifier };
  } else {
    root.CRLClassifier = CRLClassifier;
  }
})(typeof window !== "undefined" ? window : globalThis);
