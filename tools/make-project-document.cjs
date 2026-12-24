// Builds "Cosmos Atlas - Project Requirements and History.docx" (Claude edition).
// Run: npm run project-document. Edit the text here, then run it; do not hand-edit the .docx.
const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType,
  HeadingLevel, AlignmentType, LevelFormat, BorderStyle, Footer, PageNumber, PageBreak,
  TableOfContents,
} = require('docx');

const FONT = 'Calibri';
const ACCENT = '1F3864';
const PAGE_W = 11906, MARGIN = 1300, TEXT_W = PAGE_W - 2 * MARGIN;

// ---- small helpers ----
const runs = (text) => {
  // **bold** spans inside a string
  return text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((part) =>
    part.startsWith('**') ? new TextRun({ text: part.slice(2, -2), bold: true }) : new TextRun(part));
};
const P = (text, opts = {}) => new Paragraph({ children: runs(text), spacing: { after: 120 }, ...opts });
const H1 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_1 });
const H2 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 });
const B = (text, level = 0) => new Paragraph({ children: runs(text), numbering: { reference: 'bullets', level }, spacing: { after: 60 } });
const N = (text) => new Paragraph({ children: runs(text), numbering: { reference: 'numbers', level: 0 }, spacing: { after: 60 } });
const NOTE = (text) => new Paragraph({
  children: runs(text), spacing: { before: 120, after: 160 }, indent: { left: 240 },
  border: { left: { style: BorderStyle.SINGLE, size: 18, color: '8EAADB', space: 8 } },
});

function table(headers, rows, widths) {
  const total = widths.reduce((a, b) => a + b, 0);
  const scaled = widths.map((w) => Math.round((w / total) * TEXT_W));
  scaled[scaled.length - 1] += TEXT_W - scaled.reduce((a, b) => a + b, 0);
  const cell = (text, i, head) => new TableCell({
    width: { size: scaled[i], type: WidthType.DXA },
    shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: 'D9E2F3' } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ children: head ? [new TextRun({ text, bold: true })] : runs(text) })],
  });
  return new Table({
    width: { size: TEXT_W, type: WidthType.DXA },
    columnWidths: scaled,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, i, true)) }),
      ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((t, i) => cell(t, i, false)) })),
    ],
  });
}
const gap = () => new Paragraph({ spacing: { after: 120 } });

// ---- content ----
const body = [];
const add = (...items) => body.push(...items);

// Title block
add(
  new Paragraph({ alignment: AlignmentType.LEFT, spacing: { before: 1200, after: 120 }, children: [new TextRun({ text: 'COSMOS ATLAS', bold: true, size: 56, color: ACCENT })] }),
  new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: 'Project Requirements, Decisions and Version History', size: 32, color: ACCENT })] }),
  new Paragraph({ spacing: { after: 600 }, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: '8EAADB', space: 6 } }, children: [new TextRun({ text: 'Claude edition  |  From version 4.0 onwards  |  Updated 24 December 2026 (version 4.3.0)', size: 22, color: '595959' })] }),
  P('This is the main project document for Cosmos Atlas. It carries forward everything that has not changed from the earlier ChatGPT project document: the vision, the requirements, the reported problems and the working rules. It summarises the ChatGPT versions on one page, and then continues the history with the versions built with Claude.'),
  P('The earlier document is kept, unchanged, at **ChatGPT/Cosmos_Atlas_Project_History_and_Requirements.docx**. It remains the detailed record of versions up to V3.8. Its technical sections are not repeated here, because version 4.0 was a fresh build with a new technical approach.'),
  NOTE('**Evidence standard, carried over.** This document keeps the earlier rule of separating what was requested, what was built, what was tested and what was accepted. A feature is not described as working unless it was tested, and every test says where it was run. Nothing that could not be checked is presented as fact.'),
  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: 'Contents', bold: true, size: 32, color: ACCENT })] }),
  new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }),
  P('(If the contents list is empty, right-click it in Word and choose Update Field.)', { children: [new TextRun({ text: '(If the contents list is empty, right-click it in Word and choose Update Field.)', italics: true, color: '808080', size: 20 })] }),
  new Paragraph({ children: [new PageBreak()] }),
);

