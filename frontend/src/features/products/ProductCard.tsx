import { Link } from "react-router-dom";
import type { ProductListItem } from "./products.types";
import { computeEffectivePrice } from "@/utils/pricing";
import { Card, CardContent } from "@/components/ui/card";
import PriceTag from "./PriceTag";

export default function ProductCard({ product }: { product: ProductListItem }) {
  // PLP: usa o preço efetivo do backend (inclui promoções por escopo); cai no
  // cálculo local só por segurança se o backend não enviar.
  const pricing = product.pricing ?? computeEffectivePrice(product);
  return (
    <Link to={`/produto/${product.slug}`} className="group block h-full">
      {/* art-card / art-card__img: no hover, crossfade para a 2ª imagem do
          produto + elevação azul, só em ponteiro fino. Ver efeito 5 no index.css. */}
      <Card className="art-card overflow-hidden h-full border-border/60">
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-muted">
          {product.image ? (
            <>
              <img
                src={product.image.url}
                alt={product.image.alt ?? product.name}
                className="art-card__img absolute inset-0 h-full w-full object-cover"
                loading="lazy"
              />
              {product.secondaryImage && (
                <img
                  src={product.secondaryImage.url}
                  alt={product.secondaryImage.alt ?? product.name}
                  className="art-card__img art-card__img--alt absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                  aria-hidden="true"
                />
              )}
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              Sem imagem
            </div>
          )}
        </div>
        <CardContent className="p-4">
          <h3 className="font-medium leading-tight line-clamp-2">
            {product.name}
          </h3>
          <PriceTag
            pricing={pricing}
            priceOnRequest={product.priceOnRequest}
            size="sm"
            className="mt-2"
          />
        </CardContent>
      </Card>
    </Link>
  );
}
