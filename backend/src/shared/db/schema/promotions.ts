// src/shared/db/schema/promotions.ts
// Módulo de promoções configuráveis (FASE 2). Uma promoção aplica um desconto
// (percentual, valor fixo ou preço final) a um escopo: produto(s), coleção(ões)
// ou a loja inteira, dentro de uma janela de datas opcional (auto-ativação).
import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  primaryKey,
  index,
} from 'drizzle-orm/pg-core';
import { user } from './auth.js';
import { products, collections } from './products.js';
import { InferInsertModel, InferSelectModel } from 'drizzle-orm';

export const DISCOUNT_TYPES = ['percent', 'fixed', 'final_price'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export const PROMOTION_SCOPES = ['product', 'collection', 'store'] as const;
export type PromotionScope = (typeof PROMOTION_SCOPES)[number];

export const promotions = pgTable('promotions', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  description: text('description'),
  // 'percent' (0–100) | 'fixed' (R$ off) | 'final_price' (preço "por" exato)
  discountType: varchar('discount_type', { length: 20 }).notNull(),
  discountValue: doublePrecision('discount_value').notNull(),
  // 'product' | 'collection' | 'store'
  scope: varchar('scope', { length: 20 }).notNull(),
  // Janela de vigência (nullable = sem limite nessa ponta). Auto-ativação por data.
  startsAt: timestamp('starts_at'),
  endsAt: timestamp('ends_at'),
  active: boolean('active').default(true).notNull(),
  // Desempate quando várias promoções resultam no mesmo preço (maior vence).
  priority: integer('priority').default(0).notNull(),
  createdBy: text('created_by').references(() => user.id),
  createdAt: timestamp('created_at').defaultNow(),
});

// Alvos para scope = 'product'
export const promotionProducts = pgTable(
  'promotion_products',
  {
    promotionId: integer('promotion_id')
      .references(() => promotions.id, { onDelete: 'cascade' })
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.promotionId, t.productId] }),
    index('promotion_products_product_idx').on(t.productId),
  ]
);

// Alvos para scope = 'collection'
export const promotionCollections = pgTable(
  'promotion_collections',
  {
    promotionId: integer('promotion_id')
      .references(() => promotions.id, { onDelete: 'cascade' })
      .notNull(),
    collectionId: integer('collection_id')
      .references(() => collections.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.promotionId, t.collectionId] }),
    index('promotion_collections_collection_idx').on(t.collectionId),
  ]
);

export type Promotion = InferSelectModel<typeof promotions>;
export type InsertPromotion = InferInsertModel<typeof promotions>;
export type PromotionProduct = InferSelectModel<typeof promotionProducts>;
export type PromotionCollection = InferSelectModel<typeof promotionCollections>;
