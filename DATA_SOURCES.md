# Data sources

| Data | Source | Terms and limits |
|---|---|---|
| Planet orbits | JPL, [Approximate Positions of the Planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html) | Valid 3000 BC to 3000 AD; most accurate 1800-2050 |
| Pluto's orbit | Earlier edition of the same JPL table | Checked against JPL Horizons |
| Moon's position | Main terms of the lunar theory (Meeus, *Astronomical Algorithms*) | Checked against JPL Horizons |
| 16 other moons' orbits | JPL [Planetary Satellite Mean Elements](https://ssd.jpl.nasa.gov/sats/elem/), fitted to JPL Horizons | Tested from 1953 to 2048: within 0.7 degrees, except Miranda (3.4). Far outside those years the shape is right but the place along the orbit is not reliable |
| 14,919 asteroids and Kuiper Belt objects | [JPL Small-Body Database](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html); Bennu from JPL Horizons | The brightest 10,000 in the main belt, 1,500 Trojans, 1,980 near-Earth and 1,439 beyond Neptune. Each follows a fixed ellipse, so they are hidden beyond 10 years from the download date (near-Earth: 2, Kuiper Belt: 50). Sizes without a measurement are estimated from brightness |
| Axes and spin | IAU rotation values | Surface features line up only as well as each map does. Jupiter's Great Red Spot drifts, so its position is not exact |
| Sun, planet, Moon, cloud and ring maps | [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0 | Credit required. Clouds are a fixed picture |
| Pluto map | NASA/JHUAPL/SwRI, [PIA11707](https://photojournal.jpl.nasa.gov/catalog/PIA11707) | Credit NASA; no logos or implied endorsement |
| Maps of 15 moons | [NASA/JPL-Caltech](https://maps.jpl.nasa.gov/) | Older maps. Black areas (moons of Uranus, Triton) were never photographed and are drawn plain grey; Enceladus and Rhea have blank or blurred parts |
| Titan map | NASA/JPL, [PIA19658](https://photojournal.jpl.nasa.gov/catalog/PIA19658) | Near-infrared view through the haze, tinted; the printed border is cropped off |
| Stars (12,119, brighter than magnitude 6.5) | [ESA Gaia DR3](https://www.cosmos.esa.int/web/gaia-users/license) | CC BY-NC 3.0 IGO: non-commercial. Some of the very brightest stars are missing from Gaia |

Maps and stars were saved on 2026-12-24.

## JPL service rules

From <https://ssd-api.jpl.nasa.gov/>: one request at a time, reuse saved results, do not embed the APIs
in a website, and identify the application with contact information. The rules do not mention republishing
results, so ask JPL before any public release that includes saved asteroid data. Our request header names
the app but gives no contact information, which JPL asks for. Add an address you are happy to share.
