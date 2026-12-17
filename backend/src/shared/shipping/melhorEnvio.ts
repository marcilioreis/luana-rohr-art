// src/shared/shipping/melhorEnvio.ts
// ============================================================================
// COTAÇÃO DE FRETE VIA MELHOR ENVIO (agregador: Correios PAC/SEDEX, Jadlog...).
// POST {BASE_URL}/api/v2/me/shipment/calculate — autenticação por Bearer token
// (o "token de aplicação" gerado no painel funciona sem o fluxo OAuth completo).
// A API devolve VÁRIAS opções; escolhemos a MAIS BARATA válida (pickCheapest).
//
// Toda falha é SILENCIOSA e retorna null → o caller cai na tabela de fallback
// em shipping.ts. O resultado (inclusive a falha) é cacheado no Redis — essencial
// p/ estabilidade e p/ não martelar o endpoint (rate limit da Melhor Envio).
//
// Config por env (todas opcionais; sem TOKEN/ORIGIN_CEP a integração fica inerte
// e o sistema usa só o fallback):
//   MELHOR_ENVIO_BASE_URL          (default sandbox)
//   MELHOR_ENVIO_TOKEN             (Bearer — obrigatório p/ ativar)
//   MELHOR_ENVIO_ORIGIN_CEP        (CEP de origem da loja — obrigatório p/ ativar)
//   MELHOR_ENVIO_CONTACT_EMAIL     (entra no User-Agent, exigido pela API)
//   MELHOR_ENVIO_APP_NAME          (nome no User-Agent; default 'Luana Rohr Art')
//   MELHOR_ENVIO_ITEM_WEIGHT_KG    (peso por peça; default 0.3)
//   MELHOR_ENVIO_PKG_{WIDTH,HEIGHT,LENGTH}_CM (dimensões do pacote base)
// ============================================================================
import { cacheGet, cacheSet } from '../redis/cache.js';
import { pickCheapest, buildProducts, type MelhorEnvioQuote } from './melhorEnvio.logic.js';

export { pickCheapest, type MelhorEnvioQuote };

const BASE_URL = process.env.MELHOR_ENVIO_BASE_URL || 'https://sandbox.melhorenvio.com.br';
const TOKEN = process.env.MELHOR_ENVIO_TOKEN;
const ORIGIN_CEP = (process.env.MELHOR_ENVIO_ORIGIN_CEP || '').replace(/\D/g, '');
const CONTACT_EMAIL = process.env.MELHOR_ENVIO_CONTACT_EMAIL || '';
const APP_NAME = process.env.MELHOR_ENVIO_APP_NAME || 'Luana Rohr Art';

// Pacote padrão de uma camiseta. A altura cresce com a quantidade (peças empilhadas).
const ITEM_WEIGHT_KG = Number(process.env.MELHOR_ENVIO_ITEM_WEIGHT_KG || '0.3');
const PKG_WIDTH_CM = Number(process.env.MELHOR_ENVIO_PKG_WIDTH_CM || '20');
const PKG_HEIGHT_CM = Number(process.env.MELHOR_ENVIO_PKG_HEIGHT_CM || '4');
const PKG_LENGTH_CM = Number(process.env.MELHOR_ENVIO_PKG_LENGTH_CM || '30');

const TIMEOUT_MS = 4000;
const TTL_OK = 60 * 60 * 24; // 24h
const TTL_FAIL = 60 * 10; // 10min (re-tenta logo sem martelar o endpoint)

const PACKAGE_DIMS = {
  itemWeightKg: ITEM_WEIGHT_KG,
  widthCm: PKG_WIDTH_CM,
  heightCm: PKG_HEIGHT_CM,
  lengthCm: PKG_LENGTH_CM,
};

// Host (sem credenciais) para logs de diagnóstico.
const HOST = (() => {
  try {
    return new URL(BASE_URL).host;
  } catch {
    return BASE_URL;
  }
})();

