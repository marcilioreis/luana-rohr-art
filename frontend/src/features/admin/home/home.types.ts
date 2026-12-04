import type { ProductListItem } from "@/features/products/products.types";

// Botão (CTA) do hero.
export interface HeroCta {
  label: string;
  href: string;
  variant?: "default" | "outline";
}

// Config bruta da vitrine (banco / formulário do admin).
export interface HomeSettings {
  id: number;
  heroTitle: string | null;
  heroSubtitle: string | null;
  heroCtas: HeroCta[] | null;
  heroProductId: number | null;
  heroImageId: number | null;
  highlightProductIds: number[] | null;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

// Config pública resolvida consumida pela HomePage.
export interface HomeContent {
  heroTitle: string;
  heroSubtitle: string;
  heroCtas: HeroCta[];
  heroProduct: ProductListItem | null;
  highlights: ProductListItem[];
}

// Payload de atualização (parcial; null limpa o campo).
export interface HomeSettingsPayload {
  heroTitle?: string | null;
  heroSubtitle?: string | null;
  heroCtas?: HeroCta[] | null;
  heroProductId?: number | null;
  heroImageId?: number | null;
  highlightProductIds?: number[] | null;
}
