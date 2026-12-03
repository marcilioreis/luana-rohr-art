// Espelho de display do engine de preços do backend
// (backend/src/shared/pricing/pricing.ts). A autoridade do valor cobrado é SEMPRE
// o backend no checkout; aqui só decidimos como exibir "De/Por" na loja.
// Mantenha as duas implementações em sincronia.

export interface PriceLike {
  basePrice: number;
  promoPrice?: number | null;
  priceOnRequest?: boolean | null;
}

export interface VariantPriceLike {
  price?: number | null;
  promoPrice?: number | null;
}

export interface EffectivePrice {
  regularPrice: number;
  effectivePrice: number;
  onSale: boolean;
  discountPercent: number;
  // Preenchidos pelo backend (origem do preço aplicado); opcionais no cálculo local.
  appliedSource?: "none" | "manual" | "promotion";
  appliedPromotionId?: number | null;
}

const isValidPromo = (
  value: number | null | undefined,
  regular: number,
): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value > 0 &&
  value < regular;

export const computeEffectivePrice = (
  product: PriceLike,
  variant?: VariantPriceLike | null,
): EffectivePrice => {
  const regularPrice = variant?.price ?? product.basePrice;

  if (product.priceOnRequest) {
    return {
      regularPrice,
      effectivePrice: regularPrice,
      onSale: false,
      discountPercent: 0,
    };
  }

  const candidates: number[] = [];
  if (variant && variant.promoPrice != null) {
    candidates.push(variant.promoPrice);
  } else if (product.promoPrice != null) {
    candidates.push(product.promoPrice);
  }

  const valid = candidates.filter((p) => isValidPromo(p, regularPrice));
  const effectivePrice = valid.length
    ? Math.min(regularPrice, ...valid)
    : regularPrice;
  const onSale = effectivePrice < regularPrice;
  const discountPercent = onSale
    ? Math.round((1 - effectivePrice / regularPrice) * 100)
    : 0;

  return { regularPrice, effectivePrice, onSale, discountPercent };
};
