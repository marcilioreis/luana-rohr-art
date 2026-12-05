// src/modules/products/products.service.ts
import { eq, and, or, desc, asc, ilike, inArray, sql } from 'drizzle-orm';
import { db } from '../../shared/db/index.js';
import {
  products,
  productVariants,
  productImages,
  productGalleryItems,
  productRelated,
  collections,
} from '../../shared/db/schema/products.js';
import type {
  InsertProduct,
  InsertProductVariant,
  InsertProductImage,
  InsertProductGalleryItem,
  InsertCollection,
} from '../../shared/db/schema/products.js';
import { cached, cacheDel } from '../../shared/redis/cache.js';
import { resolveInstagramEmbed } from '../../shared/instagram/oembed.js';
import { pickRelatedIds } from './related.logic.js';
import { computeEffectivePrice } from '../../shared/pricing/pricing.js';
import { loadActivePromotions, candidatesFor } from '../promotions/promotions.resolver.js';
import type { ActivePromotionsIndex } from '../promotions/promotions.resolver.js';

// Anexa o preço efetivo (De/Por) no nível do produto, considerando o campo manual
// e as promoções ativas (por escopo). Usado nas leituras públicas (PLP/PDP/hero).
const withProductPricing = <
  T extends {
    id: number;
    collectionId: number | null;
    basePrice: number;
    promoPrice: number | null;
    priceOnRequest: boolean;
  },
>(
  index: ActivePromotionsIndex,
  product: T
) => ({
  ...product,
  pricing: computeEffectivePrice(product, null, candidatesFor(index, product, product.basePrice)),
});

// Quantas peças a seção "Produtos relacionados" exibe (configurável via env).
const RELATED_LIMIT = Math.max(1, parseInt(process.env.RELATED_PRODUCTS_LIMIT ?? '4', 10) || 4);
const RELATED_CACHE_TTL = 60;

// ========== COLEÇÕES ==========
export const listCollections = async () =>
  db
    .select()
    .from(collections)
    .where(eq(collections.active, true))
    .orderBy(asc(collections.sortOrder), asc(collections.id));

const resolveCollectionId = async (slug: string): Promise<number | null> => {
  const [row] = await db
    .select({ id: collections.id })
    .from(collections)
    .where(eq(collections.slug, slug));
  return row?.id ?? null;
};

// ---------- Gestão de coleções (admin) ----------
// Lista todas as coleções (inclui inativas) com a contagem de produtos de cada uma.
export const listCollectionsAdmin = async () => {
  const rows = await db
    .select()
    .from(collections)
    .orderBy(asc(collections.sortOrder), asc(collections.id));
  return Promise.all(
    rows.map(async (c) => {
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(products)
        .where(eq(products.collectionId, c.id));
      return { ...c, productCount: count };
    })
  );
};

export const getCollectionByIdAdmin = async (id: number) => {
  const [collection] = await db.select().from(collections).where(eq(collections.id, id));
  return collection ?? null;
};

// Garante slug único na tabela de coleções (sufixa -2, -3… se preciso).
const ensureUniqueCollectionSlug = async (base: string, ignoreId?: number): Promise<string> => {
  const slug = base || 'colecao';
  let candidate = slug;
  let i = 1;
  for (;;) {
    const [existing] = await db
      .select({ id: collections.id })
      .from(collections)
      .where(eq(collections.slug, candidate));
    if (!existing || existing.id === ignoreId) return candidate;
    i += 1;
    candidate = `${slug}-${i}`;
  }
};

export const createCollection = async (
  data: Omit<InsertCollection, 'slug'> & { slug?: string }
) => {
  const slug = await ensureUniqueCollectionSlug(
    data.slug ? slugify(data.slug) : slugify(data.title)
  );
  const [collection] = await db
    .insert(collections)
    .values({ ...data, slug })
    .returning();
  return collection;
};

export const updateCollection = async (id: number, data: Partial<InsertCollection>) => {
  const patch = { ...data };
  if (patch.slug) patch.slug = await ensureUniqueCollectionSlug(slugify(patch.slug), id);
  const [collection] = await db
    .update(collections)
    .set(patch)
    .where(eq(collections.id, id))
    .returning();
  return collection ?? null;
};

