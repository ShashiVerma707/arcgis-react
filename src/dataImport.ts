import Graphic from "@arcgis/core/Graphic";
import Point from "@arcgis/core/geometry/Point";
import Multipoint from "@arcgis/core/geometry/Multipoint";
import Polygon from "@arcgis/core/geometry/Polygon";
import Polyline from "@arcgis/core/geometry/Polyline";
import SimpleFillSymbol from "@arcgis/core/symbols/SimpleFillSymbol";
import SimpleLineSymbol from "@arcgis/core/symbols/SimpleLineSymbol";
import SimpleMarkerSymbol from "@arcgis/core/symbols/SimpleMarkerSymbol";
import type Geometry from "@arcgis/core/geometry/Geometry";

export type ImportedDataset = {
  name: string;
  format: "CSV" | "GeoJSON";
  featureCount: number;
  color: string;
  graphics: Graphic[];
};

type Attributes = Record<string, string | number | boolean | null>;
type Position = [number, number];

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  row.push(cell);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  if (quoted) throw new Error("CSV has an unclosed quoted field.");
  return rows;
}

function coordinateColumns(headers: string[]) {
  const normalized = headers.map((header) => header.trim().toLowerCase().replace(/[\s_-]/g, ""));
  const find = (names: string[]) => normalized.findIndex((header) => names.includes(header));
  const latitude = find(["latitude", "lat", "y"]);
  const longitude = find(["longitude", "lon", "lng", "long", "x"]);
  if (latitude < 0 || longitude < 0 || latitude === longitude) {
    throw new Error("CSV needs latitude/longitude columns (or lat/lon, y/x).");
  }
  return { latitude, longitude };
}

function parseCsvFeatures(text: string, color: string): Graphic[] {
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) throw new Error("CSV must include a header and at least one data row.");

  const headers = rows[0];
  const coordinates = coordinateColumns(headers);
  const graphics: Graphic[] = [];

  rows.slice(1).forEach((row, index) => {
    if (row[coordinates.longitude]?.trim() === "" || row[coordinates.latitude]?.trim() === "") {
      throw new Error(`Row ${index + 2} is missing longitude or latitude.`);
    }
    const longitude = Number(row[coordinates.longitude]);
    const latitude = Number(row[coordinates.latitude]);
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude) || Math.abs(longitude) > 180 || Math.abs(latitude) > 90) {
      throw new Error(`Row ${index + 2} has invalid longitude or latitude.`);
    }

    const attributes: Attributes = {};
    headers.forEach((header, column) => {
      if (header.trim()) attributes[header.trim()] = row[column] ?? "";
    });
    graphics.push(
      new Graphic({
        geometry: new Point({ longitude, latitude }),
        attributes,
        symbol: new SimpleMarkerSymbol({
          style: "circle",
          color,
          size: 10,
          outline: { color: "#ffffff", width: 1.5 },
        }),
      }),
    );
  });

  if (graphics.length === 0) throw new Error("CSV does not contain any mappable rows.");
  return graphics;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toPosition(value: unknown): Position {
  if (!Array.isArray(value) || value.length < 2) throw new Error("GeoJSON contains an invalid coordinate.");
  const longitude = Number(value[0]);
  const latitude = Number(value[1]);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude) || Math.abs(longitude) > 180 || Math.abs(latitude) > 90) {
    throw new Error("GeoJSON coordinates must be valid longitude/latitude values.");
  }
  return [longitude, latitude];
}

function toPositions(value: unknown): Position[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error("GeoJSON contains an empty coordinate set.");
  return value.map(toPosition);
}

function symbolFor(geometry: Geometry, color: string) {
  if (geometry.type === "point" || geometry.type === "multipoint") {
    return new SimpleMarkerSymbol({
      style: "circle",
      color,
      size: 9,
      outline: { color: "#ffffff", width: 1.5 },
    });
  }
  if (geometry.type === "polyline") return new SimpleLineSymbol({ color, width: 2.5 });
  const red = Number.parseInt(color.slice(1, 3), 16);
  const green = Number.parseInt(color.slice(3, 5), 16);
  const blue = Number.parseInt(color.slice(5, 7), 16);
  return new SimpleFillSymbol({
    color: [red, green, blue, 0.16],
    outline: { color, width: 2 },
  });
}