// 1. Vision
add(
  H1('1. Project vision'),
  H2('Where the idea came from'),
  P('The project began on 18 December 2026. The aim was an app built on accurate scientific data from NASA, because NASA\'s own websites felt difficult and messy to explore. NASA Eyes was the main reference point. The goal was to make that information easy to explore through one clear visual interface, rather than another data website.'),
  B('It is not a physics simulator.'),
  B('It is one navigable map of the universe, not a set of separate sections.'),
  B('Navigation moves from the largest scale downwards: universe and galaxy, then the Solar System, then asteroid watch, then Earth.'),
  B('Stars should appear in their true places, and the user should be able to move around and zoom from the wider universe towards Earth.'),
  B('Different layers can have different freshness. Earth imagery may lag by a day or two; asteroid information should be close to real time.'),
  B('Candidate sources discussed at the start included NASA Eyes, ESA Gaia, HEASARC and NASA Worldview.'),
  H2('What Cosmos Atlas should be'),
  B('An interactive, scientifically grounded 3D atlas of the universe. The first milestone is a navigable Solar System; later stages expand to nearby stars, the Milky Way, other galaxies and larger structures.'),
  B('Not a short animation, and not a made-up procedural space scene.'),
  B('The user explores by turning, zooming, selecting objects and opening information about them.'),
  B('Appearance and data come from credible mission imagery, catalogues and scientific sources. Real maps and measured data always take priority over invented surfaces or values.'),
  B('Usable on a phone with touch (drag to turn, pinch to zoom), and on a desktop with a mouse.'),
  B('Polished to look at, like Universe Sandbox; real data underneath, like Stellarium.'),
  H2('How the vision has been sharpened since the ChatGPT versions'),
  P('These decisions were made on 24 December 2026 and replace the earlier wording where the two differ:'),
  B('**True scale.** The earlier document allowed sizes and distances to be squeezed together for convenience, as long as this was disclosed. That is now replaced: sizes and distances are both true to scale. Worlds are enlarged by flying to them, and markers and names keep small worlds easy to find. The inner planets must never get lost.'),
  B('**Real time, real positions.** Every world is placed where it really is at the chosen date and time, using JPL data. The made-up orbit clock of V3.8 is gone.'),
  B('**No heavy graphics.** No collisions, gravity experiments or heavy graphics work. The value is real data that is pleasant to explore.'),
  B('**PC first, then iPhone.** Built and tested on the PC, then moved to the iPhone.'),
);

// 2. Requirements
add(
  H1('2. Requirements and their status'),
  P('The requirements below are carried over from the ChatGPT document. The last column shows where each one stands in version 4.3.0.'),
  table(['Area', 'Requirement', 'Status in 4.3.0'], [
    ['3D scene', 'A real navigable 3D scene, not a flat diagram.', 'Built and tested on the PC.'],
    ['Sun', 'A convincing 3D Sun with visible surface texture and a layered look; solar activity or flares where feasible.', 'Real surface map and a glow. Flares and solar activity are not built.'],
    ['Planets', 'All major planets have recognisable, credible maps; no plain coloured spheres.', 'Real maps for all planets, stored with the app, so they always load. Earth has clouds and city lights on the night side; Saturn has rings with its shadow.'],
    ['Orbits', 'Show orbital paths and keep the layout understandable.', 'Built. Orbits fade so they do not crowd the view.'],
    ['Scale', 'Meaningful size relationships, while staying easy to navigate.', 'Replaced by true scale for both sizes and distances (see section 1).'],
    ['Lighting', 'Planets bright enough to inspect, with believable light and shade.', 'Built; the lit and dark sides are correct for the date.'],
    ['Rotation and tilt', 'Earth\'s spin and tilt give a useful sense of day, night and seasons, without an elaborate physics simulation.', 'Every world spins and tilts using IAU values, so Earth shows the right day and night for the date.'],
    ['Moons', 'Include moons; selecting a giant planet makes its moons explorable.', 'Our Moon plus 16 large moons at their real positions. Each planet lists its moons, with "See all moons".'],
    ['Small bodies', 'Asteroids, Pluto, Kuiper Belt and Oort Cloud as appropriate.', '14,919 real asteroids and Kuiper Belt objects from JPL, plus Pluto. Close up, 8 show NASA\'s measured shapes and Haumea its measured egg shape; others are rocky shapes marked as illustrative. Oort Cloud left out on purpose (see section 3).'],
    ['Navigation', 'Selecting an object focuses on it without trapping the user or causing jumps.', 'The camera follows the selected world. Closing the details no longer moves the camera. Tested on the PC.'],
    ['Information', 'A details panel when something is selected; no large permanent panels.', 'Built: details appear only on selection.'],
    ['Time', '(Added in V3.8) Choose the date and time, play forward or back.', 'Built with real positions. Asteroids are hidden at dates where their positions cannot be trusted, and the app says so.'],
    ['Performance', 'Smooth on phone and desktop; no unnecessary load.', 'Smooth on the PC, and on the real iPhone in its first test (4.2.0). Some iPhone checks still to do.'],
    ['Honesty about failures', 'Report failed maps or data instead of silently substituting.', 'Built: failed maps are reported on screen.'],
  ], [16, 42, 42]),
  gap(),
);