// Remove a coleção. O FK de products.collection_id é ON DELETE SET NULL, então os
// produtos ficam "sem coleção" (não são apagados). Invalida o cache de relacionados
// dos produtos afetados, pois a cascata "mesma coleção" muda.
export const removeCollection = async (id: number) => {
  const affected = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.collectionId, id));
  const [deleted] = await db.delete(collections).where(eq(collections.id, id)).returning();
  if (deleted) {
    await Promise.all(affected.map((p) => cacheDel(`related:${p.id}`)));
  }
  return deleted ?? null;
};

export const slugify = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 110);

const ensureUniqueSlug = async (base: string, ignoreId?: number): Promise<string> => {
  const slug = base || 'produto';
  let candidate = slug;
  let i = 1;
  // Tenta sufixos numéricos até achar um slug livre
  for (;;) {
    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, candidate));
    if (!existing || existing.id === ignoreId) return candidate;
    i += 1;
    candidate = `${slug}-${i}`;
  }
};

export interface ProductListFilters {
  search?: string;
  collection?: string;
  active?: boolean;
  limit?: number;
  offset?: number;
}

// ========== LEITURA PÚBLICA (PLP/PDP) ==========
export const listPublic = async (filters: ProductListFilters = {}) => {
  const limit = filters.limit ?? 24;
  const offset = filters.offset ?? 0;
  const conditions = [eq(products.active, true)];
  if (filters.search) {
    conditions.push(ilike(products.name, `%${filters.search}%`));
  }
  if (filters.collection) {
    const collectionId = await resolveCollectionId(filters.collection);
    // Coleção inexistente → nenhum produto (condição impossível)
    conditions.push(collectionId ? eq(products.collectionId, collectionId) : sql`false`);
  }

  const rows = await db
    .select()
    .from(products)
    .where(and(...conditions))
    .orderBy(desc(products.createdAt))
    .limit(limit)
    .offset(offset);

  // Anexa a imagem principal (menor order) + a segunda imagem (hover na PLP)
  // + o preço efetivo (De/Por) de cada produto.
  const index = await loadActivePromotions();
  return Promise.all(
    rows.map(async (p) => {
      const [image, secondaryImage] = await db
        .select()
        .from(productImages)
        .where(eq(productImages.productId, p.id))
        .orderBy(asc(productImages.order))
        .limit(2);
      return {
        ...withProductPricing(index, p),
        image: image ?? null,
        secondaryImage: secondaryImage ?? null,
      };
    })
  );
};

// Produto em destaque no hero da Home (mais recente marcado como featured).
export const getFeaturedPublic = async () => {
  const [product] = await db
    .select()
    .from(products)
    .where(and(eq(products.active, true), eq(products.featured, true)))
    .orderBy(desc(products.createdAt))
    .limit(1);
  if (!product) return null;
  const [image] = await db
    .select()
    .from(productImages)
    .where(eq(productImages.productId, product.id))
    .orderBy(asc(productImages.order))
    .limit(1);
  const index = await loadActivePromotions();
  return { ...withProductPricing(index, product), image: image ?? null };
};

