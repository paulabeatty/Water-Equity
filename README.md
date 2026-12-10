# Water Equity Atlas

An interactive static map pilot for Maricopa County public water service areas.
It combines illustrative public water boundaries with EPA-style violation summaries
and heat/drought vulnerability indicators.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Data notice

The bundled dataset is a demonstration. Its service-area polygons, PWSIDs,
violation summaries, and vulnerability scores are illustrative. Replace
`data/maricopa-pilot.json` with validated sources before using the map for
policy, compliance, or community decisions.

The map uses Leaflet and OpenStreetMap tiles. It requires internet access to
load the map library, tiles, and web fonts.