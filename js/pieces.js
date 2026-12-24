/**
 * Chess Review Lab - Neo-Staunton Vector Pieces, Coach Avatar, Crown, and 10 Quality Badges
 * Zero external requests. Zero Tricky category (10 categories strictly).
 */
(function (root) {
  "use strict";

  const PIECE_SVGS = {
    wP: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#fff" stroke="#1f1e1b" stroke-width="2" stroke-linecap="round"/></svg>`,
    wN: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#1f1e1b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" fill="#fff"/><path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" fill="#fff"/><circle cx="15.5" cy="14.5" r="1" fill="#1f1e1b"/></g></svg>`,
    wB: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#1f1e1b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><g fill="#fff" stroke-linecap="butt"><path d="M 9,36 C 12.39,35.03 19.11,36.43 22.5,34 C 25.89,36.43 32.61,35.03 36,36 C 36,36 37.65,36.54 39,38 C 38.32,38.97 37.35,38.99 36,38.5 C 32.61,37.53 25.89,38.96 22.5,37.5 C 19.11,38.96 12.39,37.53 9,38.5 C 7.646,38.99 6.677,38.97 6,38 C 7.354,36.06 9,36 9,36 z"/><path d="M 15,32 C 17.5,34.5 27.5,34.5 30,32 C 30.5,30.5 30,30 30,30 C 30,27.5 27.5,26 27.5,26 C 33,24.5 33.5,14.5 22.5,10.5 C 11.5,14.5 12,24.5 17.5,26 C 17.5,26 15,27.5 15,30 C 15,30 14.5,30.5 15,32 z"/><circle cx="22.5" cy="8" r="2.2"/></g><path d="M 17.5,26 L 27.5,26 M 15,30 L 30,30 M 22.5,15.5 L 22.5,20.5 M 20,18 L 25,18"/></g></svg>`,
    wR: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><g fill="#fff" fill-rule="evenodd" stroke="#1f1e1b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M 9,39 L 36,39 L 36,36 L 9,36 L 9,39 z"/><path d="M 12,36 L 12,32 L 33,32 L 33,36 L 12,36 z"/><path d="M 11,14 L 11,9 L 15,9 L 15,11 L 20,11 L 20,9 L 25,9 L 25,11 L 30,11 L 30,9 L 34,9 L 34,14"/><path d="M 34,14 L 31,17 L 14,17 L 11,14"/><path d="M 31,17 L 31,29.5 L 14,29.5 L 14,17"/><path d="M 31,29.5 L 32.5,32 L 12.5,32 L 14,29.5"/></g></svg>`,
    wQ: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><g fill="#fff" fill-rule="evenodd" stroke="#1f1e1b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M 9,26 C 17.5,24.5 30,24.5 36,26 L 38.5,13.5 L 31,25 L 30.7,10.9 L 25.5,24.5 L 22.5,10 L 19.5,24.5 L 14.3,10.9 L 14,25 L 6.5,13.5 L 9,26 z"/><path d="M 9,26 C 9,28 10.5,28 11.5,30 C 12.5,31.5 12.5,31 12,33.5 C 10.5,34.5 11,36 11,36 C 9.5,37.5 11,38.5 11,38.5 C 17.5,39.5 27.5,39.5 34,38.5 C 34,38.5 35.5,37.5 34,36 C 34,36 34.5,34.5 33,33.5 C 32.5,31 32.5,31.5 33.5,30 C 34.5,28 36,28 36,26 C 27.5,24.5 17.5,24.5 9,26 z"/><circle cx="6" cy="12" r="1.8"/><circle cx="14" cy="9" r="1.8"/><circle cx="22.5" cy="8" r="1.8"/><circle cx="31" cy="9" r="1.8"/><circle cx="39" cy="12" r="1.8"/></g></svg>`,
    wK: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#1f1e1b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M 22.5,11.63 L 22.5,6 M 20,8 L 25,8"/><path d="M 22.5,25 C 22.5,25 27,17.5 25.5,14.5 C 25.5,14.5 24.5,12 22.5,12 C 20.5,12 19.5,14.5 19.5,14.5 C 18,17.5 22.5,25 22.5,25" fill="#fff"/><path d="M 11.5,37 C 17,40.5 27,40.5 32.5,37 L 32.5,30 C 32.5,30 41.5,25.5 38.5,19.5 C 34.5,13 25,16 22.5,23.5 L 22.5,27 L 22.5,23.5 C 19,16 9.5,13 6.5,19.5 C 3.5,25.5 11.5,29.5 11.5,29.5 L 11.5,37 z" fill="#fff"/><path d="M 11.5,30 C 17,27 27,27 32.5,30 M 11.5,33.5 C 17,30.5 27,30.5 32.5,33.5"/></g></svg>`,
    bP: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#2b2926" stroke="#141311" stroke-width="2" stroke-linecap="round"/></svg>`,
    bN: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#141311" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" fill="#2b2926"/><path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" fill="#2b2926"/><circle cx="15.5" cy="14.5" r="1" fill="#e2e1dd" stroke="none"/></g></svg>`,
    bB: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#141311" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><g fill="#2b2926" stroke-linecap="butt"><path d="M 9,36 C 12.39,35.03 19.11,36.43 22.5,34 C 25.89,36.43 32.61,35.03 36,36 C 36,36 37.65,36.54 39,38 C 38.32,38.97 37.35,38.99 36,38.5 C 32.61,37.53 25.89,38.96 22.5,37.5 C 19.11,38.96 12.39,37.53 9,38.5 C 7.646,38.99 6.677,38.97 6,38 C 7.354,36.06 9,36 9,36 z"/><path d="M 15,32 C 17.5,34.5 27.5,34.5 30,32 C 30.5,30.5 30,30 30,30 C 30,27.5 27.5,26 27.5,26 C 33,24.5 33.5,14.5 22.5,10.5 C 11.5,14.5 12,24.5 17.5,26 C 17.5,26 15,27.5 15,30 C 15,30 14.5,30.5 15,32 z"/><circle cx="22.5" cy="8" r="2.2"/></g><path d="M 17.5,26 L 27.5,26 M 15,30 L 30,30 M 22.5,15.5 L 22.5,20.5 M 20,18 L 25,18" stroke="#c3c2be" stroke-width="1.5"/></g></svg>`,
    bR: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><g fill="#2b2926" fill-rule="evenodd" stroke="#141311" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M 9,39 L 36,39 L 36,36 L 9,36 L 9,39 z"/><path d="M 12,36 L 12,32 L 33,32 L 33,36 L 12,36 z"/><path d="M 11,14 L 11,9 L 15,9 L 15,11 L 20,11 L 20,9 L 25,9 L 25,11 L 30,11 L 30,9 L 34,9 L 34,14"/><path d="M 34,14 L 31,17 L 14,17 L 11,14"/><path d="M 31,17 L 31,29.5 L 14,29.5 L 14,17"/><path d="M 31,29.5 L 32.5,32 L 12.5,32 L 14,29.5"/><path d="M 14,17 L 31,17 M 14,29.5 L 31,29.5" stroke="#c3c2be" stroke-width="1.2"/></g></svg>`,
    bQ: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><g fill="#2b2926" fill-rule="evenodd" stroke="#141311" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M 9,26 C 17.5,24.5 30,24.5 36,26 L 38.5,13.5 L 31,25 L 30.7,10.9 L 25.5,24.5 L 22.5,10 L 19.5,24.5 L 14.3,10.9 L 14,25 L 6.5,13.5 L 9,26 z"/><path d="M 9,26 C 9,28 10.5,28 11.5,30 C 12.5,31.5 12.5,31 12,33.5 C 10.5,34.5 11,36 11,36 C 9.5,37.5 11,38.5 11,38.5 C 17.5,39.5 27.5,39.5 34,38.5 C 34,38.5 35.5,37.5 34,36 C 34,36 34.5,34.5 33,33.5 C 32.5,31 32.5,31.5 33.5,30 C 34.5,28 36,28 36,26 C 27.5,24.5 17.5,24.5 9,26 z"/><circle cx="6" cy="12" r="1.8"/><circle cx="14" cy="9" r="1.8"/><circle cx="22.5" cy="8" r="1.8"/><circle cx="31" cy="9" r="1.8"/><circle cx="39" cy="12" r="1.8"/><path d="M 11.5,30 C 18,28.5 27,28.5 33.5,30" stroke="#c3c2be" stroke-width="1.3"/></g></svg>`,
    bK: `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true"><g fill="none" fill-rule="evenodd" stroke="#141311" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M 22.5,11.63 L 22.5,6 M 20,8 L 25,8"/><path d="M 22.5,25 C 22.5,25 27,17.5 25.5,14.5 C 25.5,14.5 24.5,12 22.5,12 C 20.5,12 19.5,14.5 19.5,14.5 C 18,17.5 22.5,25 22.5,25" fill="#2b2926"/><path d="M 11.5,37 C 17,40.5 27,40.5 32.5,37 L 32.5,30 C 32.5,30 41.5,25.5 38.5,19.5 C 34.5,13 25,16 22.5,23.5 L 22.5,27 L 22.5,23.5 C 19,16 9.5,13 6.5,19.5 C 3.5,25.5 11.5,29.5 11.5,29.5 L 11.5,37 z" fill="#2b2926"/><path d="M 11.5,30 C 17,27 27,27 32.5,30 M 11.5,33.5 C 17,30.5 27,30.5 32.5,33.5" stroke="#c3c2be" stroke-width="1.3"/></g></svg>`
  };

  const COACH_AVATAR_SVG = `<svg viewBox="0 0 64 64" class="full-svg" aria-hidden="true"><rect width="64" height="64" fill="#302e2b"/><path d="M12 64 C12 46 52 46 52 64 Z" fill="#253b52"/><circle cx="32" cy="26" r="13" fill="#e6b89c"/><path d="M19 22 C19 11 45 11 45 22 C45 17 39 14 32 14 C25 14 19 17 19 22 Z" fill="#523628"/><circle cx="27.5" cy="25.5" r="1.6" fill="#2b2926"/><circle cx="36.5" cy="25.5" r="1.6" fill="#2b2926"/><path d="M27 32 Q32 35.5 37 32" stroke="#8d553e" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="32" cy="56" r="3" fill="#81b64c"/></svg>`;

  const WINNER_CROWN_SVG = `<svg viewBox="0 0 24 18" class="crown-svg" aria-hidden="true"><path d="M2 15L4 5L9 10L12 3L15 10L20 5L22 15H2Z" fill="#f7c631" stroke="#b58910" stroke-width="1.5" stroke-linejoin="round"/></svg>`;

  const QUALITY_ORDER = [
    "Brilliant", "Great", "Best", "Excellent", "Good",
    "Book", "Inaccuracy", "Mistake", "Miss", "Blunder"
  ];

  const QUALITY_META = {
    Brilliant: {
      label: "Brilliant",
      color: "#1baca6",
      tint: "rgba(27, 172, 166, 0.44)",
      svg: `<span class="badge-glyph badge-tight">!!</span>`
    },
    Great: {
      label: "Great",
      color: "#5c8bb0",
      tint: "rgba(92, 139, 176, 0.44)",
      svg: `<span class="badge-glyph">!</span>`
    },
    Best: {
      label: "Best",
      color: "#81b64c",
      tint: "rgba(129, 182, 76, 0.40)",
      svg: `<svg viewBox="0 0 20 20" class="badge-icon" aria-hidden="true"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>`
    },
    Excellent: {
      label: "Excellent",
      color: "#81b64c",
      tint: "rgba(129, 182, 76, 0.34)",
      svg: `<svg viewBox="0 0 20 20" class="badge-icon badge-icon-sm" aria-hidden="true"><path d="M2 10.5a1.5 1.5 0 113 0v6a1.5 1.5 0 11-3 0v-6zM6 10.333v5.43a2 2 0 001.106 1.79l.05.025A4 4 0 008.943 18h5.416a2 2 0 001.962-1.608l1.2-6A2 2 0 0015.56 8H12V4a2 2 0 00-2-2 1 1 0 00-1 1v.667a4 4 0 01-.8 2.4L6.8 7.933a4 4 0 00-.8 2.4z"/></svg>`
    },
    Good: {
      label: "Good",
      color: "#95b776",
      tint: "rgba(149, 183, 118, 0.34)",
      svg: `<svg viewBox="0 0 20 20" class="badge-icon" aria-hidden="true"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>`
    },
    Book: {
      label: "Book",
      color: "#a88865",
      tint: "rgba(168, 136, 101, 0.36)",
      svg: `<svg viewBox="0 0 20 20" class="badge-icon" aria-hidden="true"><path d="M9 4.804A7.968 7.968 0 005.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 015.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0114.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0014.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 11-2 0V4.804z"/></svg>`
    },
    Inaccuracy: {
      label: "Inaccuracy",
      color: "#f7c631",
      tint: "rgba(247, 198, 49, 0.42)",
      svg: `<span class="badge-glyph badge-dark badge-tight">?!</span>`
    },
    Mistake: {
      label: "Mistake",
      color: "#ffa459",
      tint: "rgba(255, 164, 89, 0.44)",
      svg: `<span class="badge-glyph">?</span>`
    },
    Miss: {
      label: "Miss",
      color: "#ff6b5b",
      tint: "rgba(255, 107, 91, 0.44)",
      svg: `<svg viewBox="0 0 20 20" class="badge-icon badge-icon-sm" aria-hidden="true"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/></svg>`
    },
    Blunder: {
      label: "Blunder",
      color: "#fa412d",
      tint: "rgba(250, 65, 45, 0.48)",
      svg: `<span class="badge-glyph badge-tight">??</span>`
    }
  };

  const api = {
    PIECE_SVGS,
    COACH_AVATAR_SVG,
    WINNER_CROWN_SVG,
    QUALITY_ORDER,
    QUALITY_META
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.CRLAssets = api;
    root.PIECE_SVGS = PIECE_SVGS;
    root.QUALITY_ORDER = QUALITY_ORDER;
    root.QUALITY_META = QUALITY_META;
  }
})(typeof window !== "undefined" ? window : globalThis);