export const getBySlugPublic = async (slug: string) => {
  const [product] = await db
    .select()
    .from(products)
    .where(and(eq(products.slug, slug), eq(products.active, true)));
  if (!product) return null;

  const [variants, images, galleryItems] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(and(eq(productVariants.productId, product.id), eq(productVariants.active, true)))
      .orderBy(asc(productVariants.id)),
    db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, product.id))
      .orderBy(asc(productImages.order)),
    // Galeria de conteúdo (apenas itens ativos; sem expor a key do storage)
    db
      .select({
        id: productGalleryItems.id,
        type: productGalleryItems.type,
        url: productGalleryItems.url,
        caption: productGalleryItems.caption,
        alt: productGalleryItems.alt,
        order: productGalleryItems.order,
        hideCaption: productGalleryItems.hideCaption,
        displayMode: productGalleryItems.displayMode,
      })
      .from(productGalleryItems)
      .where(
        and(eq(productGalleryItems.productId, product.id), eq(productGalleryItems.active, true))
      )
      .orderBy(asc(productGalleryItems.order), asc(productGalleryItems.id)),
  ]);

  // Preço efetivo (De/Por): produto + cada variante (a PDP recalcula na seleção).
  const index = await loadActivePromotions();
  const variantsPriced = variants.map((v) => {
    const regularPrice = v.price ?? product.basePrice;
    return {
      ...v,
      pricing: computeEffectivePrice(product, v, candidatesFor(index, product, regularPrice)),
    };
  });

  // Resolve o embed dos itens do Instagram (tokenless + cache; falha → embedHtml
  // null, e o frontend mostra o card "ver no Instagram").
  const galleryItemsResolved = await Promise.all(
    galleryItems.map(async (it) => {
      // hideCaption/displayMode só interessam ao Instagram — não vão no payload
      // das imagens.
      const { hideCaption, displayMode, ...base } = it;
      if (it.type !== 'instagram') return base;
      const thumbnail = displayMode === 'thumbnail';
      const embed = await resolveInstagramEmbed(it.url, hideCaption);
      return {
        ...base,
        displayMode,
        embedHtml: thumbnail ? null : embed.html,
        thumbnailUrl: thumbnail ? (embed.thumbnailUrl ?? null) : null,
      };
    })
  );

  return {
    ...withProductPricing(index, product),
    variants: variantsPriced,
    images,
    galleryItems: galleryItemsResolved,
  };
};

// ========== PRODUTOS RELACIONADOS ==========
// Conjunto de ids de produtos ATIVOS dentre os informados (para filtrar manuais inativos).
const activeIdSet = async (ids: number[]): Promise<Set<number>> => {
  if (ids.length === 0) return new Set();
  const rows = await db
    .select({ id: products.id })
    .from(products)
    .where(and(inArray(products.id, ids), eq(products.active, true)));
  return new Set(rows.map((r) => r.id));
};

// Anexa a imagem principal (menor order) a cada produto, preservando a ordem recebida.
const attachMainImage = async (ids: number[]) => {
  if (ids.length === 0) return [];
  const rows = await db.select().from(products).where(inArray(products.id, ids));
  const byId = new Map(rows.map((p) => [p.id, p]));
  const ordered = ids.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => !!p);
  return Promise.all(
    ordered.map(async (p) => {
      const [image] = await db
        .select()
        .from(productImages)
        .where(eq(productImages.productId, p.id))
        .orderBy(asc(productImages.order))
        .limit(1);
      return { ...p, image: image ?? null };
    })
  );
};

// Resolve a cascata: manual (bidirecional) → mesma coleção → destaques → mais recentes.
// Filtra inativos e o próprio produto; nunca repete; corta no limite. Os estágios de
// fallback só são consultados enquanto faltam itens (lazy).
const resolveRelated = async (
  productId: number,
  collectionId: number | null,
  limit: number
): Promise<number[]> => {
  const stages: number[][] = [];

  // 1) Relações manuais, tratadas como bidirecionais (A→B também vale em B).
  const manualRows = await db
    .select({
      id: sql<number>`case when ${productRelated.productId} = ${productId} then ${productRelated.relatedId} else ${productRelated.productId} end`,
      sortOrder: productRelated.sortOrder,
    })
    .from(productRelated)
    .where(or(eq(productRelated.productId, productId), eq(productRelated.relatedId, productId)))
    .orderBy(asc(productRelated.sortOrder));
  const manualIds = [...new Set(manualRows.map((r) => Number(r.id)))];
  const manualActive = await activeIdSet(manualIds);
  stages.push(manualIds.filter((id) => manualActive.has(id)));
  let picked = pickRelatedIds(productId, stages, limit);

  // 2) Fallback: mesma coleção.
  if (picked.length < limit && collectionId != null) {
    const rows = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.active, true), eq(products.collectionId, collectionId)))
      .orderBy(desc(products.createdAt));
    stages.push(rows.map((r) => r.id));
    picked = pickRelatedIds(productId, stages, limit);
  }

  // 3) Fallback: produtos em destaque.
  if (picked.length < limit) {
    const rows = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.active, true), eq(products.featured, true)))
      .orderBy(desc(products.createdAt));
    stages.push(rows.map((r) => r.id));
    picked = pickRelatedIds(productId, stages, limit);
  }

  // 4) Fallback final: mais recentes (garante que a seção nunca fique vazia).
  if (picked.length < limit) {
    const rows = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.active, true))
      .orderBy(desc(products.createdAt))
      .limit(limit + manualIds.length + 1);
    stages.push(rows.map((r) => r.id));
    picked = pickRelatedIds(productId, stages, limit);
  }

  return picked;
};

