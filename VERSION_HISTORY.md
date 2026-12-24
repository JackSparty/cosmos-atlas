# Version history

Versions V3.0 to V3.8 are described in the requirements document in `ChatGPT/`.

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
