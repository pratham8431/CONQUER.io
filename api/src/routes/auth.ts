import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/client.js';
import { registerUser, loginUser } from '../services/authService.js';

const registerSchema = z.object({
  handle: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/),
  email: z.string().email(),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export default async function authRoutes(fastify: FastifyInstance) {
  fastify.post('/register', async (request, reply) => {
    const body = registerSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: 'Invalid input', details: body.error.flatten() });
    }

    const { handle, email, password } = body.data;

    try {
      const user = await registerUser(db, handle, email, password);
      const token = fastify.jwt.sign(
        { userId: user.id, handle: user.handle, color: user.color },
        { expiresIn: '7d' }
      );
      return reply.code(201).send({ token, user });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('unique')) {
        const field = msg.includes('handle') ? 'handle' : 'email';
        return reply.code(409).send({ error: `${field}_taken` });
      }
      fastify.log.error(err);
      return reply.code(500).send({ error: 'internal_error' });
    }
  });

  fastify.post('/login', async (request, reply) => {
    const body = loginSchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: 'Invalid input' });
    }

    const { email, password } = body.data;
    const user = await loginUser(db, email, password);
    if (!user) {
      return reply.code(401).send({ error: 'invalid_credentials' });
    }

    const token = fastify.jwt.sign(
      { userId: user.id, handle: user.handle, color: user.color },
      { expiresIn: '7d' }
    );
    return reply.send({ token, user });
  });
}