// 3. Decisions
add(
  H1('3. Decisions made'),
  P('Decisions agreed with the owner. Anyone working on the project, person or AI, should follow them.'),
  table(['Decision', 'Reason'], [
    ['A real-time atlas only: no physics simulation, no collisions, no heavy graphics work.', 'The value is exploring real data on a phone.'],
    ['Sizes and distances are true to scale. Worlds are enlarged by flying to them. Inner planets must stay easy to find.', 'An atlas should not mislead about how big and far apart things are.'],
    ['Polished look like Universe Sandbox, real data like Stellarium.', 'Sets the standard for both appearance and accuracy.'],
    ['Real maps and measurements only. Never invent data; say so when something is estimated or missing.', 'Carried over from the start of the project.'],
    ['Near-Earth asteroids stay a separate group from the main belt.', 'So they are not mistaken for main-belt objects (also recommended in V3.8).'],
    ['No Oort Cloud.', 'Nobody has observed it directly, so there are no real objects to show.'],
    ['Finish the Solar System before starting the Milky Way.', 'Carried over from the ChatGPT phase.'],
    ['Version 4.0 is a fresh build based on the V3.8 requirements and lessons, not on its code.', 'The single-file prototype had reached its limits (see section 8).'],
    ['The ChatGPT/ folder is reference only and is never edited.', 'It is the historical record of V3.0 to V3.8.'],
    ['The app never calls JPL. Tools download the data and the app reads the saved copies.', 'JPL\'s rules say its services may not be built into a website.'],
  ], [55, 45]),
  gap(),
);

// 4. Issues
add(
  H1('4. Reported problems and how they are handled'),
  P('Problems the owner reported during the ChatGPT versions, and what the current version does about each. They stay on this list so they never come back.'),
  table(['Reported problem', 'What must happen', 'Status in 4.3.0'], [
    ['Planets looked like coloured circles despite map code.', 'Maps must really load; failures must be shown.', 'Fixed. Maps are stored with the app, so no outside website can block them.'],
    ['The Sun looked messy; a helper axis line was visible; orbits or planets were missing.', 'A controlled Sun, clear orbits and bodies, no helper lines.', 'Fixed in the new build.'],
    ['A large permanent pop-up and technical information took up the screen.', 'Details only after selecting something.', 'Fixed.'],
    ['Selecting a planet zoomed in too far.', 'Frame the world sensibly and keep a way back to the overview.', 'Built: worlds are framed and the camera follows them.'],
    ['Zooming out sprang back towards the Sun.', 'Only reset to the overview when asked.', 'Fixed in the new camera.'],
    ['Turning quickly selected another planet by accident.', 'Tell a drag apart from a tap.', 'Built.'],
    ['Planets were too dark.', 'Bright enough to see surface detail, with believable shading.', 'Checked by eye on the PC.'],
    ['Some planets looked fake; Jupiter should look like Jupiter.', 'Real maps, correctly oriented.', 'Real maps used. Jupiter\'s Great Red Spot drifts over time, so its exact place is not guaranteed.'],
    ['Wanted moons and each planet\'s moon system.', 'Moons and a way to view a planet\'s moons together.', 'Built: 17 moons in total.'],
    ['Wanted Pluto, asteroids and the outer Solar System.', 'Add them, labelled honestly.', 'Built with real JPL data. Oort Cloud left out on purpose.'],
    ['Wanted Earth\'s spin, tilt, day/night and seasons without heavy physics.', 'A clear, true picture without a simulation.', 'Built from real rotation values.'],
    ['A label size experiment (V3.7) was not liked.', 'Do not repeat it without asking.', 'Kept in mind.'],
  ], [34, 33, 33]),
  gap(),
);