function makeGraphic(geometry: Geometry, attributes: Attributes, color: string) {
  return new Graphic({ geometry, attributes, symbol: symbolFor(geometry, color) });
}

function parseGeoJsonGeometry(geometryValue: unknown, attributes: Attributes, color: string): Graphic[] {
  if (!isRecord(geometryValue) || typeof geometryValue.type !== "string") {
    throw new Error("GeoJSON feature has no supported geometry.");
  }
  const coordinates = geometryValue.coordinates;
  switch (geometryValue.type) {
    case "Point": {
      const [longitude, latitude] = toPosition(coordinates);
      return [makeGraphic(new Point({ longitude, latitude }), attributes, color)];
    }
    case "MultiPoint": {
      if (!Array.isArray(coordinates) || coordinates.length === 0) throw new Error("GeoJSON contains an empty multipoint.");
      const points = coordinates.map(toPosition);
      return [makeGraphic(new Multipoint({ points }), attributes, color)];
    }
    case "LineString": {
      const paths = [toPositions(coordinates)];
      return [makeGraphic(new Polyline({ paths }), attributes, color)];
    }
    case "MultiLineString": {
      if (!Array.isArray(coordinates) || coordinates.length === 0) throw new Error("GeoJSON contains an empty multiline.");
      const paths = coordinates.map(toPositions);
      return [makeGraphic(new Polyline({ paths }), attributes, color)];
    }
    case "Polygon": {
      if (!Array.isArray(coordinates) || coordinates.length === 0) throw new Error("GeoJSON contains an empty polygon.");
      const rings = coordinates.map(toPositions);
      return [makeGraphic(new Polygon({ rings }), attributes, color)];
    }
    case "MultiPolygon": {
      if (!Array.isArray(coordinates) || coordinates.length === 0) throw new Error("GeoJSON contains an empty multipolygon.");
      return coordinates.map((polygon) => {
        if (!Array.isArray(polygon) || polygon.length === 0) throw new Error("GeoJSON contains an empty polygon.");
        const rings = polygon.map(toPositions);
        return makeGraphic(new Polygon({ rings }), attributes, color);
      });
    }
    default:
      throw new Error(`GeoJSON geometry type "${geometryValue.type}" is not supported.`);
  }
}

function geoJsonAttributes(value: unknown): Attributes {
  if (!isRecord(value)) return {};
  const attributes: Attributes = {};
  Object.entries(value).forEach(([key, item]) => {
    if (item === null || typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
      attributes[key] = item;
    } else if (item !== undefined) {
      attributes[key] = JSON.stringify(item);
    }
  });
  return attributes;
}

function parseGeoJson(text: string, color: string): Graphic[] {
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw new Error("File is not valid JSON.");
  }
  if (!isRecord(input)) throw new Error("GeoJSON must be a Feature or FeatureCollection.");
  const features =
    input.type === "FeatureCollection"
      ? input.features
      : input.type === "Feature"
        ? [input]
        : null;
  if (!Array.isArray(features)) throw new Error("GeoJSON must be a Feature or FeatureCollection.");

  const graphics: Graphic[] = [];
  features.forEach((feature, index) => {
    if (!isRecord(feature) || feature.type !== "Feature") {
      throw new Error(`GeoJSON item ${index + 1} is not a Feature.`);
    }
    graphics.push(...parseGeoJsonGeometry(feature.geometry, geoJsonAttributes(feature.properties), color));
  });
  if (graphics.length === 0) throw new Error("GeoJSON does not contain any mappable features.");
  return graphics;
}

export async function importDataFile(file: File, color: string): Promise<ImportedDataset> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension !== "csv" && extension !== "json" && extension !== "geojson") {
    throw new Error("Choose a .csv, .geojson, or .json file.");
  }
  if (file.size === 0) throw new Error("File is empty.");
  if (file.size > 20 * 1024 * 1024) throw new Error("Files must be smaller than 20 MB.");

  const text = await file.text();
  const format = extension === "csv" ? "CSV" : "GeoJSON";
  const graphics = format === "CSV" ? parseCsvFeatures(text, color) : parseGeoJson(text, color);
  return {
    name: file.name,
    format,
    featureCount: graphics.length,
    color,
    graphics,
  };
}
