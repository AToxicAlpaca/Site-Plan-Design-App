# Site plan design app

A web app for planning Launch Canada Advanced launch and static test sites, built for Arbalest Rocketry.

1. **Set the origin** for your team's area: paste coordinates from Google Maps (right-click the spot and click the coordinates to copy them). Decimal degrees, degrees-minutes-seconds and Maps links all work. The Launch Canada launch site is a preset, and moving the origin can carry your whole layout with it.
2. **Place every element** the Launch Canada site plan must show (R&R 2026 R3 §5.9): launch towers, LC pads, test stands, trailers, blast deflectors (with direction), anchors and guy wires, GSE, plumbing, control and power wiring, generators, antenna towers, oxidizer and gas cylinders, fuels, pyrotechnics, storage and marshalling areas, safety gear, berms, ditches, trenches, walls, buried cable runs, vehicle routes and parking, tents, the launch control point, personnel areas and vegetation clear zones. Each has an icon. Common fuels, oxidizers, gases, pyrotechnics and vehicles are in dropdowns with an "Other" choice, and **Other item / line / area** covers anything not listed (you mark whether it is flammable, an ignition source, occupied or hazardous, and the checks use that).
3. **Check safety distances** as you work. Every finding names the rule it comes from.
4. **Plan personnel**: roles, activities, PPE, and each person's station in setup, Yellow flag, Red flag and at T−0.
5. **Export**: map image (PNG) with title block and scale, printable report (print to PDF), site plan file (JSON), GeoJSON for Google Earth or QGIS, inventory and element schedule (CSV), and the sand-table model (STL at 1 in : 0.2 mm) that Launch Canada asks for.

Side panels collapse and resize (drag their inner edge, or focus it and use the arrow keys), and element groups, checks and the zone legend fold away. Plans save in the browser automatically. Use **Export and files → Download site plan file** to keep or share one.

## Imagery

Pick the background with the **Imagery** button at the top right of the map. The choice is saved in your browser, not in the plan file.

| Source | Detail | Date | Notes |
|---|---|---|---|
| Esri World Imagery | about 0.5 m | varies; **November 2011** at the Launch Canada site | Default. Sharp but old in rural Canada. |
| Ontario aerial photography ([LIO Imagery Web Map Service](https://geohub.lio.gov.on.ca/)) | about 0.4 m at the site | varies by area; Forest Resources Inventory flights from 2018 around Timmins | Ontario only. Open Government Licence – Ontario. At the Launch Canada site it was flown before the clearing. |
| Sentinel-2 cloudless 2025 ([EOX](https://cloudless.eox.at)) | 10 m | summer 2025 | Newest free imagery. Shows current roads and clearings, not equipment. CC BY-NC-SA 4.0 (non-commercial). |
| Google satellite ([Map Tiles API](https://developers.google.com/maps/documentation/tile/satellite)) | matches Google Maps | matches Google Maps | Needs your own API key with the Map Tiles API turned on. Google gives 100,000 tiles a month free but requires a billing account. The key stays in your browser's storage only; restrict it in Google Cloud to the app's web address. Google's terms don't allow exporting its tiles, so image exports leave the imagery out; the credit is shown as the text "Google Maps" with Google's copyright for the view. |

Image exports draw the imagery shown on the map, with its credit in the title block.

At the Launch Canada site, Sentinel-2's yearly mosaics show the access roads cut in 2020 and the area logged in 2021, so imagery older than that (Esri, Ontario) shows forest there.

### Your own image

**Imagery → Add your own image** lines up any north-up picture on the plan: a screenshot of Google Maps in satellite view (the most current free option), a drone photo, or a site map. Mark two landmarks far apart on the image and paste each one's coordinates (right-click the spot in Google Maps and click the coordinates to copy them). The app works out position and scale, warns if the two points disagree, and shows the image over the imagery with adjustable opacity. It is kept in the browser (IndexedDB), not in the plan file, and image exports include it with the credit you enter. Use it within the terms of whoever made the image.

## Rules the checks use

| Check | Source |
|---|---|
| Personnel safe distance by total impulse, single or complex | Tripoli Unified Safety Code 2.0 §13-17 |
| Range safety personnel at half distance with RSO approval | Tripoli USC §13-15 |
| Flammable clear radius around the pad (+50% for sparky motors), 15 m diameter under liquid motors | Tripoli USC §13-14.2, §7-13.2 |
| Public and property distance: greater of 457 m and ¼ of maximum altitude | Tripoli USC §13-16.1 |
| No persons in the safe distance while a flight tank is pressurized | Tripoli USC §7-13.1 |
| Arm only with everyone at least 15 m away | LC DTEG R4 R2.3.2 |
| Team launch control reaches at least 914 m (3000 ft) | LC DTEG R4 R11.2.3 |
| Overpressure and fragment clear zones for pressure vessels and SRAD propulsion | LC DTEG R4 R12.2.4 → FAA 437.53-1: 1.0 psi at 45 ft/lb^⅓, hazardous fragment distance −1133.9 + 389 ln W ft for W ≥ 100 lb; stored gas energy by the Brode equation |
| No ignition sources within 12 ft (3.7 m) of pyrotechnics; no smoking within 25 ft (7.6 m) | LC DTEG R4 R12.3.18; Tripoli USC §13-14.1 |
| Fire extinguisher present for pyrotechnic operations | LC DTEG R4 R12.3.17 |
| At most five Red flag arming crew; everyone at the launch control point at T−0 | LC DTEG 2026 Supplement 5.1.4 |
| One point of contact, a safety officer, buddy system for pyrotechnics, PPE per activity | Supplement 5.2.2; DTEG §12.1, R12.3.10–R12.3.16 |
| Itemized energetics, anchors, terrain construction methods, safety gear | LC R&R §5.9 |

Rule citations are kept out of the on-screen menus to reduce clutter: hover a check to see its source, and the printable report lists every source. The rules live in [`src/domain/rules.ts`](src/domain/rules.ts) and [`src/domain/analysis.ts`](src/domain/analysis.ts), with tests beside them. Below 45 kg (100 lb) TNT equivalent the FAA guide gives no fragment formula, so the app asks for the team's own fragment distance. The Launch Director or RSO may always require more (Tripoli USC §8-2).

## Develop

```sh
npm install
npm run dev     # http://localhost:5173
npm test
npm run build
```

React, TypeScript, Vite and Leaflet, with Lucide icons. Imagery sources are in [`src/map/imagery.ts`](src/map/imagery.ts). The GitHub Actions workflow tests every pull request and deploys `main` to GitHub Pages (turn Pages on under **Settings → Pages → Source: GitHub Actions**).

## Style

Follows the [Arbalest Rocketry style guide](https://github.com/Arbalest-Rocketry/Arbalest-Rocketry-Style-Guide): tokens are copied into [`src/styles/tokens.css`](src/styles/tokens.css), with Tomorrow, IBM Plex Sans and IBM Plex Mono self-hosted.

Assumptions to confirm with the guide's owners:

- The app shows hazard status, so it follows the **operational** colour rules (`COL-06`, `APP-01`): red means warning only, amber caution, cyan selected. Brand red is not used as an accent, and focus rings are white (dark) or black (light) instead of Signal Red.
- Dark by default, with a high-contrast **Daylight mode** for use outdoors.
- The header uses the interim 64 px roundel from the guide's `assets/logo`, unaltered, until a mono-white roundel exists.
