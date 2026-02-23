import type { Pool } from 'pg';
import type { RunPoint } from '@conquer/shared';
import { MAX_GPS_ACCURACY_M } from '@conquer/shared';

export async function startRun(db: Pool, userId: string): Promise<string> {
  const result = await db.query<{ id: string }>(
    `INSERT INTO runs (user_id, start_time, status)
     VALUES ($1, NOW(), 'active')
     RETURNING id`,
    [userId]
  );
  return result.rows[0].id;
}

export async function addPoints(
  db: Pool,
  runId: string,
  userId: string,
  points: RunPoint[]
): Promise<void> {
  // Verify run belongs to user and is still active
  const check = await db.query<{ user_id: string; status: string }>(
    'SELECT user_id, status FROM runs WHERE id = $1',
    [runId]
  );
  if (!check.rows[0]) throw new Error('run_not_found');
  if (check.rows[0].user_id !== userId) throw new Error('run_not_owned');
  if (check.rows[0].status !== 'active') throw new Error('run_not_active');

  // Filter out low-accuracy points
  const validPoints = points.filter((p) => p.accuracy <= MAX_GPS_ACCURACY_M);
  if (validPoints.length === 0) return;

  // Build batch insert
  // Per point: $1=run_id, $2=recorded_at, $3=accuracy, $4=lng, $5=lat
  // ST_MakePoint(lng, lat) — X=longitude, Y=latitude
  const params: unknown[] = [];
  const rows: string[] = [];
  validPoints.forEach((p, i) => {
    const b = i * 5;
    rows.push(
      `($${b + 1}, $${b + 2}, $${b + 3}, ST_SetSRID(ST_MakePoint($${b + 4}, $${b + 5}), 4326))`
    );
    params.push(runId, p.recordedAt, p.accuracy, p.lng, p.lat);
  });

  await db.query(
    `INSERT INTO run_points (run_id, recorded_at, accuracy, geom) VALUES ${rows.join(', ')}`,
    params
  );
}
