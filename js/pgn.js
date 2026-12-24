/**
 * Chess Review Lab - Robust PGN Parser
 * Handles Chess.com copy-pastes EVEN when there is no blank line between headers and move 1.
 * Always reads turn color and move number from the actual FEN (safe for custom Black-to-move FENs).
 */
(function (root) {
  "use strict";

  const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

  function toEpd3(fen) {
    return String(fen || START_FEN).trim().split(/\s+/).slice(0, 3).join(" ");
  }

  function stableHash(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  }

  function parseElo(val) {
    if (!val) return null;
    const s = String(val).trim();
    if (!/^\d{3,4}$/.test(s)) return null;
    const n = parseInt(s, 10);
    return (Number.isFinite(n) && n >= 100 && n <= 3800) ? n : null;
  }

  function stripCommentsAndVariations(bodyText) {
    let text = bodyText.replace(/;[^\n]*/g, " ");
    // Strip brace comments {...} including %clk annotations
    text = text.replace(/\{[^}]*\}/g, " ");
    // Strip nested (...) variations safely
    let out = "";
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === "(") depth++;
      else if (ch === ")") { if (depth > 0) depth--; }
      else if (depth === 0) out += ch;
    }
    return out;
  }

  function detectEndReason(resultToken, terminationHeader, finalChess) {
    if (finalChess.in_checkmate && finalChess.in_checkmate()) return "checkmate";
    if (finalChess.in_stalemate && finalChess.in_stalemate()) return "stalemate";
    if (finalChess.in_draw && finalChess.in_draw()) return "draw";
    if (resultToken === "1/2-1/2") return "draw";
    const term = String(terminationHeader || "").toLowerCase();
    if (resultToken === "1-0" || resultToken === "0-1") {
      if (term.includes("time")) return "timeout";
      if (term.includes("resign") || term.includes("abandon") || term.includes("forfeit")) return "resign";
      return "resign";
    }
    return "ongoing";
  }

  function parsePgnRobust(rawInput, ChessCtor) {
    const ChessFn = ChessCtor || root.Chess;
    if (!ChessFn) {
      return { error: "Chess rules library did not load. Please refresh the page." };
    }
    if (!rawInput || typeof rawInput !== "string" || !rawInput.trim()) {
      return { error: "Please paste a chess game PGN first." };
    }

    let normalized = rawInput
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2018\u2019]/g, "'")
      .trim();

    // Extract headers even if there is NO blank line between headers and moves
    const headers = {};
    const headerRegex = /^\s*\[([A-Za-z0-9_]+)\s+"([^"]*)"\]\s*/;
    let remaining = normalized;
    while (true) {
      const m = remaining.match(headerRegex);
      if (!m) break;
      headers[m[1]] = m[2].trim();
      remaining = remaining.slice(m[0].length);
    }

    // Also capture any inline header accidentally left at the start of a line before move 1
    let body = remaining;
    if (!body.trim()) {
      return { error: "This PGN only has game tags and no moves yet." };
    }

    // Normalize castling zeroes and extract trailing result token if present
    body = stripCommentsAndVariations(body)
      .replace(/\b0-0-0\b/g, "O-O-O")
      .replace(/\b0-0\b/g, "O-O")
      .replace(/\$\d+/g, " ");

    let bodyResult = null;
    const resMatch = body.match(/(1-0|0-1|1\/2-1\/2|\*)\s*$/);
    if (resMatch) {
      bodyResult = resMatch[1];
    }

    // Split into clean SAN tokens
    const rawTokens = body
      .replace(/\d+\.+\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter((t) => t && !/^\.{1,3}$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));

    if (!rawTokens.length) {
      return { error: "No chess moves were found in that PGN text." };
    }

    const isCustomStart = headers.SetUp === "1" && Boolean(headers.FEN);
    const startFen = isCustomStart ? headers.FEN.trim() : START_FEN;

    let chess;
    try {
      chess = new ChessFn(startFen);
      // Verify FEN loaded correctly when custom
      if (isCustomStart && typeof chess.validate_fen === "function") {
        const v = chess.validate_fen(startFen);
        if (!v.valid) {
          return { error: "The custom starting FEN in this PGN is not valid: " + (v.error || "check board layout.") };
        }
      }
    } catch (_) {
      return { error: "Could not read the starting position FEN in this PGN." };
    }

    const actualStartFen = chess.fen();
    const moves = [];
    for (let i = 0; i < rawTokens.length; i++) {
      const tok = rawTokens[i];
      const cleaned = tok.replace(/[!?]+$/g, "");
      if (!cleaned) continue;

      const fenBefore = chess.fen();
      const partsBefore = fenBefore.split(" ");
      const color = partsBefore[1] === "b" ? "b" : "w";
      const moveNumber = parseInt(partsBefore[5], 10) || (Math.floor(i / 2) + 1);
      const legalBefore = chess.moves({ verbose: true });
      const inCheckBefore = Boolean(chess.in_check && chess.in_check());

      let mv = chess.move(cleaned, { sloppy: true });
      if (!mv) {
        // Secondary fallback stripping trailing +/# symbols
        const bare = cleaned.replace(/[+#]+$/g, "");
        mv = chess.move(bare, { sloppy: true });
      }
      if (!mv) {
        return {
          error: `Could not read move "${tok}" (around move ${moveNumber}). Please check that the full PGN was copied.`
        };
      }

      const fenAfter = chess.fen();
      moves.push({
        ply: moves.length + 1,
        moveNumber,
        color,
        san: mv.san,
        uci: mv.from + mv.to + (mv.promotion || ""),
        from: mv.from,
        to: mv.to,
        piece: mv.piece,
        captured: mv.captured || null,
        promotion: mv.promotion || null,
        flags: mv.flags || "",
        fenBefore,
        fenAfter,
        epdBefore: toEpd3(fenBefore),
        epdAfter: toEpd3(fenAfter),
        legalCountBefore: legalBefore.length,
        inCheckBefore,
        inCheckAfter: Boolean(chess.in_check && chess.in_check()),
        isCheckmateAfter: Boolean(chess.in_checkmate && chess.in_checkmate()),
        isStalemateAfter: Boolean(chess.in_stalemate && chess.in_stalemate()),
        isDrawAfter: Boolean(chess.in_draw && chess.in_draw())
      });
    }

    if (!moves.length) {
      return { error: "No valid moves were found in that PGN." };
    }

    let resultToken = headers.Result || bodyResult || "*";
    const lastMove = moves[moves.length - 1];
    if (lastMove.isCheckmateAfter) {
      resultToken = lastMove.color === "w" ? "1-0" : "0-1";
    } else if (lastMove.isStalemateAfter || lastMove.isDrawAfter) {
      resultToken = "1/2-1/2";
    }

    const winner = resultToken === "1-0" ? "w" : (resultToken === "0-1" ? "b" : null);
    const endReason = detectEndReason(resultToken, headers.Termination, chess);
    const whiteName = headers.White || "White";
    const blackName = headers.Black || "Black";
    const whiteElo = parseElo(headers.WhiteElo);
    const blackElo = parseElo(headers.BlackElo);
    const isStandardStart = toEpd3(actualStartFen) === toEpd3(START_FEN);

    const hashInput = [
      actualStartFen,
      whiteElo ?? "",
      blackElo ?? "",
      resultToken,
      moves.map((m) => m.uci).join(",")
    ].join("|");

    return {
      headers,
      startFen: actualStartFen,
      isStandardStart,
      whiteName,
      blackName,
      whiteElo,
      blackElo,
      resultToken,
      winner,
      endReason,
      moves,
      finalFen: lastMove.fenAfter,
      hash: stableHash(hashInput),
      error: null
    };
  }

  const CRLPgn = {
    START_FEN,
    toEpd3,
    parsePgnRobust
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CRLPgn };
  } else {
    root.CRLPgn = CRLPgn;
  }
})(typeof window !== "undefined" ? window : globalThis);
