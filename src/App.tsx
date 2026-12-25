import { useEffect, useRef, useState } from "react";

import Map from "@arcgis/core/Map";
import Basemap from "@arcgis/core/Basemap";
import Ground from "@arcgis/core/Ground";
import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import WebTileLayer from "@arcgis/core/layers/WebTileLayer";
import MapView from "@arcgis/core/views/MapView";
import SceneView from "@arcgis/core/views/SceneView";
import { importDataFile, type ImportedDataset } from "./dataImport";
import "@arcgis/core/assets/esri/themes/light/main.css";

type ViewMode = "2d" | "3d";
type Notice = { kind: "success" | "error"; text: string } | null;

const layerColors = ["#2d6cdf", "#d68135", "#28966b", "#9b69c8"];
const samples = [
  {
    name: "India city locations",
    description: "CSV · 6 point features",
    fileName: "india-cities.csv",
    format: "CSV",
  },
  {
    name: "India parks & routes",
    description: "GeoJSON · points, line & polygon",
    fileName: "india-parks.geojson",
    format: "GeoJSON",
  },
];

type DataLayer = ImportedDataset & {
  id: string;
  visible: boolean;
};

function syncDataLayers(
  map: Map,
  datasets: DataLayer[],
  managedLayers: GraphicsLayer[],
) {
  managedLayers.forEach((layer) => map.remove(layer));
  managedLayers.length = 0;

  datasets.forEach((dataset) => {
    const layer = new GraphicsLayer({
      id: `uploaded-${dataset.id}`,
      title: dataset.name,
      visible: dataset.visible,
      graphics: dataset.graphics,
    });
    map.add(layer);
    managedLayers.push(layer);
  });
}

