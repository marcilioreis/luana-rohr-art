// src/modules/promotions/promotions.resolver.ts
// Resolve, de forma eficiente, quais promoções ativas se aplicam a cada produto.
// Carrega as promoções vigentes + seus alvos UMA vez e casa por escopo em memória
// (evita N+1 na PLP). Produz candidatos de preço já calculados para o engine.
import { and, eq, lte, gte, or, isNull, inArray } from 'drizzle-orm';
import { db } from '../../shared/db/index.js';
import {
  promotions,
  promotionProducts,
  promotionCollections,
} from '../../shared/db/schema/promotions.js';
import type { Promotion, DiscountType } from '../../shared/db/schema/promotions.js';
import { applyDiscount } from '../../shared/pricing/pricing.js';
import type { PromoCandidate } from '../../shared/pricing/pricing.js';

export interface ActivePromotionsIndex {
  store: Promotion[];
  byProduct: Map<number, Promotion[]>;
  byCollection: Map<number, Promotion[]>;
}

const EMPTY_INDEX: ActivePromotionsIndex = {
  store: [],
  byProduct: new Map(),
  byCollection: new Map(),
};

// Promoções vigentes na data: active = true e dentro da janela (bounds nulos = aberto).
export const loadActivePromotions = async (
  now: Date = new Date()
): Promise<ActivePromotionsIndex> => {
  const rows = await db
    .select()
    .from(promotions)
    .where(
      and(
        eq(promotions.active, true),
        or(isNull(promotions.startsAt), lte(promotions.startsAt, now)),
        or(isNull(promotions.endsAt), gte(promotions.endsAt, now))
      )
    );
  if (rows.length === 0) return EMPTY_INDEX;

  // Maior priority primeiro: em empate de preço, o engine mantém o primeiro.
  rows.sort((a, b) => b.priority - a.priority);

  const store = rows.filter((p) => p.scope === 'store');
  const byId = new Map(rows.map((p) => [p.id, p]));
  const productScopedIds = rows.filter((p) => p.scope === 'product').map((p) => p.id);
  const collectionScopedIds = rows.filter((p) => p.scope === 'collection').map((p) => p.id);

  const byProduct = new Map<number, Promotion[]>();
  const byCollection = new Map<number, Promotion[]>();

  if (productScopedIds.length > 0) {
    const targets = await db
      .select()
      .from(promotionProducts)
      .where(inArray(promotionProducts.promotionId, productScopedIds));
    for (const t of targets) {
      const promo = byId.get(t.promotionId);
      if (!promo) continue;
      const list = byProduct.get(t.productId) ?? [];
      list.push(promo);
      byProduct.set(t.productId, list);
    }
  }

  if (collectionScopedIds.length > 0) {
    const targets = await db
      .select()
      .from(promotionCollections)
      .where(inArray(promotionCollections.promotionId, collectionScopedIds));
    for (const t of targets) {
      const promo = byId.get(t.promotionId);
      if (!promo) continue;
      const list = byCollection.get(t.collectionId) ?? [];
      list.push(promo);
      byCollection.set(t.collectionId, list);
    }
  }

  return { store, byProduct, byCollection };
};

// Candidatos de preço (já calculados) para um produto/variante, a partir do índice.
// Preserva a ordem por priority (store, depois produto, depois coleção).
export const candidatesFor = (
  index: ActivePromotionsIndex,
  product: { id: number; collectionId?: number | null },
  regularPrice: number
): PromoCandidate[] => {
  const applicable: Promotion[] = [
    ...index.store,
    ...(index.byProduct.get(product.id) ?? []),
    ...(product.collectionId != null ? (index.byCollection.get(product.collectionId) ?? []) : []),
  ];
  if (applicable.length === 0) return [];
  applicable.sort((a, b) => b.priority - a.priority);
  return applicable.map((p) => ({
    price: applyDiscount(regularPrice, p.discountType as DiscountType, p.discountValue),
    source: 'promotion' as const,
    promotionId: p.id,
  }));
};
