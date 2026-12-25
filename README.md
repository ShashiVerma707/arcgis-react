# Field Atlas

A React and TypeScript mapping workspace using the **ArcGIS Maps SDK for JavaScript** (`@arcgis/core`) and Vite. Load local datasets, inspect them as map layers, and switch between 2D and 3D views.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Install and run

```bash
npm install
npm start
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

You can also use `npm run dev`.

## Production build

```bash
npm run build
npm run preview
```

The production files are generated in `dist/`.

## Add data

Use **Upload data** or drag files into the data panel. Supported formats:

- **CSV**: point data with `latitude` and `longitude` columns. The aliases `lat`/`lon`, `lat`/`lng`, and `y`/`x` are also recognized. Other columns are retained as feature attributes.
- **GeoJSON/JSON**: a GeoJSON `Feature` or `FeatureCollection` containing Point, MultiPoint, LineString, MultiLineString, Polygon, or MultiPolygon geometries in longitude/latitude coordinates.

Files are parsed locally in your browser and are limited to 20 MB. Uploaded layers are kept for the current page session only. Two sample datasets are included in `public/samples/` and can be loaded from the app or downloaded there.

## Basemap

The map uses OpenStreetMap tiles and does not require an ArcGIS API key. An internet connection is needed to load the basemap.

## Project structure

```text
field-atlas/
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig*.json
└── src/
    ├── App.tsx       # ArcGIS map, data workspace and upload UI
    ├── dataImport.ts # CSV and GeoJSON file parsing
    ├── main.tsx      # React entry point
    └── styles.css
public/
└── samples/          # Example CSV and GeoJSON data
```

## Add ArcGIS functionality

Import additional modules from `@arcgis/core`, then create layers, widgets, graphics or UI components inside `src/App.tsx`. See the ArcGIS Maps SDK for JavaScript documentation:
https://developers.arcgis.com/javascript/latest/
