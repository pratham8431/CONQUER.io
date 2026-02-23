import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { config } from './config.js';
import authPlugin from './plugins/auth.js';
import authRoutes from './routes/auth.js';
import runRoutes from './routes/runs.js';
import territoriesRoutes from './routes/territories.js';
import leaderboardRoutes from './routes/leaderboard.js';
import userRoutes from './routes/users.js';

const fastify = Fastify({
  logger: {
    transport:
      config.NODE_ENV === 'development'
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
  },
});

await fastify.register(cors, { origin: config.CORS_ORIGIN });
await fastify.register(jwt, { secret: config.JWT_SECRET });
await fastify.register(authPlugin);

fastify.register(authRoutes, { prefix: '/auth' });
fastify.register(runRoutes, { prefix: '/runs' });
fastify.register(territoriesRoutes, { prefix: '/territories' });
fastify.register(leaderboardRoutes, { prefix: '/leaderboard' });
fastify.register(userRoutes, { prefix: '/users' });

fastify.get('/health', async () => ({ status: 'ok', ts: new Date().toISOString() }));

try {
  await fastify.listen({ port: config.PORT, host: '0.0.0.0' });
  fastify.log.info(`API running on http://0.0.0.0:${config.PORT}`);
} catch (err) {
  fastify.log.error(err);
  process.exit(1);
}
