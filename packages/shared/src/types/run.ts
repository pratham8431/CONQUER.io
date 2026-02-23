export interface RunPoint {
  lat: number;
  lng: number;
  accuracy: number;
  recordedAt: string; // ISO timestamp
}

export interface StartRunResponse {
  runId: string;
}

export interface AddPointsRequest {
  runId: string;
  points: RunPoint[];
}

export interface EndRunRequest {
  runId: string;
}

export interface Run {
  id: string;
  userId: string;
  startTime: string;
  endTime: string | null;
  distance: number | null;
  avgSpeed: number | null;
  maxSpeed: number | null;
  antiCheatScore: number | null;
  status: 'active' | 'completed' | 'failed';
}
