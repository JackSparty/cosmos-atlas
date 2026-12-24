# Cosmos Atlas

A real-time map of the cosmos, made to be explored on a phone. It starts with the Solar System.
It is not a physics simulator: there are no collisions or gravity experiments.

**To run it on the PC:** double-click `Start Cosmos Atlas.cmd`.

**To open it on an iPhone:** double-click `Start for iPhone.cmd`, then type the Network address it shows into Safari.
The iPhone must be on the same Wi-Fi. Only the finished app is shared, not this folder. Use it on home Wi-Fi only.

**To refresh the asteroids from JPL:** double-click `Update asteroids.cmd`. Once a month is plenty.

## What is where

| Path | Purpose |
|---|---|
| `src/ephemeris.js` | Works out where every body is, and which way it faces, at any moment |
| `src/bodies.js` | Facts and descriptions |
| `src/moon-orbits.json` | Moon orbits, made by `tools/fit-moons.mjs` |
| `src/scene.js` | The 3D scene: globes, light, orbits, stars |
| `src/camera.js` | Turning, zooming, flying to a world |
| `src/main.js`, `src/style.css`, `index.html` | Screen, time controls, labels |
| `tools/fetch-assets.mjs` | Downloads maps and stars once into `public/` |
| `tools/check-positions.mjs` | Compares our positions with JPL Horizons |
| `tools/fit-moons.mjs` | Fits the moon orbits to JPL Horizons and tests them |
| `src/asteroids.js` | Asteroid orbits, descriptions and how far to trust them |
| `tools/fetch-asteroids.mjs`, `tools/check-asteroids.mjs` | Download asteroid orbits from JPL, and test them |
| `tools/fetch-shapes.mjs` | Downloads NASA's measured asteroid shapes once and simplifies them for the phone |
| `Cosmos Atlas - Project Requirements and History.docx` | The main project document: vision, requirements, decisions, rules and full history. Update it with every version |
| `tools/make-project-document.cjs` | Builds the main project document. Edit the text there, then run `npm.cmd run project-document` |
| `ChatGPT/` | The earlier versions, up to V3.8. Reference only; do not edit |

## Rules that carry over from the requirements

- Real maps and measurements only. If something is missing, say so; never invent it.
- Sizes and distances stay true to scale. Markers show where small worlds are.
- The app never calls JPL directly. Tools fetch data, save it, and the app reads the saved copy.
- Finish the Solar System before moving on to the wider galaxy.

## Next

1. Finish the iPhone testing: two-finger zoom, time controls, turning sideways, warmth and battery
2. Close approaches to Earth, such as Apophis in April 2029
3. More Gaia stars, with their distances and motions