// Leitura pública (PDP): lista de relacionados com imagem principal, cacheada ~60s.
export const getRelatedPublic = async (slug: string, limit = RELATED_LIMIT) => {
  const [product] = await db
    .select({ id: products.id, collectionId: products.collectionId })
    .from(products)
    .where(and(eq(products.slug, slug), eq(products.active, true)));
  if (!product) return [];

  const ids = await cached(`related:${product.id}`, RELATED_CACHE_TTL, () =>
    resolveRelated(product.id, product.collectionId, limit)
  );
  return attachMainImage(ids);
};

// Leitura admin: apenas as relações manuais "próprias" deste produto (productId = id).
export const getRelatedAdmin = async (productId: number) =>
  db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      active: products.active,
    })
    .from(productRelated)
    .innerJoin(products, eq(products.id, productRelated.relatedId))
    .where(eq(productRelated.productId, productId))
    .orderBy(asc(productRelated.sortOrder));

// Substitui a lista manual de relacionados do produto (ordem = sortOrder).
export const setRelated = async (productId: number, relatedIds: number[]): Promise<number[]> => {
  const [exists] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId));
  if (!exists) throw new Error('Produto não encontrado');

  // Dedup preservando ordem e remove auto-relação.
  const cleanIds = [...new Set(relatedIds)].filter((id) => id !== productId);

  if (cleanIds.length > 0) {
    const found = await db
      .select({ id: products.id })
      .from(products)
      .where(inArray(products.id, cleanIds));
    if (found.length !== cleanIds.length) {
      throw new Error('Produto relacionado não encontrado');
    }
  }

  // Caches a invalidar: o próprio + antigos + novos (relação é bidirecional).
  const previous = await db
    .select({ relatedId: productRelated.relatedId })
    .from(productRelated)
    .where(eq(productRelated.productId, productId));
  const affected = new Set<number>([productId, ...cleanIds, ...previous.map((r) => r.relatedId)]);

  await db.transaction(async (tx) => {
    await tx.delete(productRelated).where(eq(productRelated.productId, productId));
    if (cleanIds.length > 0) {
      await tx
        .insert(productRelated)
        .values(cleanIds.map((relatedId, i) => ({ productId, relatedId, sortOrder: i })));
    }
  });

  await Promise.all([...affected].map((id) => cacheDel(`related:${id}`)));
  return cleanIds;
};

// ========== LEITURA ADMIN ==========
export const listAdmin = async () => {
  const rows = await db.select().from(products).orderBy(desc(products.createdAt));
  return Promise.all(
    rows.map(async (p) => {
      const [{ count: variantCount }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(productVariants)
        .where(eq(productVariants.productId, p.id));
      const [{ stock }] = await db
        .select({ stock: sql<number>`coalesce(sum(${productVariants.stock}), 0)::int` })
        .from(productVariants)
        .where(eq(productVariants.productId, p.id));
      return { ...p, variantCount, totalStock: stock };
    })
  );
};

export const getByIdAdmin = async (id: number) => {
  const [product] = await db.select().from(products).where(eq(products.id, id));
  if (!product) return null;
  const [variants, images] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, id))
      .orderBy(asc(productVariants.id)),
    db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, id))
      .orderBy(asc(productImages.order)),
  ]);
  return { ...product, variants, images };
};

// ========== ESCRITA ==========
export const create = async (
  data: Omit<InsertProduct, 'slug' | 'createdBy'> & { slug?: string },
  userId: string,
  variants: Omit<InsertProductVariant, 'productId'>[] = [],
  images: Omit<InsertProductImage, 'productId'>[] = []
) => {
  const slug = await ensureUniqueSlug(data.slug ? slugify(data.slug) : slugify(data.name));

  return db.transaction(async (tx) => {
    const [product] = await tx
      .insert(products)
      .values({ ...data, slug, createdBy: userId })
      .returning();

    if (variants.length > 0) {
      await tx
        .insert(productVariants)
        .values(variants.map((v) => ({ ...v, productId: product.id })));
    }
    if (images.length > 0) {
      await tx
        .insert(productImages)
        .values(images.map((img, i) => ({ ...img, order: img.order ?? i, productId: product.id })));
    }
    return product;
  });
};