// A integração só dispara se houver token E CEP de origem válido.
export const isMelhorEnvioConfigured = (): boolean => Boolean(TOKEN) && ORIGIN_CEP.length === 8;

// Log único no boot: deixa explícito em QUAL ambiente a integração vai operar.
// Essencial para diagnosticar "por que caiu no fallback?" em produção (ex.: base
// ainda apontando p/ sandbox, ou token/origem/contato ausentes). Não loga o token.
console.info(
  `🚚 [MelhorEnvio] base=${HOST} token=${TOKEN ? 'sim' : 'NÃO'} origem=${ORIGIN_CEP || 'NÃO'} contato=${CONTACT_EMAIL ? 'sim' : 'NÃO'}`
);
// Em produção, apontar para o sandbox (default) quase sempre é engano de config.
if (process.env.NODE_ENV === 'production' && HOST.includes('sandbox')) {
  console.warn(
    '⚠️ [MelhorEnvio] NODE_ENV=production mas base é o SANDBOX. Defina MELHOR_ENVIO_BASE_URL=https://melhorenvio.com.br (e use um token de PRODUÇÃO).'
  );
}

async function fetchQuote(
  destCep: string,
  quantity: number,
  insuranceValue: number
): Promise<MelhorEnvioQuote | null> {
  const body = {
    from: { postal_code: ORIGIN_CEP },
    to: { postal_code: destCep },
    products: buildProducts(quantity, insuranceValue, PACKAGE_DIMS),
    options: { receipt: false, own_hand: false },
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE_URL}/api/v2/me/shipment/calculate`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${TOKEN}`,
        // A API exige User-Agent com nome da app e contato técnico.
        'User-Agent': CONTACT_EMAIL ? `${APP_NAME} (${CONTACT_EMAIL})` : APP_NAME,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      // Loga o corpo (truncado) — em produção a Melhor Envio devolve a causa
      // real aqui (token inválido, escopo faltando, origem não cadastrada...).
      const bodyText = await res.text().catch(() => '');
      console.warn(
        `Melhor Envio ${res.status} em ${HOST} para CEP ${destCep}: ${bodyText.slice(0, 300)}`
      );
      return null;
    }
    return pickCheapest(await res.json());
  } catch (err) {
    console.warn(`Melhor Envio falhou em ${HOST} para CEP ${destCep}:`, (err as Error).message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cota o frete mais barato via Melhor Envio para o CEP de destino.
 * Retorna null quando: integração não configurada, CEP inválido, ou qualquer
 * falha de rede/resposta — cabe ao caller usar a tabela de fallback.
 *
 * Cache-aside com TTL dependente do resultado (sucesso 24h / falha 10min). O
 * valor cacheado é sempre um WRAPPER (`{ quote }`) — nunca um `null` cru — para
 * distinguir "cache miss" de "falha cacheada" (cacheGet devolve null nos dois).
 */
export async function quoteMelhorEnvio(
  destCepRaw: string,
  quantity = 1,
  insuranceValue = 0
): Promise<MelhorEnvioQuote | null> {
  if (!isMelhorEnvioConfigured()) return null;
  const destCep = (destCepRaw || '').replace(/\D/g, '');
  if (destCep.length !== 8) return null;

  const qty = Math.max(1, Math.floor(quantity));
  // Arredonda o valor segurado p/ estabilizar a chave de cache.
  const insured = Math.max(0, Math.round(insuranceValue));
  const key = `me:quote:${ORIGIN_CEP}:${destCep}:${qty}:${insured}`;

  const hit = await cacheGet<{ quote: MelhorEnvioQuote | null }>(key);
  if (hit !== null) return hit.quote;

  const fresh = await fetchQuote(destCep, qty, insured);
  await cacheSet(key, { quote: fresh }, fresh ? TTL_OK : TTL_FAIL);
  return fresh;
}
