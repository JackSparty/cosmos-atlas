# Cosmos Atlas: handover for Claude

A personal hobby project: a real-time, explorable atlas of the cosmos, built and tested on a PC first and
meant for an iPhone. Read `README.md`, `DATA_SOURCES.md` and `VERSION_HISTORY.md` before changing anything.
The main project document is `Cosmos Atlas - Project Requirements and History.docx`: update it with every
new version by editing `tools/make-project-document.cjs` and running `npm.cmd run project-document`.

## Setting up on a new PC
1. Install Node.js LTS and Git.
2. In the project folder run `npm.cmd install`.
3. Double-click `Start Cosmos Atlas.cmd`.

Before working, pull the latest version. When finished, commit and push, so the other PC can get it.

## The owner
An SAP developer, not a web developer. Explain in plain words, make the technical choices, and be honest
about limits and about what has not been tested.

## Decisions already made
- A real-time atlas only: no physics simulation, no collisions, no heavy graphics work.
- Sizes and distances are true to scale. Worlds are enlarged by flying to them. Inner planets must stay easy to find.
- Polished look like Universe Sandbox, real data like Stellarium.
- Real maps and measurements only. Never invent data, and say so when something is estimated or missing.
- Near-Earth asteroids stay a separate group from the main belt. No Oort Cloud, as nobody has observed it.
- Finish the Solar System before starting the Milky Way.
- `ChatGPT/` is the earlier version and the requirements document. Reference only; do not edit it.

## Data rules
- The app never calls JPL. The tools in `tools/` download data and the app reads the saved copies.
- One JPL request at a time. Never put the owner's email or name in requests without their approval.
- Ask JPL before any public release. The Gaia star data is for non-commercial use only.

## Next ideas, not yet agreed
- Close approaches to Earth, starting with Apophis on 13 April 2029. Fixed orbits cannot show this; it needs JPL's exact path.
- More Gaia stars with distances and motions.
- Still untested: how the app runs on the real iPhone.
