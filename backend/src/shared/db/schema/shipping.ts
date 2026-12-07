// src/shared/db/schema/shipping.ts
import { pgTable, serial, varchar, integer, doublePrecision, index } from 'drizzle-orm/pg-core';
import { InferInsertModel, InferSelectModel } from 'drizzle-orm';

// ========== FALLBACK DE FRETE (contingência offline da Melhor Envio) ==========
// Tabela de preços gerada na área dev da Melhor Envio e importada por
// scripts/seed-shipping-fallback.ts. Usada SÓ quando a cotação dinâmica
// (API Melhor Envio) falha. Lookup: faixa de CEP de destino × faixa de peso
// (em gramas) → preço + prazo. Hoje a tabela cobre o Brasil inteiro com o
// serviço PAC a partir de um único CEP de origem.
export const shippingFallbackRates = pgTable(
  'shipping_fallback_rates',
  {
    id: serial('id').primaryKey(),
    originCep: varchar('origin_cep', { length: 8 }).notNull(),
    // Faixa de CEP de DESTINO (inclusiva), como inteiro p/ comparação por range.
    cepStart: integer('cep_start').notNull(),
    cepEnd: integer('cep_end').notNull(),
    // Faixa de peso em GRAMAS (inclusiva).
    weightMinG: integer('weight_min_g').notNull(),
    weightMaxG: integer('weight_max_g').notNull(),
    price: doublePrecision('price').notNull(),
    deliveryMinDays: integer('delivery_min_days'),
    deliveryMaxDays: integer('delivery_max_days'),
    service: varchar('service', { length: 40 }).notNull(),
  },
  // Lookup é WHERE cep_start <= :cep AND cep_end >= :cep (+ faixa de peso).
  (t) => [index('shipping_fallback_cep_idx').on(t.cepStart, t.cepEnd)]
);

export type ShippingFallbackRate = InferSelectModel<typeof shippingFallbackRates>;
export type InsertShippingFallbackRate = InferInsertModel<typeof shippingFallbackRates>;
