import type { EffectivePrice } from "@/utils/pricing";

export interface Collection {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  accent: "blue" | "red";
  sortOrder: number;
  active: boolean;
}

// Coleção no painel admin (com contagem de produtos)
export interface AdminCollection extends Collection {
  productCount: number;
  createdAt?: string;
}

export interface CollectionPayload {
  title: string;
  slug?: string;
  subtitle?: string | null;
  accent?: "blue" | "red";
  sortOrder?: number;
  active?: boolean;
}

export interface ProductImage {
  id: number;
  url: string;
  key?: string | null;
  alt?: string | null;
  order?: number | null;
}

// Item da galeria de conteúdo da PDP (fotos extras/lifestyle; Instagram na Fase 3).
export interface GalleryItem {
  id: number;
  type: "image" | "instagram";
  url: string;
  caption?: string | null;
  alt?: string | null;
  order?: number | null;
  // Só type='instagram': como exibir — 'embed' (post interativo) ou 'thumbnail'
  // (só a imagem de capa).
  displayMode?: "embed" | "thumbnail";
  // Só type='instagram' + displayMode='embed': HTML do oEmbed resolvido no
  // backend. null = não resolvido → frontend mostra card de link.
  embedHtml?: string | null;
  // Só type='instagram' + displayMode='thumbnail': URL da capa (oEmbed).
  thumbnailUrl?: string | null;
}

// Item da galeria no painel admin (linha completa, inclui inativos e a key).
export interface AdminGalleryItem {
  id: number;
  productId: number;
  type: "image" | "instagram";
  url: string;
  key?: string | null;
  caption?: string | null;
  alt?: string | null;
  order: number;
  active: boolean;
  // Só type='instagram': oculta a legenda no embed (param hidecaption do oEmbed).
  hideCaption: boolean;
  // Só type='instagram': 'embed' | 'thumbnail'.
  displayMode: "embed" | "thumbnail";
  createdAt?: string;
}

export interface ProductVariant {
  id: number;
  productId: number;
  size: string;
  // Segundo eixo (cor/material). Opcional em peças únicas.
  color: string | null;
  sku?: string | null;
  price?: number | null;
  // Preço promocional da variante ("Por"); precede o do produto.
  promoPrice?: number | null;
  stock: number;
  active: boolean;
  // Preço efetivo calculado no backend (campo manual + promoções por escopo).
  pricing?: EffectivePrice;
}

// Rótulos dos eixos de variação, configuráveis por produto.
// Guardados em products.customStyle (jsonb). Default: "Tamanho" / "Cor".
export interface VariantAxisLabels {
  sizeLabel?: string;
  colorLabel?: string;
}

// Item de listagem (PLP)
export interface ProductListItem {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  basePrice: number;
  promoPrice?: number | null;
  active: boolean;
  featured?: boolean;
  priceOnRequest?: boolean;
  collectionId?: number | null;
  tags?: string[] | null;
  image: ProductImage | null;
  // Segunda imagem (menor order após a principal), exibida no hover da PLP.
  secondaryImage?: ProductImage | null;
  pricing?: EffectivePrice;
}

// Produto completo (PDP)
export interface Product {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  basePrice: number;
  promoPrice?: number | null;
  active: boolean;
  featured?: boolean;
  priceOnRequest?: boolean;
  collectionId?: number | null;
  tags?: string[] | null;
  customStyle?: VariantAxisLabels | null;
  createdAt?: string;
  variants: ProductVariant[];
  images: ProductImage[];
  // Galeria de conteúdo da PDP: título opcional + itens ativos (ordenados).
  galleryTitle?: string | null;
  galleryItems?: GalleryItem[];
  pricing?: EffectivePrice;
}

// Produto no painel admin (com contagens)
export interface AdminProduct extends Product {
  variantCount: number;
  totalStock: number;
}

// Item da lista de relacionados no admin (relações manuais "próprias" do produto)
export interface AdminRelatedProduct {
  id: number;
  name: string;
  slug: string;
  active: boolean;
}

export interface ProductPayload {
  name: string;
  slug?: string;
  description?: string | null;
  basePrice: number;
  promoPrice?: number | null;
  active?: boolean;
  featured?: boolean;
  priceOnRequest?: boolean;
  collectionId?: number | null;
  tags?: string[];
  customStyle?: VariantAxisLabels | null;
  // Título da galeria de conteúdo da PDP (null limpa).
  galleryTitle?: string | null;
  variants?: VariantPayload[];
  images?: Array<{ url: string; alt?: string; order?: number }>;
}

export interface VariantPayload {
  size: string;
  color?: string | null;
  sku?: string;
  price?: number | null;
  promoPrice?: number | null;
  stock: number;
  active?: boolean;
}
