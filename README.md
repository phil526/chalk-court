# Chalk Court

An original 3-on-3 pixel-art arcade basketball game. Play it at **https://phil526.github.io/chalk-court/**.

## On an iPad
Open the link in Safari, tap **Share › Add to Home Screen**. It then opens full screen from its own icon and keeps working offline once it has loaded.

Touch controls: put your left thumb anywhere on the left side and the stick appears under it (push to the edge for turbo). On the right, press near a button and it counts; in open space, tap to pass (tap a teammate to pass to them) or flick up to shoot. Hold STEAL to keep swiping. Options › TOUCH BUTTONS lets you drag the buttons and change their size; Options › AUTO SWITCH (touch only by default) hands you the defender nearest the ball.

## On an Xbox
Open the link in Microsoft Edge on the Xbox and play with the controller: A shoot, X pass, B super (B goes back in menus), RB/LB turbo, Start or View pauses. The first click or key press switches to full screen (or use Options › FULL SCREEN). Options › SCREEN SIZE shrinks the picture if your TV cuts off the edges; it starts at 95% on Xbox. Add `?xbox` to the address to try the Xbox behaviour on a PC.

## Things to do
- **Chalk coins and the Shop:** every match, sticker and challenge pays coins. Spend them on balls, kits, turbo trails, score parties and new courts (sunset, snow).
- **Daily Challenge:** a new twist each day (gale-force wind, 3-point dunks, 4-point circles, rival teams...). Win days in a row for a bigger streak bonus.
- **King of the Court:** winner stays on, first to 11, five teams in a row from a warm-up to the All-Stars. Lose and you start again.
- **Rival teams** (Exhibition › RIVALS): Zoom Crew (fast, endless turbo), Double Trouble (twins who swap places), Tall Order (giants who block everything), All-Stars.
- **In a match:** crowd challenges ("DUNK IT", "MAKE A STEAL"...) for bonus coins; the hype meter under the score fills with big plays and sets off a Chalk Frenzy; chalk 4-point circles appear on the court; press SUPER with the ball before the super is ready to call a play (give-and-go, screen, clear out).
- **Levels:** each player earns XP and up to 5 stars (a little faster and a better shot per star); at level 5 their super is gold and worth 4.
- **Replays:** big plays get an instant replay (any button skips; Options › REPLAYS turns them off), and HIGHLIGHTS on the results screen shows the top 3.

## Sound
Music and effects were made with Higgsfield on 5 Dec 2026 (ElevenLabs Music for the 4 tracks: menu, match, Chalk Frenzy, results; Mirelo for the effects). The raw takes are in `source/game/assets/audio/raw/`; `python3 source/game/tools/audio.py` cuts, levels and loops them (music loops are whole bars at the tempo asked for) and writes `src/recs.ts`, which the game decodes when sound starts. Until then, and if a file fails, the old synth beeps play. Menus use the PALAX tick and three-bell chime (`src/chimes.ts`). `sound-test.js` checks the tracks switch and the crowd comes and goes.

## What's here
- `index.html`, `icon-*.png`, `manifest.webmanifest`, `sw.js`: the playable game served by GitHub Pages (built output, one self-contained HTML file).
- `source/game`: TypeScript source (`src/`), drawn assets (`assets/`), `build.mjs`, HTML template, `bot-test.js` balance test, `xbox-test.js`, `touch-test.js` and `loop-test.js` (shop, daily, King of the Court, replays) browser checks.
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

## Credits

Confetti, fireworks and the star/coin sparkle are from [pixelfx](https://github.com/patch-gg/pixelfx) by Patch and Hugo Duprez, MIT licence (bundled in `source/game/src/pfx.js`).
