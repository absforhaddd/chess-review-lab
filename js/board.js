/**
 * Chess Review Lab - Board Renderer, Parity Helper, Arrows, Eval Bar, and Eval Graph
 * CRITICAL FIX: (fileCode + rank) % 2 === 0 paints a1 dark, h1 light, a8 light, h8 dark.
 */
(function (root) {
  "use strict";

  const PIECE_SCORE = { P: 1, N: 3, B: 3, R: 5, Q: 9 };
  const START_COUNTS = { P: 8, N: 2, B: 2, R: 2, Q: 1 };

  function isLightSquare(file, rank) {
    const fileCode = String(file).toLowerCase().charCodeAt(0) - 97;
    return (fileCode + Number(rank)) % 2 === 0;
  }

  function fenToBoardMap(fen) {
    const map = {};
    const rows = String(fen || "").split(" ")[0].split("/");
    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
    for (let r = 0; r < 8; r++) {
      let fIdx = 0;
      const rankNum = 8 - r;
      for (const ch of rows[r] || "") {
        if (/\d/.test(ch)) {
          fIdx += parseInt(ch, 10);
        } else {
          const sq = files[fIdx] + rankNum;
          const color = ch === ch.toUpperCase() ? "w" : "b";
          map[sq] = color + ch.toUpperCase();
          fIdx++;
        }
      }
    }
    return map;
  }

  function findKingSquare(boardMap, colorPrefix) {
    const target = colorPrefix + "K";
    for (const sq of Object.keys(boardMap)) {
      if (boardMap[sq] === target) return sq;
    }
    return null;
  }

  function getCapturedAndMaterial(fen) {
    const map = fenToBoardMap(fen);
    const present = { w: { P: 0, N: 0, B: 0, R: 0, Q: 0 }, b: { P: 0, N: 0, B: 0, R: 0, Q: 0 } };
    let wMat = 0;
    let bMat = 0;
    for (const pk of Object.values(map)) {
      const c = pk[0];
      const t = pk[1];
      if (t !== "K" && present[c][t] !== undefined) {
        present[c][t]++;
        if (c === "w") wMat += PIECE_SCORE[t] || 0;
        else bMat += PIECE_SCORE[t] || 0;
      }
    }
    const order = ["P", "N", "B", "R", "Q"];
    const capturedByWhite = [];
    const capturedByBlack = [];
    for (const t of order) {
      const missingB = Math.max(0, START_COUNTS[t] - present.b[t]);
      for (let i = 0; i < missingB; i++) capturedByWhite.push("b" + t);
      const missingW = Math.max(0, START_COUNTS[t] - present.w[t]);
      for (let i = 0; i < missingW; i++) capturedByBlack.push("w" + t);
    }
    return {
      capturedByWhite,
      capturedByBlack,
      whiteAdvantage: Math.max(0, wMat - bMat),
      blackAdvantage: Math.max(0, bMat - wMat)
    };
  }

  function renderBoardPosition(container, fen, flipped, opts) {
    const el = typeof container === "string" ? document.getElementById(container) : container;
    if (!el) return;
    const o = opts || {};
    const pieceSvgs = o.pieceSvgs || root.PIECE_SVGS || {};
    const boardMap = fenToBoardMap(fen);
    const files = flipped ? ["h", "g", "f", "e", "d", "c", "b", "a"] : ["a", "b", "c", "d", "e", "f", "g", "h"];
    const ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];

    let html = "";
    for (let rIdx = 0; rIdx < 8; rIdx++) {
      const rank = ranks[rIdx];
      for (let fIdx = 0; fIdx < 8; fIdx++) {
        const file = files[fIdx];
        const sq = file + rank;
        const isLight = isLightSquare(file, rank);
        const baseClass = isLight ? "sq sq-light" : "sq sq-dark";

        const isHighlighted = (sq === o.fromSq || sq === o.toSq) && o.tintRgba;
        const tintStyle = isHighlighted ? ` style="background-image: linear-gradient(${o.tintRgba}, ${o.tintRgba});"` : "";

        const showRank = fIdx === 0;
        const showFile = rIdx === 7;
        const pieceKey = boardMap[sq];

        let cornerHtml = "";
        if (o.badgeSpec && o.badgeSpec.sq === sq) {
          cornerHtml = `<div class="corner-badge" style="background-color:${o.badgeSpec.color}">${o.badgeSpec.svg}</div>`;
        }
        if (o.endBadges && o.endBadges[sq]) {
          const eb = o.endBadges[sq];
          cornerHtml = `<div class="corner-badge" style="background-color:${eb.bg}" title="${eb.title}">${eb.svg}</div>`;
        }

        const animAttr = (o.animSpec && o.animSpec.to === sq) ? ` data-anim-piece="1"` : "";
        html += `<div class="${baseClass}" data-sq="${sq}"${tintStyle}>` +
          (showRank ? `<span class="sq-coord-rank">${rank}</span>` : "") +
          (showFile ? `<span class="sq-coord-file">${file}</span>` : "") +
          (pieceKey && pieceSvgs[pieceKey] ? `<div class="piece-layer"${animAttr}>${pieceSvgs[pieceKey]}</div>` : "") +
          cornerHtml +
          `</div>`;
      }
    }
    el.innerHTML = html;

    if (o.animSpec && o.animSpec.from && o.animSpec.to && typeof requestAnimationFrame === "function") {
      const pieceEl = el.querySelector("[data-anim-piece='1']");
      const fromEl = el.querySelector(`[data-sq="${o.animSpec.from}"]`);
      const toEl = el.querySelector(`[data-sq="${o.animSpec.to}"]`);
      if (pieceEl && fromEl && toEl) {
        const r1 = fromEl.getBoundingClientRect();
        const r2 = toEl.getBoundingClientRect();
        const dx = r1.left - r2.left;
        const dy = r1.top - r2.top;
        pieceEl.style.transition = "none";
        pieceEl.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            pieceEl.style.transition = "transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)";
            pieceEl.style.transform = "translate3d(0, 0, 0)";
          });
        });
      }
    }
  }

  function sqToSvgCoords(sq, flipped) {
    const f = sq.charCodeAt(0) - 97;
    const r = parseInt(sq[1], 10) - 1;
    const col = flipped ? 7 - f : f;
    const row = flipped ? r : 7 - r;
    return { x: col * 100 + 50, y: row * 100 + 50 };
  }

  function renderTacticalArrows(svgEl, arrows, flipped, showArrows) {
    const svg = typeof svgEl === "string" ? document.getElementById(svgEl) : svgEl;
    if (!svg) return;
    if (!showArrows || !arrows || !arrows.length) {
      svg.innerHTML = "";
      return;
    }

    let defs = "";
    let paths = "";
    arrows.forEach((arr, idx) => {
      const p1 = sqToSvgCoords(arr.from, flipped);
      const p2 = sqToSvgCoords(arr.to, flipped);
      const markerId = `crl-arrow-${idx}`;
      defs += `<marker id="${markerId}" markerWidth="4.2" markerHeight="4.2" refX="2.5" refY="2.1" orient="auto"><polygon points="0 0, 4.2 2.1, 0 4.2" fill="${arr.color}" opacity="0.92"/></marker>`;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) return;

      const shrink = 22;
      const isKnight = arr.isKnight || (Math.abs(dx) > 50 && Math.abs(dy) > 50 && Math.abs(dx) !== Math.abs(dy));
      if (isKnight) {
        const elbowX = Math.abs(dy) > Math.abs(dx) ? p1.x : p2.x;
        const elbowY = Math.abs(dy) > Math.abs(dx) ? p2.y : p1.y;
        const segDx = p2.x - elbowX;
        const segDy = p2.y - elbowY;
        const segLen = Math.hypot(segDx, segDy) || 1;
        const endX = p2.x - (segDx / segLen) * shrink;
        const endY = p2.y - (segDy / segLen) * shrink;
        paths += `<polyline points="${p1.x},${p1.y} ${elbowX},${elbowY} ${endX.toFixed(1)},${endY.toFixed(1)}" fill="none" stroke="${arr.color}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" opacity="0.86" marker-end="url(#${markerId})"/>`;
      } else {
        const endX = p2.x - (dx / dist) * shrink;
        const endY = p2.y - (dy / dist) * shrink;
        paths += `<line x1="${p1.x}" y1="${p1.y}" x2="${endX.toFixed(1)}" y2="${endY.toFixed(1)}" stroke="${arr.color}" stroke-width="18" stroke-linecap="round" opacity="0.86" marker-end="url(#${markerId})"/>`;
      }
    });
    svg.innerHTML = `<defs>${defs}</defs>${paths}`;
  }

  function renderEvaluationGraph(svgEl, report, qualityMeta) {
    const svg = typeof svgEl === "string" ? document.getElementById(svgEl) : svgEl;
    if (!svg || !report) return;
    const wins = report.whiteWinPercents || [50];
    const W = 360;
    const H = 96;
    const n = Math.max(1, wins.length - 1);

    const points = wins.map((wPct, idx) => ({
      x: (idx / n) * W,
      y: H - (wPct / 100.0) * (H - 12) - 6,
      ply: idx
    }));
    const polyCoords = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const areaCoords = `0,${H} ${polyCoords} ${W},${H}`;

    let dots = "";
    const meta = qualityMeta || root.QUALITY_META || {};
    for (const p of report.plies || []) {
      if (["Brilliant", "Great", "Mistake", "Miss", "Blunder"].includes(p.classification)) {
        const pt = points[p.ply];
        if (pt && meta[p.classification]) {
          dots += `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="4.2" fill="${meta[p.classification].color}" stroke="#1f1e1b" stroke-width="1.2"/>`;
        }
      }
    }

    svg.innerHTML =
      `<rect x="0" y="0" width="${W}" height="${H}" fill="#383633"/>` +
      `<polygon points="${areaCoords}" fill="#ebecd0"/>` +
      `<line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#8b8985" stroke-width="1" stroke-dasharray="3,3" opacity="0.65"/>` +
      `<polyline fill="none" stroke="#ffffff" stroke-width="2" points="${polyCoords}"/>` +
      dots;
  }

  function updateEvalBar(outerEl, whiteFillEl, winWhitePct, flipped, visible) {
    if (!outerEl || !whiteFillEl) return;
    outerEl.style.display = visible ? "flex" : "none";
    const pct = Math.max(4, Math.min(96, Number.isFinite(winWhitePct) ? winWhitePct : 50));
    // GPU-composited scaleY transform instead of layout-thrashing height changes
    whiteFillEl.style.transformOrigin = flipped ? "top center" : "bottom center";
    whiteFillEl.style.transform = `scaleY(${(pct / 100).toFixed(4)})`;
  }

  const CRLBoard = {
    isLightSquare,
    fenToBoardMap,
    findKingSquare,
    getCapturedAndMaterial,
    renderBoardPosition,
    renderTacticalArrows,
    renderEvaluationGraph,
    updateEvalBar
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CRLBoard };
  } else {
    root.CRLBoard = CRLBoard;
  }
})(typeof window !== "undefined" ? window : globalThis);
