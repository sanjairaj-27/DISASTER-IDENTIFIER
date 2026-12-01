# Disaster Zones — NavIC Disaster Response Command

A responsive, zero-backend disaster assessment and emergency response web application powered by **ISRO NavIC (IRNSS / NVS)** location identification (independent of GPS).

## Features
- **NavIC Location Identifier (Non-GPS):** Encodes and resolves canonical regional IDs (e.g. `NAVIC-IN-TN-130827N-0802707E`), regional grid cells, primary coverage checks (India + 1,500 km), and `L5+S` / `L1+L5` / `S-Band` receiver profiles.
- **Multi-Problem Scenario Switching:** Switch between *Chennai Urban Flood*, *Wayanad Landslide*, *Guwahati River Flood*, and *Puri Cyclone Surge*.
- **Live Geographic Maps & Rescuer Tracking:** Interactive Leaflet map with Street, Satellite Imagery, and Geographic Topo layers, live Rescuer unit (`R`) tracking with click-to-reposition mode, plus an India geographic & NavIC footprint map.
- **UAV Reconnaissance Imagery:** Nadir aerial orthophotos per scenario with toggleable NavIC detection HUD overlays.
- **Security & Accessibility:** Strict CSP, sanitized external CSV/GeoJSON ingestion, CSV formula-injection neutralization, WCAG AA contrast ratios, keyboard navigation, and Light/Dark theme persistence.
- **Verification Tests:** Open `tests.html` to run the NavIC & security test suite.
