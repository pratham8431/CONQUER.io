export interface BoundingBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface LatLng {
  lat: number;
  lng: number;
}

// GeoJSON types (minimal)
export interface GeoJSONPoint {
  type: 'Point';
  coordinates: [number, number]; // [lng, lat]
}

export interface GeoJSONPolygon {
  type: 'Polygon';
  coordinates: [number, number][][];
}

export interface GeoJSONMultiPolygon {
  type: 'MultiPolygon';
  coordinates: [number, number][][][];
}

export interface GeoJSONFeature<G = GeoJSONPolygon | GeoJSONMultiPolygon> {
  type: 'Feature';
  id?: string;
  geometry: G;
  properties: Record<string, unknown>;
}

export interface GeoJSONFeatureCollection<G = GeoJSONPolygon | GeoJSONMultiPolygon> {
  type: 'FeatureCollection';
  features: GeoJSONFeature<G>[];
}
