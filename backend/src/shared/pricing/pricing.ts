// src/shared/pricing/pricing.ts
// Fonte única de verdade do "preço efetivo" (De/Por). Usado tanto na leitura
// pública (PLP/PDP) quanto no checkout (server-authoritative). Em FASE 1 só
// considera o campo manual promoPrice (produto/variante); a FASE 2 (módulo de
// promoções) adiciona mais candidatos à mesma função mantendo a regra:
// o MENOR preço válido vence; o "De" é sempre o preço regular.

export interface PriceInputProduct {
  basePrice: number;
  promoPrice?: number | null;
  priceOnRequest?: boolean | null;
}

export interface PriceInputVariant {
  price?: number | null;
  promoPrice?: number | null;
}

export interface EffectivePrice {
  // "De": preço cheio (variante sobrescreve o do produto)
  regularPrice: number;
  // "Por": menor preço válido entre o regular e as promoções aplicáveis
  effectivePrice: number;
  // true quando effectivePrice < regularPrice
  onSale: boolean;
  // Desconto percentual arredondado (0 quando não há promoção)
  discountPercent: number;
}

const isValidPromo = (value: number | null | undefined, regular: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value < regular;

/**
 * Calcula o preço efetivo de um produto (opcionalmente para uma variante).
 * Peças "sob consulta" (priceOnRequest) nunca entram em promoção.
 */
export const computeEffectivePrice = (
  product: PriceInputProduct,
  variant?: PriceInputVariant | null
): EffectivePrice => {
  const regularPrice = variant?.price ?? product.basePrice;

  if (product.priceOnRequest) {
    return { regularPrice, effectivePrice: regularPrice, onSale: false, discountPercent: 0 };
  }

  // Candidatos de preço promocional. A variante tem precedência sobre o produto
  // (mesma lógica do override de price). FASE 2 acrescenta aqui os preços
  // resultantes das promoções por escopo ativas na data.
  const candidates: number[] = [];
  if (variant && variant.promoPrice != null) {
    candidates.push(variant.promoPrice);
  } else if (product.promoPrice != null) {
    candidates.push(product.promoPrice);
  }

  const valid = candidates.filter((p) => isValidPromo(p, regularPrice));
  const effectivePrice = valid.length ? Math.min(regularPrice, ...valid) : regularPrice;
  const onSale = effectivePrice < regularPrice;
  const discountPercent = onSale ? Math.round((1 - effectivePrice / regularPrice) * 100) : 0;

  return { regularPrice, effectivePrice, onSale, discountPercent };
};