// 5. Rules
add(
  H1('5. Working rules'),
  H2('Carried over from the ChatGPT phase'),
  B('Finish and check the Solar System before starting the Milky Way.'),
  B('Never overwrite or throw away earlier versions. Every version names its parent.'),
  B('Look at the actual latest files before changing anything. Do not trust a file name or an old summary.'),
  B('Do not claim a feature exists because it was asked for. Keep "requested", "built", "tested" and "accepted" apart.'),
  B('Do not claim a test passed unless it was run, and say where it was run.'),
  B('Never replace real maps with invented surfaces to make the scene look busier.'),
  B('Keep sources, units, scale notes and uncertainty visible. Never quietly swap in a failed map or a made-up number.'),
  B('Every version gets a change record: parent, what was added or fixed, known problems, tests run and their results.'),
  H2('Added in the Claude phase'),
  B('Pull the latest version before starting work; commit and push when finished, so the other PC stays in step.'),
  B('Only one JPL request at a time. Never put the owner\'s email or name in a request without approval.'),
  B('Ask JPL before any public release. The Gaia star data is for non-commercial use only.'),
  B('Explain things in plain words. The owner is an SAP developer, not a web developer.'),
);

// 6. Data
add(
  H1('6. Data sources'),
  P('All data comes from named scientific sources. The full list, with terms and limits, is in **DATA_SOURCES.md** in the project folder. In short:'),
  table(['Data', 'Source', 'Limits'], [
    ['Planet orbits and Pluto', 'JPL Approximate Positions of the Planets', 'Valid 3000 BC to AD 3000; most accurate 1800 to 2050'],
    ['Our Moon', 'Lunar theory (Meeus), checked against JPL Horizons', ''],
    ['16 other moons', 'JPL moon orbit values, fitted to JPL Horizons', 'Within 0.7 degrees from 1953 to 2048, except Miranda (3.4)'],
    ['14,919 asteroids and Kuiper Belt objects', 'JPL Small-Body Database', 'Hidden beyond 10 years from the download (near-Earth: 2, Kuiper Belt: 50). Sizes without a measurement are estimated from brightness'],
    ['8 asteroid shapes', 'NASA 3D Resources, free and without copyright', 'Simplified for the phone; which measurements each came from is not stated'],
    ['Haumea\'s shape', 'Occultation of 2017 (Ortiz et al., Nature)', '2,322 × 1,704 × 1,026 km'],
    ['Spin and tilt', 'IAU rotation values', ''],
    ['Planet, Sun, Moon, cloud and ring maps', 'Solar System Scope, CC BY 4.0', 'Credit required'],
    ['Pluto and moon maps', 'NASA / JPL', 'Some moons were never fully photographed; those areas are plain grey'],
    ['12,119 stars', 'ESA Gaia DR3', 'Non-commercial use only'],
  ], [28, 37, 35]),
  gap(),
  P('Sources planned in the ChatGPT phase and still candidates: Gaia DR4 when published, USGS planetary maps, NASA image archives, and live services for Earth imagery and asteroid watch.'),
);

