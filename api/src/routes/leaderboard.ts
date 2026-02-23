import type { FastifyInstance } from 'fastify';
import { db } from '../db/client.js';
import type { LeaderboardEntry } from '@conquer/shared';

export default async function leaderboardRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (_request, reply) => {
    const result = await db.query<{
      user_id: string;
      handle: string;
      color: string;
      total_area_m2: number;
    }>(
      `SELECT
         l.user_id,
         u.handle,
         u.color,
         l.total_area_m2
       FROM leaderboard_totals l
       JOIN users u ON l.user_id = u.id
       ORDER BY l.total_area_m2 DESC
       LIMIT 50`
    );

    const entries: LeaderboardEntry[] = result.rows.map((row, index) => ({
      userId: row.user_id,
      handle: row.handle,
      color: row.color,
      totalAreaM2: row.total_area_m2,
      rank: index + 1,
    }));

    return reply.send(entries);
  });
}
