import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import { toNodeHandler, fromNodeHeaders } from 'better-auth/node';
import { RedisStore } from 'rate-limit-redis';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './docs/swagger.js';
import { auth } from './shared/auth/auth.js';
import productRoutes from './modules/products/products.routes.js';
import homeRoutes from './modules/home/home.routes.js';
import promotionRoutes from './modules/promotions/promotions.routes.js';
import orderRoutes from './modules/orders/orders.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import { createApolloServer } from './graphql/apollo.js';
import { redis } from './shared/redis/index.js';
import { getUserPermissionSet, getUserRoleNames } from './shared/middleware/rbac.js';
import { corsAllowedOrigins } from './shared/http/origins.js';

// ---- Rate limiter com prefixo ÚNICO no Redis ----
const apiLimiter = rateLimit({
  store: new RedisStore({
    sendCommand: (...args: any[]) => redis.call(args[0], ...args.slice(1)),
    prefix: 'rl:api:',
  }),
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: { error: 'Limite de requisições da API excedido, tente novamente mais tarde.' },
  standardHeaders: true,
  legacyHeaders: false,
  // Fail-open: se o store (Redis) falhar, deixa a requisição passar em vez de
  // retornar 500. Evita que uma instabilidade do Upstash derrube toda a loja.
  passOnStoreError: true,
});

// Limiter estrito para autenticação (login/registro do Better Auth), mitigando
// brute-force / credential-stuffing. `skipSuccessfulRequests` conta só respostas
// com erro (>= 400), então logins válidos e o get-session (200) não consomem a
// cota — apenas tentativas falhas. Fail-open como o apiLimiter.
const authLimiter = rateLimit({
  store: new RedisStore({
    sendCommand: (...args: any[]) => redis.call(args[0], ...args.slice(1)),
    prefix: 'rl:auth:',
  }),
  windowMs: 15 * 60 * 1000,
  max: 30,
  skipSuccessfulRequests: true,
  message: { error: 'Muitas tentativas de autenticação, tente novamente mais tarde.' },
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true,
});

const app = express();

try {
  app.set('trust proxy', 1);

  // CORS antes do handler do Better Auth. FRONTEND_URL pode conter várias origens
  // separadas por vírgula (apex + www no domínio custom); origens de dev só fora
  // de produção. Ver shared/http/origins.ts.
  const corsOrigins = corsAllowedOrigins();
  console.info('CORS origins permitidas:', corsOrigins.join(', '));
  app.use(
    cors({
      origin: corsOrigins,
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    })
  );

  if (process.env.NODE_ENV !== 'production') {
    app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
  } else {
    app.use(helmet());
  }

  app.use(compression());
  app.use(morgan('dev'));

  // Health check
  app.get('/health', (req, res) => res.send('OK'));

  // ================== ROTEAMENTO PRINCIPAL ==================

  // Rota personalizada que retorna sessão + permissões
  app.get('/api/auth/get-session', authLimiter, async (req, res) => {
    try {
      const headers = fromNodeHeaders(req.headers);
      const session = await auth.api.getSession({ headers });
      if (!session) {
        return res.json(null);
      }
      const [permissionsSet, roleNames] = await Promise.all([
        getUserPermissionSet(session.user.id),
        getUserRoleNames(session.user.id),
      ]);
      res.json({
        user: session.user,
        session: session.session,
        permissions: Array.from(permissionsSet),
        roles: roleNames,
      });
    } catch (error) {
      console.error('Erro ao obter sessão enriquecida:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // 1. Autenticação (Better Auth) — sob limiter estrito de brute-force
  app.all('/api/auth/{*splat}', authLimiter, toNodeHandler(auth));

  // 2. JSON parser para as próximas rotas (limite maior p/ upload de imagem base64)
  app.use(express.json({ limit: '10mb' }));

  // 3. Rotas da loja
  //    - products: GET público (PLP/PDP) + gestão (RBAC product:manage) por rota
  //    - orders: autenticação + loadPermissions dentro do próprio router
  app.use('/api/products', apiLimiter, productRoutes);
  app.use('/api/home', apiLimiter, homeRoutes);
  app.use('/api/promotions', apiLimiter, promotionRoutes);
  app.use('/api/orders', apiLimiter, orderRoutes);
  app.use('/api/admin', apiLimiter, adminRoutes);

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  // 4. GraphQL (relatórios de vendas)
  const { authMiddleware, apolloMiddleware } = await createApolloServer();
  app.use('/graphql', authMiddleware, apolloMiddleware);

  // 5. 404 JSON para rotas de API não encontradas (clientes esperam JSON aqui).
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Rota não encontrada' });
  });

  // 6. Error handler centralizado: respostas de erro consistentes em JSON.
  //    Qualquer erro propagado via next(error) (ex.: falha de banco no
  //    loadPermissions) cai aqui em vez do handler HTML padrão do Express.
  app.use(
    (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
      console.error('Erro não tratado:', err);
      if (res.headersSent) return next(err);
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  );
} catch (error) {
  console.error('Erro ao iniciar servidor:', error);
}

export default app;
