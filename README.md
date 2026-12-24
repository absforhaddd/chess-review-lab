# Chess Review Lab

A mobile-first, 100% static PGN-to-Game-Review web app powered by local Stockfish 19.0.1 Lite WebAssembly (`engine/stockfish-19-lite-single.js` and `.wasm`). Designed for Android phones (like the Xiaomi Redmi Note 11, 4 GB RAM) and iPhone Safari, hosted for \$0 on GitHub Pages.

## Key Features
- Correct chessboard square colors in both White-bottom and Black-bottom views (`a1` dark, `h1` light, `a8` light, `h8` dark).
- 1-tap `View as White` and `View as Black` toggle on the Preview screen.
- Calibrated Chess.com-style Accuracy (`corentinjc` Stockfish 19 Lite curve, `k = 0.0015`).
- All 10 move categories: Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, and Blunder (no Tricky).
- Elo-anchored Game Rating (100 to 3500, rounded to nearest 50), plus fallback for unrated PGNs.
- Transposition-safe EPD opening book (`data/openings-epd.json`, 7,918 entries from Lichess CC0 plus common club lines).
- Local-only Stockfish 19 Lite Web Worker (zero external CDNs, `Threads = 1`, `Hash = 16 MB`, `8 MB` on 2 GB RAM devices).
- Fixed-depth modes: Fast (D12), Balanced (D14 default), and Deep (D16) with Cancel, Screen Wake Lock, and tab-suspend pause protection.
- Full cached reports stored in IndexedDB (`crl_v1_` namespace) so large games never hit the 5 MB `localStorage` limit.
- All 7 custom wooden MP3 sound effects wired properly (including castling and promotion).
- Ready for future drop-in merge with Train and Grow (`tg_pending_review_pgn`, `?autoload=1`, `?mode=tg`, and `gameOver` sound alias).

## Easy GitHub Pages Setup (From Your Phone)
1. Create a new public GitHub repository named `chess-review-lab`.
2. Add the auto-unzip workflow file at `.github/workflows/unzip.yml` (included inside this ZIP).
3. Upload `chess-review-lab-v1.zip` to the root of your repo; GitHub Actions will automatically extract all files and delete the ZIP.
4. Go to Settings > Pages > Deploy from branch > `main` > `/ (root)` and save. Your live site opens for \$0 in about 1 minute.

## Credits and Licenses
- Stockfish 19.0.1 Lite WASM: GPL-3.0 (see `engine/LICENSE-GPL3.txt` and `engine/SOURCE.txt`).
- Opening database (`data/openings-epd.json`): CC0 public domain from `lichess-org/chess-openings` plus a small club mainline supplement.
- Rules engine: `js/vendor/chess.js`.
- Wooden chess sounds: `assets/sounds/` (see `assets/sounds/SOURCE.txt`).
