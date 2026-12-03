// src/shared/pricing/pricing.ts
// Fonte única de verdade do "preço efetivo" (De/Por). Usado tanto na leitura
// pública (PLP/PDP) quanto no checkout (server-authoritative).
//
// Candidatos de preço promocional:
//   - FASE 1: campo manual promoPrice (produto/variante).
//   - FASE 2: promoções por escopo (produto/coleção/loja) resolvidas em
//     promotions.resolver e passadas como extraCandidates já com o preço calculado.
// Regra: o MENOR preço válido vence; o "De" é sempre o preço regular. Empate de
// preço é desfeito pela maior priority (resolvido no resolver).

import type { DiscountType } from '../db/schema/promotions.js';

export interface PriceInputProduct {
  basePrice: number;
  promoPrice?: number | null;
  priceOnRequest?: boolean | null;
}

export interface PriceInputVariant {
  price?: number | null;
  promoPrice?: number | null;
}

// Candidato de preço já calculado (resultado de aplicar um desconto).
export interface PromoCandidate {
  price: number;
  source: 'manual' | 'promotion';
  promotionId?: number | null;
}

export interface EffectivePrice {
  // "De": preço cheio (variante sobrescreve o do produto)
  regularPrice: number;
  // "Por": menor preço válido entre o regular e as promoções aplicáveis
  effectivePrice: number;
  onSale: boolean;
  discountPercent: number;
  // Origem do preço aplicado (para snapshot/auditoria no checkout)
  appliedSource: 'none' | 'manual' | 'promotion';
  appliedPromotionId: number | null;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

const isValidPromo = (value: number | null | undefined, regular: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value < regular;

/**
 * Aplica um tipo de desconto a um preço regular, devolvendo o preço resultante
 * (em reais, arredondado a centavos). Pura — não valida vigência nem escopo.
 */
export const applyDiscount = (regularPrice: number, type: DiscountType, value: number): number => {
  switch (type) {
    case 'percent':
      return round2(regularPrice * (1 - value / 100));
    case 'fixed':
      return round2(regularPrice - value);
    case 'final_price':
      return round2(value);
    default:
      return regularPrice;
  }
};

/**
 * Calcula o preço efetivo de um produto (opcionalmente para uma variante),
 * considerando o campo manual e quaisquer candidatos de promoção já calculados.
 * Peças "sob consulta" (priceOnRequest) nunca entram em promoção.
 */
export const computeEffectivePrice = (
  product: PriceInputProduct,
  variant?: PriceInputVariant | null,
  extraCandidates: PromoCandidate[] = []
): EffectivePrice => {
  const regularPrice = variant?.price ?? product.basePrice;
  const none: EffectivePrice = {
    regularPrice,
    effectivePrice: regularPrice,
    onSale: false,
    discountPercent: 0,
    appliedSource: 'none',
    appliedPromotionId: null,
  };

  if (product.priceOnRequest) return none;

  // Candidato do campo manual: a variante tem precedência sobre o produto.
  const candidates: PromoCandidate[] = [];
  const manualPromo =
    variant && variant.promoPrice != null ? variant.promoPrice : product.promoPrice;
  if (manualPromo != null) {
    candidates.push({ price: manualPromo, source: 'manual' });
  }
  candidates.push(...extraCandidates);

  // Mantém só promoções que de fato baixam o preço.
  const valid = candidates.filter((c) => isValidPromo(c.price, regularPrice));
  if (valid.length === 0) return none;

  // Menor preço vence (os empates já chegam ordenados por priority do resolver,
  // então o primeiro menor encontrado é o escolhido).
  let best = valid[0];
  for (const c of valid) {
    if (c.price < best.price) best = c;
  }

  const effectivePrice = best.price;
  return {
    regularPrice,
    effectivePrice,
    onSale: true,
    discountPercent: Math.round((1 - effectivePrice / regularPrice) * 100),
    appliedSource: best.source,
    appliedPromotionId: best.promotionId ?? null,
  };
};