export default function App() {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const viewRef = useRef<MapView | SceneView | null>(null);
  const managedLayersRef = useRef<GraphicsLayer[]>([]);
  const pendingZoomRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadedLayersRef = useRef<DataLayer[]>([]);

  const [mode, setMode] = useState<ViewMode>("2d");
  const [status, setStatus] = useState("Loading map...");
  const [uploadedLayers, setUploadedLayers] = useState<DataLayer[]>([]);
  const [notice, setNotice] = useState<Notice>(null);
  const [isDragging, setIsDragging] = useState(false);

  uploadedLayersRef.current = uploadedLayers;

  useEffect(() => {
    const container = mapElement.current;
    if (!container) return;

    let active = true;
    const osmLayer = new WebTileLayer({
      urlTemplate: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      title: "OpenStreetMap",
      copyright: "© OpenStreetMap contributors",
    });
    const map = new Map({
      basemap: new Basemap({
        title: "OpenStreetMap",
        baseLayers: [osmLayer],
      }),
      ground: new Ground({ layers: [] }),
    });
    const view =
      mode === "3d"
        ? new SceneView({
            container,
            map,
            viewingMode: "global",
            camera: {
              position: { longitude: 78.5, latitude: 22.5, z: 1800000 },
              tilt: 55,
              heading: 0,
            },
          })
        : new MapView({
            container,
            map,
            center: [78.5, 22.5],
            zoom: 4,
            constraints: { minZoom: 2 },
          });

    mapRef.current = map;
    viewRef.current = view;
    syncDataLayers(map, uploadedLayersRef.current, managedLayersRef.current);
    setStatus(mode === "3d" ? "Loading 3D scene..." : "Loading 2D map...");

    Promise.all([view.when(), osmLayer.load()])
      .then(() => {
        if (active) setStatus(mode === "3d" ? "3D Scene Ready" : "2D Map Ready");
      })
      .catch((error: unknown) => {
        console.error("ArcGIS loading error:", error);
        if (active) setStatus("Map loading failed. Check your connection.");
      });

    return () => {
      active = false;
      mapRef.current = null;
      viewRef.current = null;
      managedLayersRef.current = [];
      view.destroy();
    };
  }, [mode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    syncDataLayers(map, uploadedLayers, managedLayersRef.current);
    const zoomId = pendingZoomRef.current;
    if (!zoomId) return;

    const dataset = uploadedLayers.find((item) => item.id === zoomId);
    const view = viewRef.current;
    pendingZoomRef.current = null;
    if (!dataset || !view) return;

    void view
      .when()
      .then(() => view.goTo(dataset.graphics))
      .catch((error: unknown) => {
        console.error("Could not zoom to uploaded data:", error);
        if (viewRef.current === view) {
          setNotice({ kind: "error", text: "The data loaded, but the map could not zoom to it." });
        }
      });
  }, [uploadedLayers]);

  async function addFiles(files: File[]) {
    if (files.length === 0) return;

    const added: DataLayer[] = [];
    const errors: string[] = [];
    for (const file of files) {
      try {
        const color = layerColors[(uploadedLayersRef.current.length + added.length) % layerColors.length];
        const dataset = await importDataFile(file, color);
        added.push({
          ...dataset,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          visible: true,
        });
      } catch (error) {
        errors.push(`${file.name}: ${error instanceof Error ? error.message : "Could not read this file."}`);
      }
    }

    if (added.length > 0) {
      pendingZoomRef.current = added[added.length - 1].id;
      setUploadedLayers((current) => [...current, ...added]);
    }
    if (errors.length > 0) {
      setNotice({ kind: "error", text: errors.join(" ") });
    } else if (added.length > 0) {
      const featureCount = added.reduce((total, item) => total + item.featureCount, 0);
      setNotice({
        kind: "success",
        text: `${added.length} ${added.length === 1 ? "file" : "files"} added · ${featureCount} features mapped.`,
      });
    }
  }

  async function loadSample(fileName: string) {
    try {
      const response = await fetch(`/samples/${fileName}`);
      if (!response.ok) throw new Error(`Sample file could not be loaded (${response.status}).`);
      const blob = await response.blob();
      await addFiles([new File([blob], fileName, { type: blob.type })]);
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error ? error.message : "Could not load this sample.",
      });
    }
  }

  function handleFileSelection(event: React.ChangeEvent<HTMLInputElement>) {
    void addFiles(Array.from(event.currentTarget.files ?? []));
    event.currentTarget.value = "";
  }

  function toggleLayer(id: string) {
    setUploadedLayers((current) =>
      current.map((layer) => (layer.id === id ? { ...layer, visible: !layer.visible } : layer)),
    );
  }

  function removeLayer(id: string) {
    setUploadedLayers((current) => current.filter((layer) => layer.id !== id));
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Field Atlas home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" /><path d="M9 3v15m6-12v15" /></svg>
          </span>
          <span>
            <span className="brand-name">Field Atlas</span>
            <span className="brand-subtitle">A workspace for your map data</span>
          </span>
        </a>

        <div className="header-actions">
          <div className="view-switch" role="group" aria-label="Select map view">
            <button type="button" className={mode === "2d" ? "active" : ""} aria-pressed={mode === "2d"} onClick={() => setMode("2d")}>
              2D map
            </button>
            <button type="button" className={mode === "3d" ? "active" : ""} aria-pressed={mode === "3d"} onClick={() => setMode("3d")}>
              3D scene
            </button>
          </div>
          <div className="status" role="status">
            <span className={status.includes("failed") ? "status-dot error" : "status-dot"} />
            {status}
          </div>
        </div>
      </header>

      <section className="workspace">
        <aside className="data-panel" aria-label="Map data workspace">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">YOUR WORKSPACE</p>
              <h1>Map data</h1>
            </div>
            <span className="layer-count">{uploadedLayers.length.toString().padStart(2, "0")}</span>
          </div>

          <button className="upload-button" type="button" onClick={() => fileInputRef.current?.click()}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 13V3m0 0L6.5 6.5M10 3l3.5 3.5M3.5 12.5v3A1.5 1.5 0 0 0 5 17h10a1.5 1.5 0 0 0 1.5-1.5v-3" /></svg>
            Upload data
          </button>
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept=".csv,.geojson,.json,text/csv,application/geo+json,application/json"
            multiple
            onChange={handleFileSelection}
            aria-label="Choose CSV or GeoJSON files"
          />

          <div
            className={`drop-zone${isDragging ? " dragging" : ""}`}
            onDragEnter={(event) => { event.preventDefault(); setIsDragging(true); }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setIsDragging(false);
              void addFiles(Array.from(event.dataTransfer.files));
            }}
          >
            <span>or drop files here</span>
            <span className="file-types">CSV · GeoJSON · JSON</span>
          </div>

          {notice && (
            <div className={`notice ${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
              <span>{notice.text}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message">×</button>
            </div>
          )}

          <div className="section-heading">
            <h2>Layers</h2>
            <span>{uploadedLayers.length}</span>
          </div>
          <div className="layer-list">
            {uploadedLayers.length === 0 ? (
              <div className="empty-layers">
                <span className="empty-layer-icon" aria-hidden="true">＋</span>
                <p>Your map is ready for data.</p>
                <span>Upload a file or try a sample below.</span>
              </div>
            ) : (
              uploadedLayers.map((layer) => (
                <div className={`layer-item${layer.visible ? "" : " muted"}`} key={layer.id}>
                  <span className="layer-swatch" style={{ backgroundColor: layer.color }} />
                  <button
                    className="layer-toggle"
                    type="button"
                    aria-label={`${layer.visible ? "Hide" : "Show"} ${layer.name}`}
                    aria-pressed={layer.visible}
                    onClick={() => toggleLayer(layer.id)}
                  >
                    <span className={`visibility-icon${layer.visible ? "" : " hidden"}`} aria-hidden="true" />
                  </button>
                  <span className="layer-info">
                    <strong title={layer.name}>{layer.name}</strong>
                    <span>{layer.format} · {layer.featureCount} {layer.featureCount === 1 ? "feature" : "features"}</span>
                  </span>
                  <button className="remove-layer" type="button" aria-label={`Remove ${layer.name}`} onClick={() => removeLayer(layer.id)}>×</button>
                </div>
              ))
            )}
          </div>

          <div className="samples-section">
            <div className="section-heading">
              <h2>Sample data</h2>
              <span className="sample-tag">TRY IT</span>
            </div>
            <p className="section-description">Explore the map with a ready-made dataset.</p>
            <div className="sample-list">
              {samples.map((sample) => (
                <article className="sample-card" key={sample.fileName}>
                  <span className="sample-file-icon">{sample.format === "CSV" ? "CSV" : "GEO"}</span>
                  <div className="sample-info">
                    <strong>{sample.name}</strong>
                    <span>{sample.description}</span>
                  </div>
                  <button type="button" onClick={() => void loadSample(sample.fileName)} aria-label={`Load ${sample.name} sample`}>＋</button>
                  <a href={`/samples/${sample.fileName}`} download aria-label={`Download ${sample.name} sample`}>↓</a>
                </article>
              ))}
            </div>
          </div>
          <p className="privacy-note"><span aria-hidden="true">◈</span> Your files stay in this browser session.</p>
        </aside>

        <section className="map-panel" aria-label="Interactive ArcGIS map">
          <div className="map-toolbar">
            <span className="map-kicker"><span className="map-live-dot" />LIVE MAP</span>
            <span>{uploadedLayers.length} {uploadedLayers.length === 1 ? "layer" : "layers"} · {uploadedLayers.reduce((sum, layer) => sum + layer.featureCount, 0)} features</span>
          </div>
          <div className="map-view" ref={mapElement} />
          <div className="osm-attribution">
            © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>
          </div>
        </section>
      </section>

      <footer className="footer">
        <span>FIELD ATLAS <span className="footer-divider">/</span> POWERED BY ARCGIS</span>
        <span>Import CSV and GeoJSON · Explore in 2D or 3D</span>
      </footer>
    </main>
  );
}
