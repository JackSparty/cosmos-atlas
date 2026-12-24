# Version history

Versions V3.0 to V3.8 are described in the requirements document in `ChatGPT/`.

## 4.3.0 - 24 December 2026

Parent: 4.2.0.

**Added**
- Asteroids you visit are drawn as rocks instead of plain balls:
  - 8 have NASA's measured shapes: Eros, Itokawa, Bennu, Vesta, Toutatis, Geographos, Kleopatra and Mithra.
  - Haumea has its measured egg shape and widths.
  - Those wider than 400 km, such as Ceres, stay round, because their own gravity has pulled them that way.
  - All others get one of 7 made-up rocky shapes, and their details say so.
- The 15,000 distant asteroids stay as dots, which is how they would look from that far away.

**Fixed**
- Haumea's size: it showed as roughly 3,330 km, estimated from its brightness. It now shows its measured
  2,322 x 1,704 x 1,026 km.

**Not included:** real shapes for Ryugu, Psyche and Apophis. NASA's archive of shape models blocks automated
downloads, and the NASA 3D collection does not have them. Which way each asteroid is turned is not shown.

**Tests**
- Eros and Itokawa come from NASA as two halves for 3D printing. The tool joins them back up; the cut faces
  match to within 0.09 percent of their length.
- Eros, Itokawa, Bennu, Ceres, Haumea, Apophis and several unnamed asteroids checked by eye at phone and desktop
  size in the Claude desktop app's browser. Making a rocky shape the first time takes 30 to 50 thousandths of a
  second on the PC. Pass.
- Not tested: these new shapes on the real iPhone.

**First test on the real iPhone (4.2.0), 24 December 2026**, over home Wi-Fi, reported by the owner:
movement is smooth, tapping a planet flies to it well, and asteroids are visible and can be tapped. Pass.
Not separately reported: two-finger zoom, the time controls, turning the phone sideways, warmth and battery.

## 4.2.0 - 24 December 2026

Parent: 4.1.0.

**Added**
- 14,919 real asteroids and Kuiper Belt objects from JPL, moving along their own orbits. Tap any dot to
  see its name, size and distance.
- "Asteroids" and "Kuiper Belt" views, with 13 well-known objects listed by name.
- The app hides asteroids, and says so, at dates where their positions cannot be trusted.

**Not included:** the Oort Cloud. Nobody has observed it directly, so there are no real objects to show.

**Tests**
- 12 asteroids against JPL Horizons: within 0.2 degrees for a year either side of the download date, and
  1.5 degrees over 10 years for the main belt. Near-Earth asteroids can go badly wrong after a close pass
  (Apophis, 2029), which is why they are hidden sooner.
- Tapping, date limits and both views checked at phone size; views also at desktop size. Pass.
- Not tested: a real iPhone.

## 4.1.0 - 24 December 2026

Parent: 4.0.0.

**Added**
- The 16 moons V3.8 had and 4.0.0 left out, now at their real sizes, distances and positions.
- Each planet's details list its moons, with "See all moons" to view them together.
- A launcher for opening the app on an iPhone over home Wi-Fi.

**Tests**
- Moon positions against JPL Horizons on 10 dates from 1953 to 2048 kept apart from the fit: within
  0.7 degrees, except Miranda at 3.4.
- Checked by eye at desktop and phone size in the Claude desktop app's browser.
- Not tested: a real iPhone.

## 4.0.0 - 24 December 2026

A new build based on the requirements and lessons of V3.8, not on its code.

**Added or fixed**
- Planet positions are calculated for the real date instead of starting at made-up angles.
- Every world spins and tilts correctly, so Earth shows the right day and night.
- Sizes and distances are both to scale. Markers and names keep small worlds visible and tappable.
- The camera follows the selected world as time runs. Closing the details no longer moves it.
- Real Gaia stars replace the random ones.
- Maps are stored with the app, so it runs without the texture relay.

**Not carried over yet:** the other 16 moons, and the illustrative asteroid belt, Kuiper Belt and Oort Cloud.
V3.8 drew those three with random dots; real asteroids will replace them.

**Tests**
- Positions against JPL Horizons for 1950, 2026 and 2049: largest difference 0.12 degrees. Pass.
- Desktop size (1280x800) and phone size (375x812) in the Claude desktop app's browser: maps load; tapping,
  dragging, following, closing, time speed, Now and the date limit work. Pass.
- Not tested: a real iPhone, Safari, Microsoft Edge, two-finger zoom.