// 7. Acceptance
add(
  H1('7. When the Solar System counts as finished'),
  P('Acceptance criteria carried over from the ChatGPT document, with their status. Updated where the true-scale decision changed them.'),
  table(['Criterion', 'Status in 4.3.0'], [
    ['Starts reliably on the desktop browser and on the iPhone.', 'PC: yes. iPhone: yes, in the first test on 24 December 2026.'],
    ['The Sun and all eight planets are present, recognisable and selectable.', 'Yes, on the PC.'],
    ['Maps load from documented sources; failures are reported accurately.', 'Yes.'],
    ['The Sun looks convincing without hiding nearby worlds.', 'Yes, by eye on the PC.'],
    ['Lighting shows surface detail.', 'Yes, by eye on the PC.'],
    ['Orbits and major regions are readable without crowding the view.', 'Yes, by eye on the PC.'],
    ['Selecting frames the world well; returning to the overview works; no spring-back or accidental selection.', 'Yes, on the PC at desktop and phone sizes.'],
    ['Moon systems can be explored without losing the parent planet.', 'Yes, with "See all moons".'],
    ['The details panel appears only when needed.', 'Yes.'],
    ['Anything estimated or not shown is clearly stated.', 'Yes: estimated asteroid sizes, hidden asteroids at far dates, missing Oort Cloud.'],
    ['A test record shows real browser and device results.', 'In VERSION_HISTORY.md, for every version, including the first iPhone test.'],
  ], [60, 40]),
  gap(),
);

// 8. Earlier history (one page)
add(
  new Paragraph({ children: [new PageBreak()] }),
  H1('8. Earlier history: the ChatGPT versions (summary)'),
  P('A short summary only. The full record, with sources and evidence, is in the ChatGPT document.'),
  H2('Early demos, 18-19 December 2026 (not numbered)'),
  P('The project began with exploratory demos rather than planned releases: Gaia star-catalogue "starter" experiments, a 2D sketch, and several "iPhone Solar System" scenes in Three.js. They are deliberately not labelled V1 or V2. Formal version numbers start at V3.0.'),
  H2('Numbered versions, 19-22 December 2026'),
  table(['Version', 'What it did'], [
    ['V3.0', 'First labelled version, meant for Edge on an iPhone. Earth and Mars maps worked; the Sun looked messy, a helper axis showed, and a large panel covered the screen.'],
    ['V3.1', 'Navigation fixes: no spring-back, a reset button, gentler zoom on Jupiter and Saturn.'],
    ['V3.2', 'Rebuilt from V3.1 (at the owner\'s instruction, not from V3.0). Maps for all planets, Pluto, asteroid belt, Kuiper Belt and Oort Cloud as illustrations.'],
    ['V3.3', 'Explorer layout: details only on selection, moons and moon systems, drag-versus-tap.'],
    ['V3.4', 'Larger scene and corrected planet and moon sizes; distances still squeezed together. Map loading counter.'],
    ['V3.5', 'Backup map websites, clearer error reports, removed a misleading "AU" distance label.'],
    ['V3.6', 'Brighter light. Maps still failed (0 of 27) because the map websites block use by other web pages; a small local relay server fixed it on the PC.'],
    ['V3.7', 'More light, round stars and particles. A fixed-size label experiment was undone at the owner\'s request.'],
    ['V3.8', 'Date and time controls, but planets moved on a made-up clock, not real positions. Research into NASA Eyes and JPL data showed the way forward.'],
  ], [12, 88]),
  gap(),
  H2('Lessons carried into version 4.0'),
  B('Maps fetched from other websites at run time were fragile, so 4.0 stores them with the app.'),
  B('Made-up orbit positions were not good enough, so 4.0 calculates real positions for any date.'),
  B('Random dots for the asteroid belt were illustrations, not data, so real asteroids replaced them in 4.2.'),
  B('One large HTML file was hard to manage, so 4.0 is a proper project with separate parts and tools.'),
  B('Most versions were never tested on the phone. That is still the biggest open gap.'),
);

