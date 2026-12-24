# Version history

Versions V3.0 to V3.8 are described in the requirements document in `ChatGPT/`.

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
