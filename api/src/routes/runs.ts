import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { startRun, addPoints } from '../services/runService.js';
import { processTerritoryCapture } from '../services/territoryEngine.js';
import type { AuthPayload } from '@conquer/shared';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AuthPayload;
    user: AuthPayload;
  }
}

const addPointsSchema = z.object({
  runId: z.string().uuid(),
  points: z
    .array(
      z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        accuracy: z.number().positive(),
        recordedAt: z.string().datetime(),
      })
    )
    .min(1)
    .max(100),
});

const endRunSchema = z.object({
  runId: z.string().uuid(),
});

export default async function runRoutes(fastify: FastifyInstance) {
  // All run routes require authentication
  fastify.addHook('onRequest', fastify.authenticate);

  // POST /runs/start
  fastify.post('/start', async (request, reply) => {
    const { userId } = request.user;
    const runId = await startRun(db, userId);
    return reply.code(201).send({ runId });
  });

  // POST /runs/point  (accepts batched points)
  fastify.post('/point', async (request, reply) => {
    const body = addPointsSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: 'Invalid input', details: body.error.flatten() });
    }

    const { userId } = request.user;
    const { runId, points } = body.data;

    try {
      await addPoints(db, runId, userId, points);
      return reply.send({ ok: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (['run_not_found', 'run_not_owned', 'run_not_active'].includes(msg)) {
        return reply.code(422).send({ error: msg });
      }
      fastify.log.error(err);
      return reply.code(500).send({ error: 'internal_error' });
    }
  });

  // POST /runs/end  — triggers territory engine
  fastify.post('/end', async (request, reply) => {
    const body = endRunSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: 'Invalid input' });
    }

    const { userId } = request.user;
    const { runId } = body.data;

    try {
      const result = await processTerritoryCapture(db, runId, userId);
      const statusCode = result.success ? 200 : 422;
      return reply.code(statusCode).send(result);
    } catch (err) {
      fastify.log.error(err);
      return reply.code(500).send({ error: 'internal_error' });
    }
  });
}
