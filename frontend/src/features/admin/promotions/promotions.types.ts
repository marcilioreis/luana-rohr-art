export type DiscountType = "percent" | "fixed" | "final_price";
export type PromotionScope = "product" | "collection" | "store";

export interface Promotion {
  id: number;
  name: string;
  description: string | null;
  discountType: DiscountType;
  discountValue: number;
  scope: PromotionScope;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  priority: number;
  createdAt?: string;
  productIds: number[];
  collectionIds: number[];
}

export interface PromotionPayload {
  name: string;
  description?: string | null;
  discountType: DiscountType;
  discountValue: number;
  scope: PromotionScope;
  startsAt?: string | null;
  endsAt?: string | null;
  active?: boolean;
  priority?: number;
  productIds?: number[];
  collectionIds?: number[];
}

export const DISCOUNT_TYPE_LABELS: Record<DiscountType, string> = {
  percent: "Percentual (%)",
  fixed: "Valor fixo (R$)",
  final_price: "Preço final (R$)",
};

export const SCOPE_LABELS: Record<PromotionScope, string> = {
  product: "Produtos específicos",
  collection: "Coleções",
  store: "Loja inteira",
};