export const update = async (id: number, data: Partial<Omit<InsertProduct, 'createdBy'>>) => {
  const patch = { ...data };
  if (patch.slug) patch.slug = await ensureUniqueSlug(slugify(patch.slug), id);
  const [product] = await db.update(products).set(patch).where(eq(products.id, id)).returning();
  // active/collection podem mudar a cascata de relacionados deste produto.
  await cacheDel(`related:${id}`);
  return product;
};

export const remove = async (id: number) => {
  const [deleted] = await db.delete(products).where(eq(products.id, id)).returning();
  await cacheDel(`related:${id}`);
  return deleted;
};

// ========== VARIANTES ==========
export const addVariant = async (
  productId: number,
  data: Omit<InsertProductVariant, 'productId'>
) => {
  const [variant] = await db
    .insert(productVariants)
    .values({ ...data, productId })
    .returning();
  return variant;
};

export const updateVariant = async (
  variantId: number,
  data: Partial<Omit<InsertProductVariant, 'productId' | 'id'>>
) => {
  const [variant] = await db
    .update(productVariants)
    .set(data)
    .where(eq(productVariants.id, variantId))
    .returning();
  return variant;
};

export const deleteVariant = async (variantId: number) => {
  const [deleted] = await db
    .delete(productVariants)
    .where(eq(productVariants.id, variantId))
    .returning();
  return deleted;
};

// ========== IMAGENS ==========
export const addImage = async (productId: number, data: Omit<InsertProductImage, 'productId'>) => {
  const [image] = await db
    .insert(productImages)
    .values({ ...data, productId })
    .returning();
  return image;
};

export const deleteImage = async (imageId: number) => {
  const [deleted] = await db.delete(productImages).where(eq(productImages.id, imageId)).returning();
  return deleted;
};

// ========== GALERIA DE CONTEÚDO (PDP) ==========
// Lista todos os itens (inclui inativos) para o admin, na ordem de exibição.
export const getGalleryItemsAdmin = async (productId: number) => {
  return db
    .select()
    .from(productGalleryItems)
    .where(eq(productGalleryItems.productId, productId))
    .orderBy(asc(productGalleryItems.order), asc(productGalleryItems.id));
};

// Novo item entra no fim (maior order + 1) quando a ordem não é informada.
export const addGalleryItem = async (
  productId: number,
  data: Omit<InsertProductGalleryItem, 'productId'>
) => {
  let order = data.order;
  if (order == null) {
    const [{ max } = { max: null }] = await db
      .select({ max: sql<number | null>`max(${productGalleryItems.order})` })
      .from(productGalleryItems)
      .where(eq(productGalleryItems.productId, productId));
    order = (max ?? -1) + 1;
  }
  const [item] = await db
    .insert(productGalleryItems)
    .values({ ...data, productId, order })
    .returning();
  return item;
};

export const updateGalleryItem = async (
  itemId: number,
  data: Partial<
    Pick<
      InsertProductGalleryItem,
      'caption' | 'alt' | 'active' | 'order' | 'hideCaption' | 'displayMode'
    >
  >
) => {
  const [updated] = await db
    .update(productGalleryItems)
    .set(data)
    .where(eq(productGalleryItems.id, itemId))
    .returning();
  return updated;
};

export const deleteGalleryItem = async (itemId: number) => {
  const [deleted] = await db
    .delete(productGalleryItems)
    .where(eq(productGalleryItems.id, itemId))
    .returning();
  return deleted;
};

// Aplica order = índice na lista recebida, restrito aos itens do próprio produto.
export const reorderGalleryItems = async (productId: number, orderedIds: number[]) => {
  await db.transaction(async (tx) => {
    for (let i = 0; i < orderedIds.length; i++) {
      await tx
        .update(productGalleryItems)
        .set({ order: i })
        .where(
          and(
            eq(productGalleryItems.id, orderedIds[i]),
            eq(productGalleryItems.productId, productId)
          )
        );
    }
  });
  return getGalleryItemsAdmin(productId);
};
