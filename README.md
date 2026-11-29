# Chalk Court

An original 3-on-3 pixel-art arcade basketball game. Play it at **https://phil526.github.io/chalk-court/**.

## On an iPad
Open the link in Safari, tap **Share › Add to Home Screen**. It then opens full screen from its own icon and keeps working offline once it has loaded.

Touch controls: put your left thumb anywhere on the left side and the stick appears under it (push to the edge for turbo). On the right, press near a button and it counts; in open space, tap to pass (tap a teammate to pass to them) or flick up to shoot. Hold STEAL to keep swiping. Options › TOUCH BUTTONS lets you drag the buttons and change their size; Options › AUTO SWITCH (touch only by default) hands you the defender nearest the ball.

## On an Xbox
Open the link in Microsoft Edge on the Xbox and play with the controller: A shoot, X pass, B super (B goes back in menus), RB/LB turbo, Start or View pauses. The first click or key press switches to full screen (or use Options › FULL SCREEN). Options › SCREEN SIZE shrinks the picture if your TV cuts off the edges; it starts at 95% on Xbox. Add `?xbox` to the address to try the Xbox behaviour on a PC.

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
