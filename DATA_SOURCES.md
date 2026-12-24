# Data sources

| Data | Source | Terms and limits |
|---|---|---|
| Planet orbits | JPL, [Approximate Positions of the Planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html) | Valid 3000 BC to 3000 AD; most accurate 1800-2050 |
| Pluto's orbit | Earlier edition of the same JPL table | Checked against JPL Horizons |
| Moon's position | Main terms of the lunar theory (Meeus, *Astronomical Algorithms*) | Checked against JPL Horizons |
| Axes and spin | IAU rotation values | Surface features line up only as well as each map does. Jupiter's Great Red Spot drifts, so its position is not exact |
| Sun, planet, Moon, cloud and ring maps | [Solar System Scope](https://www.solarsystemscope.com/textures/), CC BY 4.0 | Credit required. Clouds are a fixed picture |
| Pluto map | NASA/JHUAPL/SwRI, [PIA11707](https://photojournal.jpl.nasa.gov/catalog/PIA11707) | Credit NASA; no logos or implied endorsement |
| Stars (12,119, brighter than magnitude 6.5) | [ESA Gaia DR3](https://www.cosmos.esa.int/web/gaia-users/license) | CC BY-NC 3.0 IGO: non-commercial. Some of the very brightest stars are missing from Gaia |

Maps and stars were saved on 2026-12-24.

## JPL service rules

From <https://ssd-api.jpl.nasa.gov/>: one request at a time, reuse saved results, do not embed the APIs
in a website, and identify the application with contact information. The rules do not mention republishing
results, so ask JPL before any public release that includes saved asteroid data. Our request header does
not carry contact information yet; add it before fetching asteroids.
