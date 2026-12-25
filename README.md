# MDU Campus 3D

Walk or fly around the Mälardalen University campus in Västerås in 3D, right in the browser.

**Live:** https://mohkhalifa90.github.io/mdu-campus-3d/

- **Fly:** drag to turn, scroll or pinch to zoom, click a building for its name.
- **Walk:** click the view, then W A S D to walk and the mouse to look (on a phone: left stick to walk, drag to look).
- MDU buildings (U and T, R, Kårhuset) are labelled and link to [Campus Navigator](https://mohkhalifa90.github.io/mdu-navigator-v0.2/) for rooms, floor plans and routes.
- Something wrong or missing? Press **R** in the page to send a report.

## How it is built

- Buildings, roads, paths, parking, water and parks come from an OpenStreetMap export (`data/osm/vasteras.osm`).
- `tools/osm2json.py` turns the export into `data/vasteras.json` (metres around the campus centre).
- `js/main.js` draws it with [three.js](https://threejs.org) (bundled in `vendor/`, MIT licence).
- Heights: MDU buildings use their floor count; other buildings use OSM `height` or `building:levels` where present, otherwise an estimate by type. Trees are decoration only.

To update the map: export a new `.osm` from openstreetmap.org, then run
`python3 tools/osm2json.py data/osm/vasteras.osm data/vasteras.json`.

## Credits

Unofficial student project, not affiliated with Mälardalen University.
Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence.

© 2026 Mohammed Ali & Salam Raei
