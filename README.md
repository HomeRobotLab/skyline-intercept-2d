# Skyline Intercept

A fighter jet game that runs in a web browser, in two versions: a 2D arcade game and a 3D game flown from inside the cockpit. Shoot down the bombers before they destroy the city, and watch for the fighters guarding them.

## How to play

1. On this page, click **Code**, then **Download ZIP**.
2. Unzip the file.
3. For the 2D game, double-click `index.html`. For the 3D game, open the `3d` folder and double-click the `index.html` inside it.

There is nothing to install. The 3D game needs an internet connection, because it loads the three.js graphics library from the web, and a browser with graphics acceleration turned on.

## 2D controls

| Action | Keyboard and mouse |
|---|---|
| Steer | WASD, arrow keys or mouse |
| Guns | Space or left click |
| Missile | E or right click |
| Flares | F |
| Boost | Shift |
| Pause | P |
| Sound on or off | M |

On a phone or tablet, drag on the left side to steer and use the buttons on the right.

## 3D controls

| Action | Keyboard and mouse |
|---|---|
| Steer | Mouse, WASD or arrow keys |
| Guns | Left click or Space |
| Missile | Right click or E, once the green diamond appears |
| Flares | F |
| Boost | Shift |
| Brake | C |
| Look at the nearest bomber | Hold V |
| Pause | P |
| Sound on or off | M |

Aim at the small green circle ahead of a target, not at the target itself. Start with Assisted flight, where the jet banks for you and pulls up before it hits the ground. Full control lets you roll and loop.

## Tips

- Shoot bombers down before they reach the city. A wreck that falls on it does damage.
- You can shoot bombs as they fall.
- Protect the hospital. While it stands, your jet gets a bigger repair between waves.
- Kills within five seconds of each other multiply your score, up to five times.

After each wave you choose one of three upgrades. Your best score is saved in your browser.

## Files

- `index.html`: the whole 2D game, with its graphics, sound and code in one file.
- `3d/index.html`: the 3D game's page, menus and styling.
- `3d/world.js`: the city, terrain, water, sky, aircraft and lighting.
- `3d/cockpit.js`: the cockpit interior and its screens.
- `3d/game.js`: flight, combat, waves, head-up display and sound.
