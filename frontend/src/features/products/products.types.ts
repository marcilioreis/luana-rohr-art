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
