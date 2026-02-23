import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import type { UserProfile } from '@conquer/shared';

const paramsSchema = z.object({
  id: z.string().uuid(),
});

export default async function userRoutes(fastify: FastifyInstance) {
  fastify.get('/:id', async (request, reply) => {
    const params = paramsSchema.safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: 'Invalid user id' });
    }

    const result = await db.query<{
      id: string;
      handle: string;
      color: string;
      created_at: string;
      total_area_m2: number | null;
      total_runs: string;
      total_distance_m: number | null;
    }>(
      `SELECT
         u.id,
         u.handle,
         u.color,
         u.created_at,
         l.total_area_m2,
         COUNT(r.id)       AS total_runs,
         SUM(r.distance)   AS total_distance_m
       FROM users u
       LEFT JOIN leaderboard_totals l ON l.user_id = u.id
       LEFT JOIN runs r ON r.user_id = u.id AND r.status = 'completed'
       WHERE u.id = $1
       GROUP BY u.id, l.total_area_m2`,
      [params.data.id]
    );

    if (!result.rows[0]) {
      return reply.code(404).send({ error: 'user_not_found' });
    }

    const row = result.rows[0];
    const profile: UserProfile = {
      id: row.id,
      handle: row.handle,
      color: row.color,
      createdAt: row.created_at,
      totalAreaM2: row.total_area_m2 ?? 0,
      totalRuns: parseInt(row.total_runs, 10),
      totalDistanceM: row.total_distance_m ?? 0,
    };

    return reply.send(profile);
  });
}
