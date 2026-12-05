// src/modules/home/home.service.ts
// Configuração da vitrine (Home): registro ÚNICO (id = 1). Resolve a área de
// destaque para a loja pública (hero + grid "Destaques") com fallback para os
// valores padrão, e expõe a config bruta para o formulário do admin.
import { eq, and, asc, desc, inArray } from 'drizzle-orm';
import { db } from '../../shared/db/index.js';
import { homeSettings, products, productImages } from '../../shared/db/schema/products.js';
import type { HomeSettings, Product, ProductImage } from '../../shared/db/schema/products.js';
import { computeEffectivePrice } from '../../shared/pricing/pricing.js';
import { loadActivePromotions, candidatesFor } from '../promotions/promotions.resolver.js';
import type { ActivePromotionsIndex } from '../promotions/promotions.resolver.js';
import type { UpdateHomeSettingsInput } from '../../shared/validation/schemas.js';

// Botão (CTA) do hero gravado em home_settings.heroCtas (jsonb).
export interface HeroCta {
  label: string;
  href: string;
  variant?: 'default' | 'outline';
}

// Defaults: espelham o conteúdo hoje fixo na HomePage. Usados quando o campo
// correspondente está vazio, para a home nunca ficar sem conteúdo.
const DEFAULT_HERO = {
  title: 'Arte é expressão.\nÉ afeto. Manifesto!',
  subtitle:
    'Criações que atravessam símbolos, sentimentos e posicionamentos, ganhando vida em diferentes formas e suportes.',
  ctas: [
    { label: 'Conheça a artista', href: '/sobre', variant: 'default' },
    { label: 'Explorar obras', href: '/loja', variant: 'outline' },
    { label: 'Arte para vestir', href: '/loja?colecao=arte-para-vestir', variant: 'outline' },
  ] as HeroCta[],
};

const HIGHLIGHTS_LIMIT = 4;

// Anexa o preço efetivo (De/Por) no nível do produto — espelha withProductPricing
// do módulo de produtos (campo manual + promoções ativas por escopo).
const attachPricing = (index: ActivePromotionsIndex, product: Product) => ({
  ...product,
  pricing: computeEffectivePrice(product, null, candidatesFor(index, product, product.basePrice)),
});

const mainImage = async (productId: number): Promise<ProductImage | null> => {
  const [image] = await db
    .select()
    .from(productImages)
    .where(eq(productImages.productId, productId))
    .orderBy(asc(productImages.order))
    .limit(1);
  return image ?? null;
};

// Imagem principal + a segunda (menor order), para o crossfade de hover na grid.
const firstTwoImages = async (
  productId: number
): Promise<{ image: ProductImage | null; secondaryImage: ProductImage | null }> => {
  const [image, secondaryImage] = await db
    .select()
    .from(productImages)
    .where(eq(productImages.productId, productId))
    .orderBy(asc(productImages.order))
    .limit(2);
  return { image: image ?? null, secondaryImage: secondaryImage ?? null };
};

const getRow = async (): Promise<HomeSettings | null> => {
  const [row] = await db.select().from(homeSettings).where(eq(homeSettings.id, 1)).limit(1);
  return row ?? null;
};

// Obra do hero: produto escolhido + imagem escolhida dele; fallback para o
// produto em destaque (featured) mais recente e, por fim, o mais recente.
const resolveHeroProduct = async (row: HomeSettings | null, index: ActivePromotionsIndex) => {
  let product: Product | undefined;

  if (row?.heroProductId) {
    [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, row.heroProductId), eq(products.active, true)))
      .limit(1);
  }
  if (!product) {
    [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.active, true), eq(products.featured, true)))
      .orderBy(desc(products.createdAt))
      .limit(1);
  }
  if (!product) {
    [product] = await db
      .select()
      .from(products)
      .where(eq(products.active, true))
      .orderBy(desc(products.createdAt))
      .limit(1);
  }
  if (!product) return null;

  // Imagem escolhida (precisa pertencer ao produto do hero) ou a principal.
  let image: ProductImage | null = null;
  if (row?.heroImageId && row.heroProductId === product.id) {
    const [chosen] = await db
      .select()
      .from(productImages)
      .where(and(eq(productImages.id, row.heroImageId), eq(productImages.productId, product.id)))
      .limit(1);
    image = chosen ?? null;
  }
  if (!image) image = await mainImage(product.id);

  return { ...attachPricing(index, product), image };
};

// Grid "Destaques": seleção manual (na ordem configurada) ou, vazio, os mais recentes.
const resolveHighlights = async (row: HomeSettings | null, index: ActivePromotionsIndex) => {
  const ids = Array.isArray(row?.highlightProductIds) ? (row.highlightProductIds as number[]) : [];

  let rows: Product[];
  if (ids.length > 0) {
    const found = await db
      .select()
      .from(products)
      .where(and(eq(products.active, true), inArray(products.id, ids)));
    const byId = new Map(found.map((p) => [p.id, p]));
    // Preserva a ordem configurada; ignora ids inativos/inexistentes.
    rows = ids.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
  } else {
    rows = await db
      .select()
      .from(products)
      .where(eq(products.active, true))
      .orderBy(desc(products.createdAt))
      .limit(HIGHLIGHTS_LIMIT);
  }

  return Promise.all(
    rows.map(async (p) => ({ ...attachPricing(index, p), ...(await firstTwoImages(p.id)) }))
  );
};

// Leitura pública consumida pela HomePage (hero resolvido + destaques).
export const getPublic = async () => {
  const [row, index] = await Promise.all([getRow(), loadActivePromotions()]);
  const [heroProduct, highlights] = await Promise.all([
    resolveHeroProduct(row, index),
    resolveHighlights(row, index),
  ]);

  const ctas =
    Array.isArray(row?.heroCtas) && (row.heroCtas as HeroCta[]).length > 0
      ? (row.heroCtas as HeroCta[])
      : DEFAULT_HERO.ctas;

  return {
    heroTitle: row?.heroTitle ?? DEFAULT_HERO.title,
    heroSubtitle: row?.heroSubtitle ?? DEFAULT_HERO.subtitle,
    heroCtas: ctas,
    heroProduct,
    highlights,
  };
};

// Config bruta (sem resolução/defaults) para preencher o formulário do admin.
export const getAdmin = async (): Promise<HomeSettings> => {
  const row = await getRow();
  if (row) return row;
  return {
    id: 1,
    heroTitle: null,
    heroSubtitle: null,
    heroCtas: null,
    heroProductId: null,
    heroImageId: null,
    highlightProductIds: null,
    updatedAt: null,
    updatedBy: null,
  };
};

export const upsert = async (
  input: UpdateHomeSettingsInput,
  userId: string
): Promise<HomeSettings> => {
  const set = { ...input, updatedBy: userId, updatedAt: new Date() };
  const [row] = await db
    .insert(homeSettings)
    .values({ id: 1, ...set })
    .onConflictDoUpdate({ target: homeSettings.id, set })
    .returning();
  return row;
};