// 9. Claude versions
add(
  new Paragraph({ children: [new PageBreak()] }),
  H1('9. Version history from 4.0 (Claude)'),
  P('Each version lists its parent, what changed, what was left out, and how it was tested. The same record, kept short, is in **VERSION_HISTORY.md**.'),
  H2('How the app is built now (plain summary)'),
  B('A proper project folder on the PC instead of one HTML file. It is kept on GitHub so both PCs stay in step.'),
  B('The 3D drawing uses Three.js, the same library as before. A small tool called Vite runs the app on the PC.'),
  B('Positions are calculated in the app from saved JPL data, for any date, without going online.'),
  B('Separate tools download maps, stars and asteroid orbits once and save them; other tools check positions against JPL Horizons.'),
  B('Start it by double-clicking "Start Cosmos Atlas.cmd". "Start for iPhone.cmd" shares it with an iPhone on home Wi-Fi.'),

  H2('4.0.0 - 24 December 2026'),
  P('Parent: the requirements and lessons of V3.8 (a new build, not based on its code).'),
  P('**Added or fixed**'),
  B('Planets are placed for the real date instead of starting at made-up angles.'),
  B('Every world spins and tilts correctly, so Earth shows the right day and night.'),
  B('Sizes and distances are both to scale. Markers and names keep small worlds visible and tappable.'),
  B('The camera follows the selected world as time runs. Closing the details no longer moves it.'),
  B('Real Gaia stars replace the random ones.'),
  B('Maps are stored with the app, so the relay server is no longer needed.'),
  P('**Not carried over yet:** the 16 other moons, and V3.8\'s illustrated asteroid belt, Kuiper Belt and Oort Cloud.'),
  P('**Tests:** positions against JPL Horizons for 1950, 2026 and 2049, largest difference 0.12 degrees (pass). Desktop and phone sizes in the Claude desktop app\'s browser: maps, tapping, dragging, following, closing, time speed, Now and the date limit all work (pass). **Not tested:** a real iPhone, Safari, Microsoft Edge, two-finger zoom.'),

  H2('4.1.0 - 24 December 2026'),
  P('Parent: 4.0.0.'),
  P('**Added**'),
  B('The 16 moons that V3.8 had and 4.0.0 left out, now at their real sizes, distances and positions.'),
  B('Each planet\'s details list its moons, with "See all moons" to view them together.'),
  B('A launcher for opening the app on an iPhone over home Wi-Fi.'),
  P('**Tests:** moon positions against JPL Horizons on 10 dates from 1953 to 2048: within 0.7 degrees, except Miranda at 3.4. Checked by eye at desktop and phone size. **Not tested:** a real iPhone.'),

  H2('4.2.0 - 24 December 2026'),
  P('Parent: 4.1.0.'),
  P('**Added**'),
  B('14,919 real asteroids and Kuiper Belt objects from JPL, moving along their own orbits. Tap any dot to see its name, size and distance.'),
  B('"Asteroids" and "Kuiper Belt" views, with 13 well-known objects listed by name.'),
  B('Near-Earth asteroids kept as their own group.'),
  B('The app hides asteroids, and says so, at dates where their positions cannot be trusted.'),
  P('**Not included:** the Oort Cloud, which nobody has observed directly.'),
  P('**Tests:** 12 asteroids against JPL Horizons: within 0.2 degrees for a year either side of the download date, and 1.5 degrees over 10 years for the main belt. Near-Earth asteroids can go badly wrong after a close pass (Apophis, 2029), which is why they are hidden sooner. Tapping, date limits and both views checked at phone size. **Not tested:** a real iPhone.'),
);

