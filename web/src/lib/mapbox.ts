export const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? '';
export const MAP_STYLE = 'mapbox://styles/mapbox/streets-v12';
export const DEFAULT_ZOOM = 15;
export const DEFAULT_CENTER: [number, number] = [0, 0]; // overridden by GPS on load
