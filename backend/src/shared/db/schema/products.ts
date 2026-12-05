// src/shared/db/schema/products.ts
import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  doublePrecision,
  primaryKey,
  index,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { user } from './auth.js';
import { InferInsertModel, InferSelectModel } from 'drizzle-orm';

// ========== COLEÇÕES (temas curatoriais) ==========
export const collections = pgTable('collections', {
  id: serial('id').primaryKey(),
  slug: varchar('slug', { length: 60 }).unique().notNull(),
  title: varchar('title', { length: 120 }).notNull(),
  subtitle: varchar('subtitle', { length: 200 }),
  // Cor de acento no frontend: 'blue' | 'red'
  accent: varchar('accent', { length: 10 }).default('blue').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// ========== PRODUTOS (camisetas/obras autorais) ==========
export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  slug: varchar('slug', { length: 120 }).unique().notNull(),
  description: text('description'),
  basePrice: doublePrecision('base_price').notNull(),
  // Preço promocional ("Por"): quando definido e menor que o preço vigente, a loja
  // mostra "De/Por". null = sem promoção. Variantes podem sobrescrever (promoPrice).
  promoPrice: doublePrecision('promo_price'),
  active: boolean('active').default(true).notNull(),
  // Produto em destaque no hero da Home (admin escolhe)
  featured: boolean('featured').default(false).notNull(),
  // Preço sob consulta: esconde preço + compra e direciona ao WhatsApp da artista
  priceOnRequest: boolean('price_on_request').default(false).notNull(),
  // Coleção curatorial (nullable: produto pode não pertencer a nenhuma)
  collectionId: integer('collection_id').references(() => collections.id, {
    onDelete: 'set null',
  }),
  // Estilo visual / tags opcionais (ex.: coleção, material) em JSON
  customStyle: jsonb('custom_style'),
  tags: jsonb('tags'),
  // Título opcional da galeria de conteúdo da PDP (ex.: "Nos detalhes").
  // null = usa o título padrão quando houver itens; a seção some sem itens.
  galleryTitle: varchar('gallery_title', { length: 120 }),
  createdBy: text('created_by').references(() => user.id),
  createdAt: timestamp('created_at').defaultNow(),
});

// Variante = unidade vendável (tamanho/cor) com estoque próprio
export const productVariants = pgTable('product_variants', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  size: varchar('size', { length: 20 }).notNull(),
  // Segundo eixo de variação (ex.: cor, material). Opcional: peças únicas
  // (quadros, gravuras, mandalas) podem não ter esse eixo.
  color: varchar('color', { length: 40 }),
  sku: varchar('sku', { length: 60 }).unique(),
  // Preço opcional que sobrescreve o basePrice do produto
  price: doublePrecision('price'),
  // Preço promocional opcional da variante; tem precedência sobre o do produto.
  promoPrice: doublePrecision('promo_price'),
  stock: integer('stock').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
});

export const productImages = pgTable('product_images', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  // URL pública ou key do StorageProvider
  url: text('url').notNull(),
  key: varchar('key', { length: 255 }),
  alt: varchar('alt', { length: 200 }),
  order: integer('order').default(0),
});

// ========== GALERIA DE CONTEÚDO DA PDP ==========
// Galeria editorial exibida na PDP entre as infos do produto e os relacionados.
// Conceito SEPARADO de productImages (fotos principais / hero): aqui entram
// fotos extras/lifestyle e, futuramente, posts do Instagram (type = 'instagram').
// A seção só aparece na loja quando há ao menos um item ativo.
export const productGalleryItems = pgTable(
  'product_gallery_items',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    // 'image' = arquivo no R2 (StorageProvider) · 'instagram' = post embutido/linkado
    type: varchar('type', { length: 20 }).default('image').notNull(),
    // image: URL pública do R2 · instagram: permalink do post
    url: text('url').notNull(),
    // key do StorageProvider (só type='image'; usado para deletar do R2)
    key: varchar('key', { length: 255 }),
    // Legenda opcional exibida sob o item
    caption: varchar('caption', { length: 300 }),
    // Texto alternativo (acessibilidade) para imagens
    alt: varchar('alt', { length: 200 }),
    order: integer('order').default(0).notNull(),
    active: boolean('active').default(true).notNull(),
    // Só para type='instagram': oculta a legenda no embed (param `hidecaption`
    // do oEmbed). Ignorado para imagens.
    hideCaption: boolean('hide_caption').default(true).notNull(),
    // Só para type='instagram': 'embed' (post interativo da Meta) | 'thumbnail'
    // (só a imagem de capa do oEmbed — sem JS de terceiros, respeita o tema).
    displayMode: varchar('display_mode', { length: 20 }).default('embed').notNull(),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (t) => [index('product_gallery_items_product_idx').on(t.productId)]
);

// ========== PRODUTOS RELACIONADOS (curadoria manual) ==========
// Relação direcional gravada; a leitura pública trata como BIDIRECIONAL
// (A→B também mostra A na PDP de B). Auto-relação é proibida por CHECK.
export const productRelated = pgTable(
  'product_related',
  {
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    relatedId: integer('related_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.relatedId] }),
    index('product_related_related_idx').on(t.relatedId),
    check('product_related_no_self', sql`${t.productId} <> ${t.relatedId}`),
  ]
);

// ========== CONFIGURAÇÃO DA VITRINE (HOME) ==========
// Registro ÚNICO (singleton, id = 1) com a área de destaque da Home:
// textos/CTAs do hero, a obra do hero (produto + imagem escolhida) e a
// seleção manual do grid "Destaques". A Home lê daqui, com fallback para
// os valores padrão quando algum campo está vazio.
export const homeSettings = pgTable('home_settings', {
  id: integer('id').primaryKey(), // sempre 1 (singleton)
  heroTitle: text('hero_title'),
  heroSubtitle: text('hero_subtitle'),
  // Botões do hero: Array<{ label: string; href: string; variant?: string }>
  heroCtas: jsonb('hero_ctas'),
  // Obra em destaque no hero: produto + imagem escolhida dele.
  heroProductId: integer('hero_product_id').references(() => products.id, {
    onDelete: 'set null',
  }),
  heroImageId: integer('hero_image_id').references(() => productImages.id, {
    onDelete: 'set null',
  }),
  // Seleção manual do grid "Destaques": number[] de product ids, na ordem exibida.
  highlightProductIds: jsonb('highlight_product_ids'),
  updatedAt: timestamp('updated_at').defaultNow(),
  updatedBy: text('updated_by').references(() => user.id),
});

// Tipos inferidos
export type Collection = InferSelectModel<typeof collections>;
export type ProductRelated = InferSelectModel<typeof productRelated>;
export type InsertProductRelated = InferInsertModel<typeof productRelated>;
export type InsertCollection = InferInsertModel<typeof collections>;
export type Product = InferSelectModel<typeof products>;
export type InsertProduct = InferInsertModel<typeof products>;
export type ProductVariant = InferSelectModel<typeof productVariants>;
export type InsertProductVariant = InferInsertModel<typeof productVariants>;
export type ProductImage = InferSelectModel<typeof productImages>;
export type InsertProductImage = InferInsertModel<typeof productImages>;
export type ProductGalleryItem = InferSelectModel<typeof productGalleryItems>;
export type InsertProductGalleryItem = InferInsertModel<typeof productGalleryItems>;
export type HomeSettings = InferSelectModel<typeof homeSettings>;
export type InsertHomeSettings = InferInsertModel<typeof homeSettings>;
