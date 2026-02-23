import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import type { GeoJSONFeatureCollection } from '@conquer/shared';

const bboxSchema = z.object({
  bbox: z.string().regex(/^-?\d+\.?\d*,-?\d+\.?\d*,-?\d+\.?\d*,-?\d+\.?\d*$/),
});

export default async function territoriesRoutes(fastify: FastifyInstance) {
  // GET /territories?bbox=west,south,east,north
  fastify.get('/', async (request, reply) => {
    const query = bboxSchema.safeParse(request.query);
    if (!query.success) {
      return reply.code(400).send({
        error: 'bbox query param required: west,south,east,north',
      });
    }

    const [west, south, east, north] = query.data.bbox.split(',').map(Number);

    const result = await db.query<{
      id: string;
      owner_user_id: string;
      handle: string;
      color: string;
      area_m2: number;
      geojson: string;
    }>(
      `SELECT
         t.id,
         t.owner_user_id,
         u.handle,
         u.color,
         t.area_m2,
         ST_AsGeoJSON(t.geom) AS geojson
       FROM territories t
       JOIN users u ON t.owner_user_id = u.id
       WHERE ST_Intersects(
         t.geom,
         ST_MakeEnvelope($1, $2, $3, $4, 4326)
       )`,
      [west, south, east, north]
    );

    const featureCollection: GeoJSONFeatureCollection = {
      type: 'FeatureCollection',
      features: result.rows.map((row) => ({
        type: 'Feature',
        id: row.id,
        geometry: JSON.parse(row.geojson),
        properties: {
          id: row.id,
          ownerUserId: row.owner_user_id,
          handle: row.handle,
          color: row.color,
          areaM2: row.area_m2,
        },
      })),
    };

    return reply.send(featureCollection);
  });
}