add(
  H2('First test on the real iPhone - 24 December 2026'),
  P('Version 4.2.0, opened in Safari over home Wi-Fi. Reported by the owner: movement is smooth, tapping a planet flies to it well, and asteroids are visible and can be tapped. **Pass.** Not separately reported yet: two-finger zoom, the time controls, turning the phone sideways, warmth and battery.'),
  P('Owner\'s suggestion from this test: asteroids looked too round close up, and should look like rocks. That led to 4.3.0.'),

  H2('4.3.0 - 24 December 2026'),
  P('Parent: 4.2.0.'),
  P('**Added**'),
  B('Asteroids you visit are drawn as rocks instead of plain balls:'),
  B('8 have NASA\'s measured shapes: Eros, Itokawa, Bennu, Vesta, Toutatis, Geographos, Kleopatra and Mithra.', 1),
  B('Haumea has its measured egg shape and widths.', 1),
  B('Those wider than 400 km, such as Ceres, stay round, because their own gravity has pulled them that way.', 1),
  B('All others get one of 7 made-up rocky shapes, and their details say so, as agreed with the owner.', 1),
  B('The 15,000 distant asteroids stay as dots, which is how they would look from that far away.'),
  P('**Fixed:** Haumea showed as roughly 3,330 km, estimated from its brightness; it now shows its measured 2,322 × 1,704 × 1,026 km.'),
  P('**Not included:** real shapes for Ryugu, Psyche and Apophis. NASA\'s shape-model archive blocks automated downloads, and the NASA 3D collection does not have them. Which way each asteroid is turned is not shown.'),
  P('**Tests:** Eros and Itokawa come from NASA as two halves for 3D printing; the tool joins them back up, with the cut faces matching to within 0.09 percent. Eros, Itokawa, Bennu, Ceres, Haumea, Apophis and several unnamed asteroids checked by eye at phone and desktop size (pass). **Not tested:** the new shapes on the real iPhone.'),
);

// 10. Open
add(
  H1('10. Open items and next steps'),
  H2('Still open'),
  B('**iPhone checks still to do:** two-finger zoom, the time controls, turning the phone sideways, warmth and battery, and the new rocky shapes.'),
  B('Sizes of Eris and Makemake are estimated from brightness, assuming a dark surface. They are bright and icy, so the estimates are probably too large; their measured sizes should be added, as was done for Haumea.'),
  B('Solar flares and activity on the Sun are not built.'),
  B('JPL asks apps to give contact details in their requests. Ours does not yet; the owner needs to choose an address they are happy to share.'),
  B('Permission from JPL is needed before any public release that includes saved asteroid data. Gaia data cannot be used commercially.'),
  H2('Next ideas (not yet agreed)'),
  N('Finish the iPhone checks listed above.'),
  N('Close approaches to Earth, starting with Apophis on 13 April 2029. Fixed orbits cannot show this; it needs JPL\'s exact path.'),
  N('More Gaia stars, with their distances and motions.'),
  N('After the Solar System is accepted: nearby stars and the Milky Way.'),
);

// 11. Records
add(
  H1('11. How the project is documented'),
  table(['File', 'What it holds'], [
    ['This document', 'The main record: vision, requirements, decisions, rules and the full story. Updated with every version.'],
    ['README.md', 'What the app is, how to start it, and where each part lives.'],
    ['VERSION_HISTORY.md', 'The short version-by-version record with tests.'],
    ['DATA_SOURCES.md', 'Every data source, with its terms and limits.'],
    ['CLAUDE.md', 'Handover notes for Claude on any PC.'],
    ['ChatGPT/ folder', 'The earlier versions and the original document. Reference only.'],
  ], [28, 72]),
  gap(),
  P('Replaces the ChatGPT document\'s suggested record structure. This document stays the single main record; the other files are shorter working notes and must agree with it.'),
);

// ---- document ----
const doc = new Document({
  creator: 'Cosmos Atlas',
  title: 'Cosmos Atlas - Project Requirements, Decisions and Version History',
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 32, bold: true, color: ACCENT },
        paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 26, bold: true, color: '2F5496' },
        paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: {
    config: [
      { reference: 'bullets', levels: [
        { level: 0, format: LevelFormat.BULLET, text: '\u2022', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } },
        { level: 1, format: LevelFormat.BULLET, text: '\u2013', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1000, hanging: 270 } } } },
      ] },
      { reference: 'numbers', levels: [
        { level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } },
      ] },
    ],
  },
  features: { updateFields: true },
  sections: [{
    properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: 1300, bottom: 1300, left: MARGIN, right: MARGIN } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
      new TextRun({ text: 'Cosmos Atlas  |  Project Requirements and History  |  Page ', size: 18, color: '808080' }),
      new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '808080' }),
    ] })] }) },
    children: body,
  }],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(process.argv[2] || "Cosmos Atlas - Project Requirements and History.docx", buf);
  console.log('written', buf.length, 'bytes');
});
