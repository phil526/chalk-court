# Chalk Court

An original 3-on-3 pixel-art arcade basketball game. Play it at **https://phil526.github.io/chalk-court/**.

## On an iPad
Open the link in Safari, tap **Share › Add to Home Screen**. It then opens full screen from its own icon and keeps working offline once it has loaded.

## What's here
- `index.html`, `icon-*.png`, `manifest.webmanifest`, `sw.js`: the playable game served by GitHub Pages (built output, one self-contained HTML file).
- `source/game`: TypeScript source (`src/`), drawn assets (`assets/`), `build.mjs`, HTML template, `bot-test.js` balance test.
- `source/art`: Python/Pillow scripts that draw every character, animation and court.

## Build
```
cd source/game
npm install
node build.mjs          # writes dist/chalk-court.html and dist/web/
cp -r dist/web/. ../../  # update the Pages copy at the repo root
```
Bump `VERSION` in `source/game/web-static/sw.js` with each release so home-screen copies pick up the update.

Redraw art (from `source/art`): `python3 buildgame.py ../game/assets`, `python3 crowd.py ../game/assets`, `python3 stages2.py ../game/assets`.
