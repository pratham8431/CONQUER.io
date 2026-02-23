export interface TerritoryCapture {
  success: boolean;
  reason?: string;
  capturedAreaM2?: number;
  stolenAreaM2?: number;
  geojson?: string; // raw GeoJSON string for the captured polygon
}

export interface TerritoryFeature {
  id: string;
  ownerUserId: string;
  handle: string;
  color: string;
  areaM2: number;
  geojson: object;
}

export interface LeaderboardEntry {
  userId: string;
  handle: string;
  color: string;
  totalAreaM2: number;
  rank: number;
}

export interface UserProfile {
  id: string;
  handle: string;
  color: string;
  createdAt: string;
  totalAreaM2: number;
  totalRuns: number;
  totalDistanceM: number;
}
