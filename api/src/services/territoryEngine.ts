import type { Pool, PoolClient } from 'pg';
import { MIN_AREA_M2, GEOMETRY_SIMPLIFY_TOLERANCE } from '@conquer/shared';
import { validateRun, type RawPoint } from '../utils/antiCheat.js';
import type { TerritoryCapture } from '@conquer/shared';

interface RawPointRow {
  lng: number;
  lat: number;
  accuracy: number;
  recorded_at: Date;
}

/**
 * Atomic territory capture transaction.
 * Called after POST /runs/end.
 */
export async function processTerritoryCapture(
  db: Pool,
  runId: string,
  userId: string
): Promise<TerritoryCapture> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // 1. Load run points ordered by time
    const pointsResult = await client.query<RawPointRow>(
      `SELECT
         ST_X(geom) AS lng,
         ST_Y(geom) AS lat,
         accuracy,
         recorded_at
       FROM run_points
       WHERE run_id = $1
       ORDER BY recorded_at ASC`,
      [runId]
    );

    const rawPoints: RawPoint[] = pointsResult.rows.map((r) => ({
      lat: r.lat,
      lng: r.lng,
      accuracy: r.accuracy,
      recorded_at: r.recorded_at,
    }));

    // 2. Anti-cheat validation
    const validation = validateRun(rawPoints);
    if (!validation.valid) {
      await client.query(
        `UPDATE runs SET status = 'failed', end_time = NOW() WHERE id = $1`,
        [runId]
      );
      await client.query('COMMIT');
      return { success: false, reason: validation.reason };
    }

    // 3. Build WKT polygon from GPS trace
    // Close the ring by repeating first point
    const coordPairs = rawPoints.map((p) => `${p.lng} ${p.lat}`);
    coordPairs.push(coordPairs[0]); // close ring
    const polygonWKT = `POLYGON((${coordPairs.join(',')}))`;

    // 4. Validate + simplify geometry, compute area
    const geomResult = await client.query<{ geojson: string; area_m2: number }>(
      `SELECT
         ST_AsGeoJSON(
           ST_Simplify(
             ST_MakeValid(ST_GeomFromText($1, 4326)),
             $2
           )
         ) AS geojson,
         ST_Area(
           ST_Transform(
             ST_MakeValid(ST_GeomFromText($1, 4326)),
             3857
           )
         ) AS area_m2`,
      [polygonWKT, GEOMETRY_SIMPLIFY_TOLERANCE]
    );

    const { geojson, area_m2 } = geomResult.rows[0];

    if (area_m2 < MIN_AREA_M2) {
      await client.query(
        `UPDATE runs SET status = 'failed', end_time = NOW() WHERE id = $1`,
        [runId]
      );
      await client.query('COMMIT');
      return { success: false, reason: 'area_too_small' };
    }

    // 5. Find all overlapping territories owned by OTHER users (lock for update)
    const overlapsResult = await client.query<{
      id: string;
      owner_user_id: string;
      area_m2: number;
    }>(
      `SELECT id, owner_user_id, area_m2
       FROM territories
       WHERE ST_Intersects(geom, ST_MakeValid(ST_GeomFromText($1, 4326)))
         AND owner_user_id != $2
       FOR UPDATE`,
      [polygonWKT, userId]
    );

    let stolenAreaTotal = 0;

    // 6. For each overlapping territory: compute difference and update/delete
    for (const overlap of overlapsResult.rows) {
      const diffResult = await client.query<{
        remaining_geojson: string | null;
        remaining_area: number;
      }>(
        `SELECT
           CASE
             WHEN ST_IsEmpty(
               ST_MakeValid(ST_Difference(t.geom, ST_MakeValid(ST_GeomFromText($2, 4326))))
             ) THEN NULL
             ELSE ST_AsGeoJSON(
               ST_MakeValid(ST_Difference(t.geom, ST_MakeValid(ST_GeomFromText($2, 4326))))
             )
           END AS remaining_geojson,
           ST_Area(
             ST_Transform(
               ST_MakeValid(ST_Difference(t.geom, ST_MakeValid(ST_GeomFromText($2, 4326)))),
               3857
             )
           ) AS remaining_area
         FROM territories t
         WHERE t.id = $1`,
        [overlap.id, polygonWKT]
      );

      const { remaining_geojson, remaining_area } = diffResult.rows[0];

      if (!remaining_geojson || remaining_area < 1) {
        // Entire territory consumed — delete it
        await client.query('DELETE FROM territories WHERE id = $1', [overlap.id]);
      } else {
        // Update victim with remaining geometry
        await client.query(
          `UPDATE territories
           SET geom = ST_Multi(ST_MakeValid(ST_GeomFromGeoJSON($1))),
               area_m2 = $2
           WHERE id = $3`,
          [remaining_geojson, remaining_area, overlap.id]
        );
      }

      stolenAreaTotal += overlap.area_m2 - Math.max(remaining_area, 0);

      // Refresh victim's leaderboard total
      await client.query('SELECT refresh_leaderboard($1)', [overlap.owner_user_id]);
    }

    // 7. Merge or insert territory for current user
    const existingResult = await client.query<{ id: string }>(
      `SELECT id FROM territories WHERE owner_user_id = $1 LIMIT 1 FOR UPDATE`,
      [userId]
    );

    if (existingResult.rows.length > 0) {
      // Merge new polygon into existing MultiPolygon via ST_Union
      await client.query(
        `UPDATE territories
         SET
           geom = ST_Multi(
             ST_MakeValid(
               ST_Union(geom, ST_MakeValid(ST_GeomFromText($1, 4326)))
             )
           ),
           area_m2 = ST_Area(
             ST_Transform(
               ST_MakeValid(ST_Union(geom, ST_MakeValid(ST_GeomFromText($1, 4326)))),
               3857
             )
           ),
           last_defended_at = NOW()
         WHERE id = $2`,
        [polygonWKT, existingResult.rows[0].id]
      );
    } else {
      // First territory for this user
      await client.query(
        `INSERT INTO territories (owner_user_id, geom, area_m2)
         VALUES (
           $1,
           ST_Multi(ST_MakeValid(ST_GeomFromText($2, 4326))),
           $3
         )`,
        [userId, polygonWKT, area_m2]
      );
    }

    // 8. Mark run as completed
    await client.query(
      `UPDATE runs
       SET status = 'completed',
           end_time = NOW(),
           distance = $2,
           avg_speed = $3,
           max_speed = $4,
           anti_cheat_score = $5
       WHERE id = $1`,
      [
        runId,
        validation.distance,
        validation.avgSpeed,
        validation.maxSpeed,
        validation.antiCheatScore,
      ]
    );

    // 9. Refresh winner's leaderboard
    await client.query('SELECT refresh_leaderboard($1)', [userId]);

    await client.query('COMMIT');

    return {
      success: true,
      capturedAreaM2: area_m2,
      stolenAreaM2: stolenAreaTotal,
      geojson,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
