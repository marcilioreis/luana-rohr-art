// src/modules/promotions/promotions.service.ts
import { eq, desc } from 'drizzle-orm';
import { db } from '../../shared/db/index.js';
import {
  promotions,
  promotionProducts,
  promotionCollections,
} from '../../shared/db/schema/promotions.js';
import type { Promotion, DiscountType, PromotionScope } from '../../shared/db/schema/promotions.js';

// Tipo da transação Drizzle (evita `any` ao tipar helpers que recebem `tx`).
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface PromotionInput {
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

export type PromotionWithTargets = Promotion & {
  productIds: number[];
  collectionIds: number[];
};

const loadTargets = async (promotionId: number) => {
  const [prods, cols] = await Promise.all([
    db
      .select({ productId: promotionProducts.productId })
      .from(promotionProducts)
      .where(eq(promotionProducts.promotionId, promotionId)),
    db
      .select({ collectionId: promotionCollections.collectionId })
      .from(promotionCollections)
      .where(eq(promotionCollections.promotionId, promotionId)),
  ]);
  return {
    productIds: prods.map((p) => p.productId),
    collectionIds: cols.map((c) => c.collectionId),
  };
};

const toRow = (data: PromotionInput, userId?: string) => ({
  name: data.name,
  description: data.description ?? null,
  discountType: data.discountType,
  discountValue: data.discountValue,
  scope: data.scope,
  startsAt: data.startsAt ? new Date(data.startsAt) : null,
  endsAt: data.endsAt ? new Date(data.endsAt) : null,
  active: data.active ?? true,
  priority: data.priority ?? 0,
  ...(userId ? { createdBy: userId } : {}),
});

const insertTargets = async (tx: Tx, promotionId: number, data: PromotionInput) => {
  if (data.scope === 'product' && data.productIds && data.productIds.length > 0) {
    await tx
      .insert(promotionProducts)
      .values(data.productIds.map((productId) => ({ promotionId, productId })));
  }
  if (data.scope === 'collection' && data.collectionIds && data.collectionIds.length > 0) {
    await tx
      .insert(promotionCollections)
      .values(data.collectionIds.map((collectionId) => ({ promotionId, collectionId })));
  }
};

export const listAdmin = async (): Promise<PromotionWithTargets[]> => {
  const rows = await db.select().from(promotions).orderBy(desc(promotions.createdAt));
  return Promise.all(rows.map(async (p) => ({ ...p, ...(await loadTargets(p.id)) })));
};

export const getByIdAdmin = async (id: number): Promise<PromotionWithTargets | null> => {
  const [p] = await db.select().from(promotions).where(eq(promotions.id, id));
  if (!p) return null;
  return { ...p, ...(await loadTargets(id)) };
};

export const create = async (data: PromotionInput, userId: string): Promise<Promotion> =>
  db.transaction(async (tx) => {
    const [promo] = await tx.insert(promotions).values(toRow(data, userId)).returning();
    await insertTargets(tx, promo.id, data);
    return promo;
  });

export const update = async (id: number, data: PromotionInput): Promise<Promotion | null> =>
  db.transaction(async (tx) => {
    const [promo] = await tx
      .update(promotions)
      .set(toRow(data))
      .where(eq(promotions.id, id))
      .returning();
    if (!promo) return null;
    // Substitui os alvos por inteiro (PUT = replace).
    await tx.delete(promotionProducts).where(eq(promotionProducts.promotionId, id));
    await tx.delete(promotionCollections).where(eq(promotionCollections.promotionId, id));
    await insertTargets(tx, id, data);
    return promo;
  });

export const remove = async (id: number): Promise<Promotion | null> => {
  const [deleted] = await db.delete(promotions).where(eq(promotions.id, id)).returning();
  return deleted ?? null;
};
