// src/shared/shipping/shipping.ts
// ============================================================================
// FRETE — server-authoritative. O valor enviado pelo cliente é SEMPRE ignorado.
//
// Camadas de resolução (resolveShipping), em ordem:
//   1) COTAÇÃO DINÂMICA via Melhor Envio (por CEP) — ver melhorEnvio.ts.
//   2) TABELA DE FALLBACK OFFLINE da Melhor Envio (CEP × peso) — fallbackRates.ts,
//      populada por scripts/seed-shipping-fallback.ts.
//   3) ÚLTIMO RECURSO: a tabela regional por UF abaixo (CEP sem cobertura/inválido).
//
// `getShippingFee` / `quoteShipping` continuam existindo como o ÚLTIMO RECURSO.
// ============================================================================
import { quoteMelhorEnvio } from './melhorEnvio.js';
import { lookupFallbackRate } from './fallbackRates.js';

export type ShippingRegion = 'norte' | 'nordeste' | 'centro_oeste' | 'sudeste' | 'sul';

// Peso por peça (g) para estimar o peso do pacote no fallback por CEP×peso.
// Mesmo default da cotação dinâmica (MELHOR_ENVIO_ITEM_WEIGHT_KG).
const ITEM_WEIGHT_G = Math.max(
  1,
  Math.round(Number(process.env.MELHOR_ENVIO_ITEM_WEIGHT_KG || '0.3') * 1000)
);

// TABELA REGIONAL (R$) — ÚLTIMO RECURSO, só quando nem a cotação dinâmica nem a
// tabela offline por CEP cobrem o destino. Ajuste estes números se necessário.
export const SHIPPING_FEES: Record<ShippingRegion, number> = {
  norte: 45,
  nordeste: 35,
  centro_oeste: 30,
  sudeste: 20,
  sul: 25,
};

// Fallback quando a UF não é reconhecida (nunca deixa o frete zerado).
export const DEFAULT_SHIPPING_FEE = SHIPPING_FEES.sudeste;

const UF_TO_REGION: Record<string, ShippingRegion> = {
  // Norte
  AC: 'norte',
  AP: 'norte',
  AM: 'norte',
  PA: 'norte',
  RO: 'norte',
  RR: 'norte',
  TO: 'norte',
  // Nordeste
  AL: 'nordeste',
  BA: 'nordeste',
  CE: 'nordeste',
  MA: 'nordeste',
  PB: 'nordeste',
  PE: 'nordeste',
  PI: 'nordeste',
  RN: 'nordeste',
  SE: 'nordeste',
  // Centro-Oeste
  DF: 'centro_oeste',
  GO: 'centro_oeste',
  MT: 'centro_oeste',
  MS: 'centro_oeste',
  // Sudeste
  ES: 'sudeste',
  MG: 'sudeste',
  RJ: 'sudeste',
  SP: 'sudeste',
  // Sul
  PR: 'sul',
  RS: 'sul',
  SC: 'sul',
};

export const getRegionForUf = (uf: string): ShippingRegion | null =>
  UF_TO_REGION[uf.trim().toUpperCase()] ?? null;

// Frete autoritativo usado no checkout. UF desconhecida → fallback (não bloqueia a venda).
export const getShippingFee = (uf: string): number => {
  const region = getRegionForUf(uf);
  return region ? SHIPPING_FEES[region] : DEFAULT_SHIPPING_FEE;
};

export interface ShippingQuote {
  uf: string;
  region: ShippingRegion | null;
  fee: number;
}

// Cotação por UF (caminho de fallback puro, sem rede). Usada quando não há CEP
// ou quando a cotação dinâmica falha.
export const quoteShipping = (uf: string): ShippingQuote => {
  const u = uf.trim().toUpperCase();
  const region = getRegionForUf(u);
  return { uf: u, region, fee: region ? SHIPPING_FEES[region] : DEFAULT_SHIPPING_FEE };
};

export type ShippingSource = 'melhor_envio' | 'fallback';

export interface ResolvedShipping {
  fee: number;
  source: ShippingSource;
  carrier?: string; // ex.: "Correios" (só quando source = 'melhor_envio')
  service?: string; // ex.: "PAC" / "SEDEX"
  deliveryDays?: number | null;
}

/**
 * Frete autoritativo do checkout/cotação: tenta a Melhor Envio (por CEP) e, em
 * qualquer falha, cai na tabela de fallback por UF. Nunca lança — sempre devolve
 * um valor utilizável (a venda não trava por causa do frete).
 */
export const resolveShipping = async (params: {
  cep?: string | null;
  uf: string;
  quantity?: number;
  insuranceValue?: number;
}): Promise<ResolvedShipping> => {
  const { cep, uf, quantity = 1, insuranceValue = 0 } = params;
  const rawCep = (cep || '').replace(/\D/g, '');

  // 1) Cotação dinâmica (Melhor Envio).
  if (rawCep.length === 8) {
    const dynamic = await quoteMelhorEnvio(rawCep, quantity, insuranceValue);
    if (dynamic) {
      return {
        fee: dynamic.fee,
        source: 'melhor_envio',
        carrier: dynamic.carrier,
        service: dynamic.service,
        deliveryDays: dynamic.deliveryDays,
      };
    }

    // 2) Tabela offline da Melhor Envio (CEP × peso).
    const weightG = Math.max(1, Math.round(quantity * ITEM_WEIGHT_G));
    const rate = await lookupFallbackRate(Number(rawCep), weightG);
    if (rate) {
      return {
        fee: Number(rate.price.toFixed(2)),
        source: 'fallback',
        carrier: 'Correios',
        service: rate.service,
        deliveryDays: rate.deliveryMaxDays ?? rate.deliveryMinDays ?? null,
      };
    }
  }

  // 3) Último recurso: tabela regional por UF.
  return { fee: getShippingFee(uf), source: 'fallback' };
};
