# Game stuff

A playground for making simple games. The user is new to game-making: keep things simple and explain choices in plain language.

## How games are built here
- Plain HTML + JavaScript with `<canvas>`. No frameworks, no build step, no npm unless a game really needs it.
- Each game lives in its own folder: `games/<slug>/index.html` (plus `game.js` / assets if it grows).
- Every game: works with keyboard (and touch/mouse where easy), has a start screen, a score, a game-over + restart, and pauses cleanly.
- After adding a game, add a card for it to the arcade page `index.html` at the top level.
- Copy `games/_template/` to start a new game.

## App mode (PWA)
- The arcade installs to an iPhone home screen and works offline: `manifest.webmanifest`, `sw.js` (service worker, network-first), `pwa.js` (registers it + adds the "◀ Arcade" button in games), `icons/` (made by `python3 tools/make-icons.py`).
- Every page keeps the PWA `<head>` tags from the template (manifest, apple-touch-icon, `pwa.js`).
- When adding a game, also add its folder to `PRECACHE` in `sw.js` and bump `CACHE` (e.g. `arcade-v2`).

## Publishing
- Live site: https://grantgoodson2000-sketch.github.io/arcade/ (GitHub Pages from `main`, repo `grantgoodson2000-sketch/arcade`, public).
- To publish changes: commit and `git push`; Pages updates in about a minute.

## Running
- Preview with the `arcade` server in `.claude/launch.json` (serves this folder on http://localhost:8000).
- Check new games in the browser pane yourself (play a few seconds, check the console for errors) before handing them over.

## Originality
- Make original games or games in a genre (platformer, snake-like, breakout-like). Don't recreate a specific existing game's name, characters, art or levels.
