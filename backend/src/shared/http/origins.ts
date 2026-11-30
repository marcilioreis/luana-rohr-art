// src/shared/http/origins.ts
//
// Origens confiáveis (CORS + Better Auth). FRONTEND_URL aceita UMA ou VÁRIAS
// origens separadas por vírgula — essencial com domínio custom, onde apex e www
// (ex.: https://luanarohr.art e https://www.luanarohr.art) são origens distintas
// e ambas precisam ser liberadas. Cada valor é a origem exata que o navegador
// envia no header Origin: esquema + host (+ porta), SEM barra final e SEM caminho.

/** Divide uma lista separada por vírgula, remove barras finais e vazios. */
export const splitOrigins = (value?: string): string[] =>
  (value ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

/** Origens do frontend a partir de FRONTEND_URL (default dev se ausente). */
export const frontendOrigins = (): string[] => {
  const list = splitOrigins(process.env.FRONTEND_URL);
  return list.length ? list : ['http://localhost:5173'];
};

const isProd = () => process.env.NODE_ENV === 'production';

// Origens de desenvolvimento (preview/local) — nunca liberadas em produção.
const DEV_ORIGINS = [
  'http://localhost:4173', // Vite preview
  'http://127.0.0.1:41705', // Browser proxy
  'http://localhost:3000',
];

/** Lista de origens para o CORS (frontend + Apollo Studio + dev fora de prod). */
export const corsAllowedOrigins = (): string[] => [
  ...frontendOrigins(),
  'https://studio.apollographql.com',
  ...(isProd() ? [] : DEV_ORIGINS),
];

/** Lista de trustedOrigins do Better Auth (frontend + URL do backend + dev). */
export const authTrustedOrigins = (): string[] => {
  const backend = (process.env.BETTER_AUTH_URL || 'http://localhost:3000').replace(/\/+$/, '');
  return [...frontendOrigins(), backend, ...(isProd() ? [] : DEV_ORIGINS.slice(0, 2))];
};
